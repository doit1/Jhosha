// controllers/insightsController.js
// Purpose: Handle insight generation from palm reading sessions

const supabase = require('../config/supabase');
const { successResponse, errorResponse } = require('../utils/responseHelper');

/**
 * Generate insights from a palm reading session (both hands)
 */
const generateInsights = async (req, res) => {
  try {
    console.log('=. Starting insight generation...');

    const { sessionId } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return errorResponse(res, 'Authentication required', 401);
    }

    // Verify session exists and belongs to user
    const { data: session, error: sessionError } = await supabase
      .from('palm_reading_sessions')
      .select('*')
      .eq('session_id', sessionId)
      .eq('user_id', userId)
      .single();

    if (sessionError || !session) {
      return errorResponse(res, 'Invalid session or unauthorized', 404);
    }

    // Check if both hands uploaded
    if (!session.left_hand_uploaded || !session.right_hand_uploaded) {
      return errorResponse(res, 'Both hands must be uploaded before generating insights', 400, {
        left_uploaded: session.left_hand_uploaded,
        right_uploaded: session.right_hand_uploaded,
        message: 'Please upload both left and right hand images'
      });
    }

    // Check if session is ready
    if (session.status !== 'ready') {
      return errorResponse(res, 'Session not ready for analysis', 400, {
        current_status: session.status,
        message: 'Please ensure both hands are uploaded'
      });
    }

    // Fetch BOTH hand scans from this session
    const { data: scans, error: scansError } = await supabase
      .from('palm_scans')
      .select('*')
      .eq('session_id', sessionId)
      .in('hand_type', ['left', 'right'])
      .order('hand_type', { ascending: true });

    if (scansError || !scans || scans.length !== 2) {
      console.error('Error fetching scans:', scansError);
      return errorResponse(res, 'Failed to fetch palm images', 500);
    }

    const leftHandScan = scans.find(s => s.hand_type === 'left');
    const rightHandScan = scans.find(s => s.hand_type === 'right');

    if (!leftHandScan || !rightHandScan) {
      return errorResponse(res, 'Both hand images required', 400);
    }

    console.log('=� Analyzing both hands with OpenAI...');
    console.log('Left hand:', leftHandScan.image_url);
    console.log('Right hand:', rightHandScan.image_url);

    // Analyze BOTH hands with AI Service (auto-fallback: Groq → OpenAI → Gemini)
    const aiService = require('../utils/aiService');

    const leftHandFeatures = await aiService.analyzePalmImage(leftHandScan.image_url);
    const rightHandFeatures = await aiService.analyzePalmImage(rightHandScan.image_url);

    console.log(' Palm features extracted from both hands');

    // Store features in palm_feature_history for BOTH hands
    const featuresToStore = [
      // Left hand features
      { scan_id: leftHandScan.id, hand_type: 'left', feature_type: 'life_line', feature_data: leftHandFeatures.life_line },
      { scan_id: leftHandScan.id, hand_type: 'left', feature_type: 'heart_line', feature_data: leftHandFeatures.heart_line },
      { scan_id: leftHandScan.id, hand_type: 'left', feature_type: 'head_line', feature_data: leftHandFeatures.head_line },
      { scan_id: leftHandScan.id, hand_type: 'left', feature_type: 'fate_line', feature_data: leftHandFeatures.fate_line },
      // Right hand features
      { scan_id: rightHandScan.id, hand_type: 'right', feature_type: 'life_line', feature_data: rightHandFeatures.life_line },
      { scan_id: rightHandScan.id, hand_type: 'right', feature_type: 'heart_line', feature_data: rightHandFeatures.heart_line },
      { scan_id: rightHandScan.id, hand_type: 'right', feature_type: 'head_line', feature_data: rightHandFeatures.head_line },
      { scan_id: rightHandScan.id, hand_type: 'right', feature_type: 'fate_line', feature_data: rightHandFeatures.fate_line }
    ];

    await supabase
      .from('palm_feature_history')
      .insert(featuresToStore);

    // Store the complete analysis in base_analysis table
    console.log('💾 Saving base analysis to database...');
    const { data: baseAnalysis, error: baseError } = await supabase
      .from('base_analysis')
      .insert({
        session_id: sessionId,
        user_id: userId,
        left_hand_features: leftHandFeatures,
        right_hand_features: rightHandFeatures,
        ai_model: process.env.GEMINI_MODEL || 'gemini-2.0-flash-exp',
        analysis_version: 1
      })
      .select()
      .single();

    if (baseError) {
      console.error('❌ Error saving base analysis:', baseError);
      return errorResponse(res, 'Failed to save palm analysis', 500);
    }

    console.log('✅ Base analysis saved:', baseAnalysis.id);

    // Get FREE insight categories (is_free = true)
    const { data: freeCategories, error: catError } = await supabase
      .from('insight_categories')
      .select('*')
      .eq('is_free', true)
      .order('category_name');

    if (catError) {
      console.error('Error fetching categories:', catError);
      return errorResponse(res, 'Failed to fetch insight categories', 500);
    }

    console.log(`=� Found ${freeCategories.length} free insight categories`);

    // Generate insights for each FREE category
    const generatedInsights = [];

    for (const category of freeCategories) {
      console.log(`=. Generating insight for: ${category.category_name}`);

      const insightPrompt = `Based on palm reading analysis of BOTH hands:

LEFT HAND (past, potential, inherited traits):
- Life line: ${JSON.stringify(leftHandFeatures.life_line)}
- Heart line: ${JSON.stringify(leftHandFeatures.heart_line)}
- Head line: ${JSON.stringify(leftHandFeatures.head_line)}
- Fate line: ${JSON.stringify(leftHandFeatures.fate_line)}

RIGHT HAND (present, reality, developed traits):
- Life line: ${JSON.stringify(rightHandFeatures.life_line)}
- Heart line: ${JSON.stringify(rightHandFeatures.heart_line)}
- Head line: ${JSON.stringify(rightHandFeatures.head_line)}
- Fate line: ${JSON.stringify(rightHandFeatures.fate_line)}

Generate a detailed insight for category: ${category.category_name}
Description: ${category.description}

Provide a comprehensive reading that compares both hands and explains:
1. What the left hand reveals about natural tendencies
2. What the right hand shows about current reality
3. How these differ and what that means
4. Actionable guidance

Keep it engaging, accurate, and helpful (200-300 words).`;

      const insightText = await aiService.generateInsightText(insightPrompt);

      // Save insight to database with proper structure
      const { data: insight, error: insightError} = await supabase
        .from('insights')
        .insert({
          scan_id: leftHandScan.id, // Using left hand as primary scan
          user_id: userId,
          session_id: sessionId, // Link to session
          category_id: category.id,
          base_analysis_id: baseAnalysis.id, // Link to base analysis
          reading_number: session.reading_number, // Track reading number
          title: `${category.category_name} Insight`,
          summary: insightText.substring(0, 10000000000000), 
          content: insightText
        })
        .select()
        .single();

      if (insightError) {
        console.error(`❌ Error saving insight for ${category.category_name}:`, insightError);
      } else {
        console.log(`✅ Saved insight for ${category.category_name}`);
        generatedInsights.push({
          id: insight.id,
          category: category.category_name,
          insight: insightText,
          is_free: true,
          created_at: insight.created_at
        });
      }
    }

    // Update session status to 'analyzed'
    await supabase
      .from('palm_reading_sessions')
      .update({
        status: 'analyzed',
        analyzed_at: new Date().toISOString()
      })
      .eq('session_id', sessionId);

    console.log(' Insights generated successfully');

    return successResponse(res, {
      session_id: sessionId,
      reading_number: session.reading_number,
      base_analysis_id: baseAnalysis.id,
      insights_generated: generatedInsights.length,
      insights: generatedInsights,
      palm_features: {
        left_hand: leftHandFeatures,
        right_hand: rightHandFeatures
      },
      message: `Generated ${generatedInsights.length} free insights. Unlock more with payment.`
    }, 'Insights generated successfully', 200);

  } catch (error) {
    console.error('L Insight generation error:', error);
    return errorResponse(res, 'Failed to generate insights', 500, error.message);
  }
};

