// controllers/scanController-simple.js
// Simplified scan controller without image processing

const supabase = require('../config/supabase');
const { successResponse, errorResponse, validationError } = require('../utils/responseHelper');

/**
 * Upload palm scan (simplified version)
 */
const uploadPalmScan = async (req, res) => {
  try {
    // 1. Check if file was uploaded
    if (!req.file) {
      return validationError(res, ['No image file uploaded']);
    }

    const { hand_type } = req.body;

    // 2. Validate hand_type
    if (!hand_type || !['left', 'right'].includes(hand_type)) {
      return validationError(res, ['hand_type must be either "left" or "right"']);
    }

    // 3. Basic file info
    const fileInfo = {
      originalname: req.file.originalname,
      mimetype: req.file.mimetype,
      size: req.file.size,
      hand_type: hand_type
    };

    // 4. Return success response (simplified)
    return successResponse(res, {
      file_info: fileInfo,
      message: 'File uploaded successfully (simplified version)'
    }, 'Upload successful', 201);

  } catch (error) {
    console.error('❌ Upload error:', error);
    return errorResponse(res, 'Upload failed', 500, error.message);
  }
};

module.exports = {
  uploadPalmScan
};
