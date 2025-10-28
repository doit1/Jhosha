const express = require('express');
const router = express.Router();
const chatController = require('../controllers/chatController');
const { verifyToken } = require('../middleware/authMiddleware');

/**
 * Chat Routes
 * All routes require authentication
 */

/**
 * @route   POST /api/insights/chat/:sessionId
 * @desc    Generate chat insight based on user question
 * @access  Private (requires auth token)
 * @body    { question: string }
 */
router.post(
  '/chat/:sessionId',
  verifyToken,
  chatController.generateChatInsight
);

/**
 * @route   GET /api/insights/chat/:sessionId/history
 * @desc    Get complete chat history for a session
 * @access  Private (requires auth token)
 */
router.get(
  '/chat/:sessionId/history',
  verifyToken,
  chatController.getChatHistory
);

module.exports = router;
