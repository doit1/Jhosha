const supabase = require('../config/supabase');
const OpenAI = require('openai');
const { detectTopics, getTopicDisplayNames } = require('../utils/topicDetection');
const promptLoader = require('../utils/prompts/promptLoader');
const { successResponse, errorResponse } = require('../utils/responseHelper');

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

/**
 * Generate chat insight based on user question
 * POST /api/insights/chat/:sessionId
 */
exports.generateChatInsight = async (req, res) => {
  const { sessionId } = req.params;
  const { question } = req.body;
  const userId = req.user.id;

  try {
    // Validate input
    if (!question || question.trim().length === 0) {
      return errorResponse(res, 'Question is required', 400);
    }

    if (question.length > 500) {
      return errorResponse(res, 'Question is too long (max 500 characters)', 400);
    }

    console.log(`=� Chat request for session ${sessionId}: "${question}"`);

    // Step 1: Verify session exists and belongs to user
    const { data: session, error: sessionError } = await supabase
      .from('palm_reading_sessions')
      .select('*')
      .eq('session_id', sessionId)
      .eq('user_id', userId)
      .single();

    if (sessionError || !session) {
      return errorResponse(res, 'Session not found or access denied', 404);
    }

    if (session.status !== 'analyzed') {
      return errorResponse(
        res,
        'Session must be analyzed first. Please generate initial insights before asking questions.',
        400
      );
    }

    // Step 2: Check user credits (chat insights are paid)
    const { data: userProfile, error: profileError } = await supabase
      .from('user_profiles')
      .select('free_credits, subscription_tier')
      .eq('id', userId)
      .single();

    if (profileError) {
      return errorResponse(res, 'Failed to fetch user profile', 500);
    }

    if (userProfile.subscription_tier === 'free' && userProfile.free_credits <= 0) {
      return errorResponse(
        res,
        'Insufficient credits. Please purchase more credits to continue.',
        402
      );
    }

    // Step 3: Fetch palm images for this session
    const { data: palmScans, error: scansError } = await supabase
      .from('palm_scans')
      .select('id, hand_type, image_url')
      .eq('session_id', sessionId);

    if (scansError || !palmScans || palmScans.length !== 2) {
      return errorResponse(res, 'Palm images not found for this session', 404);
    }

    const leftHandImage = palmScans.find(scan => scan.hand_type === 'left')?.image_url;
    const rightHandImage = palmScans.find(scan => scan.hand_type === 'right')?.image_url;

    if (!leftHandImage || !rightHandImage) {
      return errorResponse(res, 'Both palm images required', 400);
    }

    // Step 4: Fetch last 5 insights for context
    const { data: previousInsights, error: insightsError } = await supabase
      .from('insights')
      .select('content, user_question, detected_topics, created_at')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: false })
      .limit(5);

    if (insightsError) {
      console.error('Error fetching previous insights:', insightsError);
      return errorResponse(res, 'Failed to fetch context', 500);
    }

    // Step 5: Detect topics from user question
    const detectedTopics = await detectTopics(question);
    console.log(`<� Detected topics: ${detectedTopics.join(', ')}`);

    // Step 6: Load topic-specific prompts
    const topicPrompts = await Promise.all(
      detectedTopics.map(async (topic) => {
        try {
          const promptPath = `topics/${topic}`;
          const content = promptLoader.loadPrompt(promptPath);
          return `\n--- ${topic.toUpperCase()} GUIDANCE ---\n${content}`;
        } catch (error) {
          console.warn(`Warning: Could not load prompt for topic ${topic}`);
          return '';
        }
      })
    );

    const combinedTopicPrompts = topicPrompts.join('\n\n');

    // Step 7: Build context from previous insights
    const previousInsightsContext = previousInsights && previousInsights.length > 0
      ? previousInsights.reverse().map((insight, index) => {
          const questionPart = insight.user_question
            ? `Question: ${insight.user_question}\n`
            : 'Auto-generated insight\n';
          return `[Insight ${index + 1}]\n${questionPart}Response: ${insight.content}`;
        }).join('\n\n')
      : 'No previous insights yet. This is the first interaction.';

    // Step 8: Load base chat prompt
    const baseChatPrompt = promptLoader.loadPrompt('chat_base');

    // Step 9: Fill in placeholders
    const systemPrompt = baseChatPrompt
      .replace('{previous_insights}', previousInsightsContext)
      .replace('{user_question}', question)
      .replace('{topic_prompts}', combinedTopicPrompts);

    // Step 10: Call OpenAI Vision API
    console.log('> Calling OpenAI Vision API...');

    const messages = [
      {
        role: 'system',
        content: systemPrompt
      },
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text: `USER QUESTION: ${question}\n\nPlease analyze both palm images and provide a detailed insight.`
          },
          {
            type: 'image_url',
            image_url: {
              url: leftHandImage,
              detail: 'high' // High detail for maximum accuracy
            }
          },
          {
            type: 'image_url',
            image_url: {
              url: rightHandImage,
              detail: 'high'
            }
          }
        ]
      }
    ];

    const completion = await openai.chat.completions.create({
      model: 'gpt-4o', // Use gpt-4o for best vision + accuracy
      messages: messages,
      max_tokens: 800, // Limit response for progressive revelation
      temperature: 0.7 // Balance creativity and consistency
    });

    const insightContent = completion.choices[0].message.content.trim();

    console.log(' Insight generated successfully');

    // Step 11: Store insight in database
    // Get the left hand scan ID for reference
    const leftHandScan = palmScans.find(scan => scan.hand_type === 'left');

    const { data: newInsight, error: insertError } = await supabase
      .from('insights')
      .insert({
        scan_id: leftHandScan?.id || palmScans[0].id, // Use left hand scan or first available
        session_id: sessionId,
        user_id: userId,
        category_id: null, // Chat insights don't have single category
        title: `Follow-up: ${question.substring(0, 100)}`, // Create title from question
        summary: insightContent.substring(0, 200), // First 200 chars as summary
        user_question: question,
        detected_topics: detectedTopics,
        content: insightContent,
        insight_type: 'chat'
      })
      .select()
      .single();

    if (insertError) {
      console.error('Error storing insight:', insertError);
      return errorResponse(res, 'Failed to store insight', 500);
    }

    // Step 12: Deduct credits (only for free tier users)
    if (userProfile.subscription_tier === 'free') {
      const { error: updateError } = await supabase
        .from('user_profiles')
        .update({ free_credits: userProfile.free_credits - 1 })
        .eq('id', userId);

      if (updateError) {
        console.error('Error deducting credits:', updateError);
        // Don't fail the request, just log
      }
    }

    // Step 13: Return response
    return successResponse(res, {
      insight_id: newInsight.id,
      session_id: sessionId,
      user_question: question,
      detected_topics: detectedTopics,
      topic_names: getTopicDisplayNames(detectedTopics),
      insight: insightContent,
      credits_used: userProfile.subscription_tier === 'free' ? 1 : 0,
      credits_remaining: userProfile.subscription_tier === 'free'
        ? userProfile.free_credits - 1
        : 'unlimited',
      created_at: newInsight.created_at
    }, 'Chat insight generated successfully');

  } catch (error) {
    console.error('Error in generateChatInsight:', error);
    return errorResponse(
      res,
      `Failed to generate insight: ${error.message}`,
      500
    );
  }
};

