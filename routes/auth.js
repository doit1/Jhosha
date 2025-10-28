// routes/auth.js
const express = require('express');
const router = express.Router();
const {
  signup,
  login,
  getGoogleAuthUrl,
  handleOAuthCallback,
  completeProfile,
  refreshToken,
  requestPasswordReset,
  updatePassword,
  getCurrentUser,
  logout
} = require('../controllers/authController');
const { verifyToken } = require('../middleware/authMiddleware');

// Public routes
router.post('/signup', signup);
router.post('/login', login);
router.get('/google', getGoogleAuthUrl);
router.get('/callback', handleOAuthCallback);
router.post('/refresh', refreshToken);
router.post('/password-reset/request', requestPasswordReset);
router.post('/password-reset/update', updatePassword);

// Protected routes
router.get('/me', verifyToken, getCurrentUser);
router.post('/complete-profile', verifyToken, completeProfile);
router.post('/logout', verifyToken, logout);

module.exports = router;