/**
 * Get existing insights for a session
 */
const getInsights = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      return errorResponse(res, 'Authentication required', 401);
    }

    // Verify session belongs to user
    const { data: session, error: sessionError } = await supabase
      .from('palm_reading_sessions')
      .select('*')
      .eq('session_id', sessionId)
      .eq('user_id', userId)
      .single();

    if (sessionError || !session) {
      return errorResponse(res, 'Invalid session or unauthorized', 404);
    }

    // Fetch insights for this session
    const { data: insights, error: insightsError } = await supabase
      .from('insights')
      .select(`
        *,
        insight_categories (
          category_name,
          is_free
        )
      `)
      .eq('session_id', sessionId)
      .order('created_at', { ascending: true });

    if (insightsError) {
      console.error('Error fetching insights:', insightsError);
      return errorResponse(res, 'Failed to fetch insights', 500);
    }

    return successResponse(res, {
      session_id: sessionId,
      reading_number: session.reading_number,
      total_insights: insights.length,
      insights: insights.map(i => ({
        id: i.id,
        title: i.title,
        category: i.insight_categories.category_name,
        insight: i.content,
        summary: i.summary,
        is_free: i.insight_categories.is_free,
        created_at: i.created_at
      }))
    }, 'Insights retrieved successfully', 200);

  } catch (error) {
    console.error('❌ Error fetching insights:', error);
    return errorResponse(res, 'Failed to retrieve insights', 500, error.message);
  }
};

module.exports = {
  generateInsights,
  getInsights
};