/**
 * Get chat history for a session
 * GET /api/insights/chat/:sessionId/history
 */
exports.getChatHistory = async (req, res) => {
  const { sessionId } = req.params;
  const userId = req.user.id;

  try {
    // Verify session belongs to user
    const { data: session, error: sessionError } = await supabase
      .from('palm_reading_sessions')
      .select('session_id')
      .eq('session_id', sessionId)
      .eq('user_id', userId)
      .single();

    if (sessionError || !session) {
      return errorResponse(res, 'Session not found or access denied', 404);
    }

    // Fetch all insights for this session
    const { data: insights, error: insightsError } = await supabase
      .from('insights')
      .select(`
        id,
        user_question,
        content,
        detected_topics,
        insight_type,
        created_at,
        category_id,
        insight_categories (
          category_name,
          category_code
        )
      `)
      .eq('session_id', sessionId)
      .order('created_at', { ascending: true });

    if (insightsError) {
      console.error('Error fetching chat history:', insightsError);
      return errorResponse(res, 'Failed to fetch chat history', 500);
    }

    // Format response
    const formattedHistory = insights.map(insight => ({
      id: insight.id,
      type: insight.insight_type,
      question: insight.user_question,
      insight: insight.content,
      topics: insight.detected_topics,
      topic_names: insight.detected_topics
        ? getTopicDisplayNames(insight.detected_topics)
        : null,
      category: insight.insight_categories?.category_name || null,
      created_at: insight.created_at
    }));

    return successResponse(res, {
      session_id: sessionId,
      total_insights: formattedHistory.length,
      history: formattedHistory
    }, 'Chat history retrieved successfully');

  } catch (error) {
    console.error('Error in getChatHistory:', error);
    return errorResponse(res, `Failed to fetch history: ${error.message}`, 500);
  }
};
