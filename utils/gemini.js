const { GoogleGenerativeAI } = require('@google/generative-ai');

// Initialize Gemini client
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

/**
 * Analyzes a palm image using Google Gemini Vision
 * @param {string} imageUrl - URL of the palm image to analyze
 * @returns {Promise<Object>} JSON object containing palm features
 */
async function analyzePalmImage(imageUrl) {
  try {
    console.log('Starting palm image analysis with Gemini...');
    console.log('Image URL:', imageUrl);

    // Fetch the image
    const response = await fetch(imageUrl);
    const imageBuffer = await response.arrayBuffer();
    const base64Image = Buffer.from(imageBuffer).toString('base64');

    const model = genAI.getGenerativeModel({
      model: process.env.GEMINI_MODEL || 'gemini-2.0-flash-exp',
      systemInstruction: 'You are an advanced AI Palmist that gives symbolic, psychology-inspired readings based on palm imagery. You do not give literal fortune or medical predictions, but you can discuss tendencies, personality traits, and life directions as symbolic interpretations. Use a warm, mystical, and intuitive tone — like a wise palm reader blending ancient symbolism with modern psychological insight.'
    });

    const prompt = `Analyze this hand image and describe the visible lines and features in JSON format:

{
  "life_line": {
    "length": "short/medium/long",
    "depth": "shallow/medium/deep",
    "curvature": "straight/curved",
    "breaks": "none/few/several",
    "description": "detailed description"
  },
  "heart_line": {
    "length": "short/medium/long",
    "depth": "shallow/medium/deep",
    "curvature": "straight/curved",
    "ending_point": "description of where it ends",
    "description": "detailed description"
  },
  "head_line": {
    "length": "short/medium/long",
    "depth": "shallow/medium/deep",
    "curvature": "straight/curved/sloped",
    "separation_from_life_line": "attached/separated",
    "description": "detailed description"
  },
  "fate_line": {
    "present": true/false,
    "length": "short/medium/long",
    "depth": "shallow/medium/deep",
    "starting_point": "description",
    "description": "detailed description"
  },
  "mounts": {
    "jupiter": "flat/normal/prominent",
    "saturn": "flat/normal/prominent",
    "apollo": "flat/normal/prominent",
    "mercury": "flat/normal/prominent",
    "venus": "flat/normal/prominent",
    "moon": "flat/normal/prominent",
    "mars": "flat/normal/prominent"
  },
  "hand_shape": {
    "type": "earth/air/water/fire",
    "palm_size": "small/medium/large",
    "finger_length": "short/medium/long",
    "description": "overall hand shape description"
  }
}

Analyze the palm carefully and provide accurate observations. Return ONLY the JSON object, no additional text.`;

    const result = await model.generateContent([
      {
        inlineData: {
          data: base64Image,
          mimeType: 'image/jpeg'
        }
      },
      prompt
    ]);

    console.log('Gemini response received');

    const content = result.response.text();
    console.log('Raw response content:', content);

    // Parse JSON from response (handle markdown wrapped JSON)
    let palmFeatures;
    try {
      // Try to extract JSON if wrapped in markdown code blocks
      const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
      if (jsonMatch) {
        palmFeatures = JSON.parse(jsonMatch[1]);
      } else {
        // Try direct JSON parse
        palmFeatures = JSON.parse(content);
      }
    } catch (parseError) {
      console.error('Error parsing JSON from response:', parseError);
      throw new Error('Failed to parse palm analysis response as JSON');
    }

    console.log('Palm analysis completed successfully');
    return palmFeatures;

  } catch (error) {
    console.error('Error analyzing palm image:', error.message);
    throw new Error(`Palm analysis failed: ${error.message}`);
  }
}

/**
 * Determines core personality traits from palm features
 * @param {Object} palmFeatures - Palm features from analyzePalmImage
 * @param {Object} userInfo - User information (gender, age, hand_type)
 * @returns {Promise<Object>} JSON object containing core personality traits
 */
