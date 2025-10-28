const OpenAI = require('openai');

/**
 * Topic Detection System
 * Detects palmistry topics from user questions using keyword matching + AI fallback
 */

// Topic keywords for fast detection
const TOPIC_KEYWORDS = {
  career: [
    'career', 'job', 'work', 'profession', 'business', 'success',
    'promotion', 'professional', 'employment', 'occupation', 'workplace',
    'boss', 'office', 'salary', 'income', 'company', 'entrepreneur'
  ],
  love: [
    'love', 'romance', 'dating', 'attraction', 'relationship', 'partner',
    'soulmate', 'boyfriend', 'girlfriend', 'crush', 'romantic', 'affection',
    'intimacy', 'passion', 'chemistry'
  ],
  marriage: [
    'marriage', 'married', 'marry', 'spouse', 'wedding', 'husband', 'wife',
    'divorce', 'commitment', 'engagement', 'marital', 'matrimony', 'union'
  ],
  health: [
    'health', 'disease', 'illness', 'sick', 'medical', 'fitness', 'vitality',
    'energy', 'wellness', 'condition', 'physical', 'body', 'healing', 'recovery',
    'stress', 'mental health', 'anxiety', 'depression'
  ],
  wealth: [
    'money', 'wealth', 'finance', 'financial', 'rich', 'income', 'prosperity',
    'fortune', 'investment', 'savings', 'profit', 'earnings', 'assets',
    'bank', 'debt', 'loan', 'millionaire', 'treasure'
  ],
  family: [
    'family', 'children', 'child', 'kids', 'baby', 'parents', 'mother', 'father',
    'siblings', 'brother', 'sister', 'relatives', 'son', 'daughter',
    'parenting', 'pregnancy', 'home'
  ],
  personality: [
    'personality', 'character', 'traits', 'nature', 'temperament', 'behavior',
    'characteristics', 'who am i', 'describe me', 'my nature', 'qualities',
    'strengths', 'weaknesses', 'talents', 'abilities', 'skills'
  ],
  life_purpose: [
    'purpose', 'destiny', 'spiritual', 'soul', 'meaning', 'calling', 'mission',
    'path', 'journey', 'enlightenment', 'karma', 'fate', 'divine',
    'meditation', 'consciousness', 'awakening', 'higher self', 'life path'
  ]
};

// Topic names in order
const ALL_TOPICS = [
  'career',
  'love',
  'marriage',
  'health',
  'wealth',
  'family',
  'personality',
  'life_purpose'
];

/**
 * Detects topics using keyword matching
 * @param {string} question - User's question
 * @returns {string[]} Array of detected topics
 */
function detectTopicsByKeywords(question) {
  const normalizedQuestion = question.toLowerCase().trim();
  const detectedTopics = [];

  for (const [topic, keywords] of Object.entries(TOPIC_KEYWORDS)) {
    const hasKeyword = keywords.some(keyword =>
      normalizedQuestion.includes(keyword.toLowerCase())
    );

    if (hasKeyword) {
      detectedTopics.push(topic);
    }
  }

  return detectedTopics;
}

/**
 * Detects topics using OpenAI when keywords fail
 * @param {string} question - User's question
 * @returns {Promise<string[]>} Array of detected topics
 */
async function detectTopicsWithAI(question) {
  try {
    const openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY
    });

    const prompt = `You are a topic classifier for palmistry questions.

Available topics: ${ALL_TOPICS.join(', ')}

User question: "${question}"

Classify this question into one or more topics from the list above.
Return ONLY a JSON array of topic names, nothing else.

Examples:
- "Tell me about my career" → ["career"]
- "Will I find love and get married?" → ["love", "marriage"]
- "What does my palm say about money and health?" → ["wealth", "health"]
- "Tell me about myself" → ["personality"]

Return only the JSON array:`;

    const response = await openai.chat.completions.create({
      model: 'gpt-4o-mini', // Use cheap model for classification
      messages: [
        { role: 'system', content: 'You are a topic classifier. Return only JSON arrays.' },
        { role: 'user', content: prompt }
      ],
      temperature: 0.3,
      max_tokens: 50
    });

    const content = response.choices[0].message.content.trim();

    // Parse JSON response
    const topics = JSON.parse(content);

    // Validate topics
    const validTopics = topics.filter(topic => ALL_TOPICS.includes(topic));

    return validTopics.length > 0 ? validTopics : ['personality']; // Default to personality

  } catch (error) {
    console.error('AI topic detection failed:', error.message);
    // Fallback to personality if AI fails
    return ['personality'];
  }
}

/**
 * Main topic detection function with fallback strategy
 * @param {string} question - User's question
 * @returns {Promise<string[]>} Array of detected topics
 */
async function detectTopics(question) {
  // Phase 1: Try keyword matching (fast)
  const keywordTopics = detectTopicsByKeywords(question);

  if (keywordTopics.length > 0) {
    console.log(`✓ Topics detected by keywords: ${keywordTopics.join(', ')}`);
    return keywordTopics;
  }

  // Phase 2: Use AI classification (slower but more accurate)
  console.log('⚡ Using AI for topic detection...');
  const aiTopics = await detectTopicsWithAI(question);
  console.log(`✓ Topics detected by AI: ${aiTopics.join(', ')}`);

  return aiTopics;
}

/**
 * Get topic display names for frontend
 * @param {string[]} topics - Topic codes
 * @returns {string[]} Display names
 */
function getTopicDisplayNames(topics) {
  const displayNames = {
    career: 'Career & Success',
    love: 'Love & Relationships',
    marriage: 'Marriage & Partnership',
    health: 'Health & Vitality',
    wealth: 'Wealth & Finance',
    family: 'Family & Children',
    personality: 'Personality & Talents',
    life_purpose: 'Life Purpose & Spirituality'
  };

  return topics.map(topic => displayNames[topic] || topic);
}

module.exports = {
  detectTopics,
  detectTopicsByKeywords,
  detectTopicsWithAI,
  getTopicDisplayNames,
  ALL_TOPICS,
  TOPIC_KEYWORDS
};
