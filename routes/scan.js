// routes/scan.js
// Purpose: Define scan-related API routes

const express = require('express');
const router = express.Router();
const upload = require('../config/multer');
const { verifyToken } = require('../middleware/authMiddleware');
const {
  uploadPalmScan,           // Existing
  createPalmSession,        // NEW
  uploadPalmToSession       // NEW
} = require('../controllers/scanController');

// Existing route (keep for backward compatibility)
router.post('/upload', upload.single('image'), uploadPalmScan);

// NEW: Create palm reading session
router.post('/create-session', verifyToken, createPalmSession);

// NEW: Upload hand to session
router.post('/upload/:sessionId', verifyToken, upload.single('image'), uploadPalmToSession);

module.exports = router;