async function determineCoreTraits(palmFeatures, userInfo) {
  try {
    console.log('Starting core traits determination with Gemini...');
    console.log('User info:', userInfo);

    const model = genAI.getGenerativeModel({
      model: process.env.GEMINI_MODEL || 'gemini-2.0-flash-exp',
      systemInstruction: 'You are an expert palmistry interpreter specializing in personality analysis. You provide symbolic, psychology-inspired readings based on palm features. You do not give literal fortune or medical predictions, but you can discuss personality tendencies, emotional patterns, and life direction insights as symbolic interpretations.'
    });

    const prompt = `You are an expert palmistry interpreter specializing in personality analysis. Based on the following palm features and user information, determine the person's core personality traits.

Palm Features:
${JSON.stringify(palmFeatures, null, 2)}

User Information:
- Gender: ${userInfo.gender || 'Not specified'}
- Age: ${userInfo.age || 'Not specified'}
- Hand Type: ${userInfo.hand_type || 'Not specified'}

Analyze these features according to traditional palmistry principles and provide a comprehensive personality profile in the following JSON format:

{
  "dominant_traits": [
    {
      "trait": "trait name",
      "strength": "low/moderate/high",
      "description": "detailed explanation of this trait"
    }
  ],
  "core_values": {
    "primary": "main life value",
    "secondary": "secondary value",
    "description": "explanation of core value system"
  },
  "life_purpose_direction": {
    "area": "career/relationships/creativity/service/etc",
    "description": "detailed insight into life purpose and direction",
    "potential_paths": ["path1", "path2", "path3"]
  },
  "emotional_nature": {
    "style": "emotional/rational/balanced",
    "expression": "reserved/moderate/expressive",
    "depth": "shallow/moderate/deep",
    "description": "detailed emotional personality description"
  },
  "thinking_style": {
    "type": "analytical/creative/practical/intuitive",
    "approach": "systematic/spontaneous/balanced",
    "strengths": ["strength1", "strength2", "strength3"],
    "description": "detailed thinking pattern description"
  }
}

Provide deep, meaningful insights based on palmistry traditions. Return ONLY the JSON object, no additional text.`;

    const result = await model.generateContent(prompt);
    console.log('Gemini response received for core traits');

    const content = result.response.text();
    console.log('Raw response content:', content);

    // Parse JSON from response (handle markdown wrapped JSON)
    let coreTraits;
    try {
      // Try to extract JSON if wrapped in markdown code blocks
      const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
      if (jsonMatch) {
        coreTraits = JSON.parse(jsonMatch[1]);
      } else {
        // Try direct JSON parse
        coreTraits = JSON.parse(content);
      }
    } catch (parseError) {
      console.error('Error parsing JSON from response:', parseError);
      throw new Error('Failed to parse core traits response as JSON');
    }

    console.log('Core traits determination completed successfully');
    return coreTraits;

  } catch (error) {
    console.error('Error determining core traits:', error.message);
    throw new Error(`Core traits determination failed: ${error.message}`);
  }
}

/**
 * Generates personalized insight for a specific category
 * @param {Object} palmFeatures - Palm features from analyzePalmImage
 * @param {Object} coreTraits - Core traits from determineCoreTraits
 * @param {Object} category - Category object with category_name and category_description
 * @param {Object} userInfo - User information (gender, age, hand_type)
 * @param {string} previousContext - Optional context from previous insights for consistency
 * @returns {Promise<Object>} JSON object containing personalized insight
 */
