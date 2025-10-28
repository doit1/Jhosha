// routes/insights.js
// Purpose: Define insight-related API routes

const express = require('express');
const router = express.Router();
const { verifyToken } = require('../middleware/authMiddleware');
const { checkInsightAccess } = require('../middleware/paymentMiddleware');
const {
  generateInsights,
  getInsights
} = require('../controllers/insightsController');
const {
  generateChatInsight,
  getChatHistory
} = require('../controllers/chatController');

// Generate insights (protected by payment middleware)
// Flow: verifyToken → checkInsightAccess → generateInsights
router.post('/generate/:sessionId', verifyToken, checkInsightAccess, generateInsights);

// Get existing insights (authentication only)
router.get('/:sessionId', verifyToken, getInsights);

// Chat endpoints - Generate chat insight based on user question
router.post('/chat/:sessionId', verifyToken, generateChatInsight);

// Chat history - Get complete chat/insight history for a session
router.get('/chat/:sessionId/history', verifyToken, getChatHistory);

module.exports = router;
