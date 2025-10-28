// routes/scan-simple.js
// Simplified scan routes without complex dependencies

const express = require('express');
const router = express.Router();
const upload = require('../config/multer');
const { uploadPalmScan } = require('../controllers/scanController-simple');

/**
 * POST /api/scan/upload
 * Upload palm image (simplified version)
 */
router.post('/upload', upload.single('palm_image'), uploadPalmScan);

module.exports = router;