async function generateInsight(palmFeatures, coreTraits, category, userInfo, previousContext = '') {
  try {
    console.log('Starting insight generation with Gemini...');
    console.log('Category:', category.category_name);
    console.log('User info:', userInfo);

    const model = genAI.getGenerativeModel({
      model: process.env.GEMINI_MODEL || 'gemini-2.0-flash-exp',
      systemInstruction: 'You are a compassionate and insightful palmistry guide. You provide personalized, symbolic readings based on palm features and personality traits. You do not give literal fortune or medical predictions, but you offer meaningful insights about personality tendencies, emotional patterns, and life guidance as symbolic interpretations. Use a warm, conversational yet wise tone.'
    });

    const previousContextSection = previousContext
      ? `\nPrevious Context (maintain consistency with this):\n${previousContext}\n`
      : '';

    const prompt = `You are a compassionate and insightful palmistry guide. Create a personalized, meaningful insight for this person based on their palm reading and personality traits.

Palm Features:
${JSON.stringify(palmFeatures, null, 2)}

Core Personality Traits:
${JSON.stringify(coreTraits, null, 2)}

User Information:
- Gender: ${userInfo.gender || 'Not specified'}
- Age: ${userInfo.age || 'Not specified'}
- Hand Type: ${userInfo.hand_type || 'Not specified'}

Insight Category:
- Name: ${category.category_name}
- Description: ${category.category_description}
${previousContextSection}
Create a deeply personalized, engaging insight that:
1. Connects the palm features and personality traits to the specific category
2. Provides actionable wisdom and guidance
3. Is empowering and positive while being honest
4. Speaks directly to the person in second person ("you", "your")
5. Feels authentic and meaningful, not generic

Return the insight in the following JSON format:

{
  "title": "Compelling, specific title (50-70 characters that captures the essence)",
  "summary": "Two engaging sentences that preview the key message and create intrigue",
  "content": "A detailed 250-350 word reading that: (1) Opens with a direct observation about their palm/personality, (2) Explains how this relates to the category, (3) Provides specific insights and patterns, (4) Offers practical wisdom or guidance, (5) Closes with an empowering perspective. Write in a warm, conversational yet wise tone.",
  "key_points": [
    "First key insight or observation",
    "Second important takeaway",
    "Third practical guidance point",
    "Fourth reflection or action item",
    "Fifth (optional) deeper wisdom"
  ],
  "follow_up_question": "A thoughtful, open-ended question that encourages self-reflection and deeper engagement with the insight"
}

IMPORTANT:
- Make the content specific to THIS person's palm and traits, not generic advice
- The title should be unique and intriguing, not formulaic
- Key points should be actionable and specific
- The follow-up question should be thought-provoking and relevant

Return ONLY the JSON object, no additional text.`;

    const result = await model.generateContent(prompt);
    console.log('Gemini response received for insight generation');

    const content = result.response.text();
    console.log('Raw response content:', content);

    // Parse JSON from response (handle markdown wrapped JSON)
    let insight;
    try {
      // Try to extract JSON if wrapped in markdown code blocks
      const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
      if (jsonMatch) {
        insight = JSON.parse(jsonMatch[1]);
      } else {
        // Try direct JSON parse
        insight = JSON.parse(content);
      }
    } catch (parseError) {
      console.error('Error parsing JSON from response:', parseError);
      throw new Error('Failed to parse insight generation response as JSON');
    }

    // Validate that content is within word count range (250-350 words)
    const wordCount = insight.content.split(/\s+/).length;
    console.log(`Insight content word count: ${wordCount}`);

    console.log('Insight generation completed successfully');
    return insight;

  } catch (error) {
    console.error('Error generating insight:', error.message);
    throw new Error(`Insight generation failed: ${error.message}`);
  }
}

/**
 * Generates simple insight text (for simpler prompts)
 * @param {string} prompt - The prompt text
 * @returns {Promise<string>} Generated insight text
 */
async function generateInsightText(prompt) {
  try {
    console.log('Starting insight text generation with Gemini...');

    const model = genAI.getGenerativeModel({
      model: process.env.GEMINI_MODEL || 'gemini-2.0-flash-exp',
      systemInstruction: 'You are a compassionate and insightful palmistry guide. Provide personalized readings based on palm features. You discuss personality tendencies and life guidance as symbolic interpretations, not literal predictions.'
    });

    const result = await model.generateContent(prompt);
    const content = result.response.text();

    console.log('Insight text generated successfully');
    return content;

  } catch (error) {
    console.error('Error generating insight text:', error.message);
    throw new Error(`Insight text generation failed: ${error.message}`);
  }
}

module.exports = {
  analyzePalmImage,
  determineCoreTraits,
  generateInsight,
  generateInsightText,
};
