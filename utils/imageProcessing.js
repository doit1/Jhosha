// utils/imageProcessing.js
// Purpose: Minimal image processing - bug-free version

const sharp = require('sharp');
const crypto = require('crypto');

/**
 * Generate simple hash of image
 */
const generateImageHash = (imageBuffer) => {
  return crypto.createHash('md5').update(imageBuffer).digest('hex');
};

/**
 * Basic image validation
 */
const validateImageQuality = async (imageBuffer) => {
  try {
    const metadata = await sharp(imageBuffer).metadata();
    
    const quality = {
      width: metadata.width,
      height: metadata.height,
      format: metadata.format,
      size: imageBuffer.length,
      score: 70, // Default good score
      issues: []
    };

    // Only check critical issues
    if (metadata.width < 300 || metadata.height < 300) {
      quality.score = 20;
      quality.issues.push('Image too small');
    }

    const sizeMB = imageBuffer.length / (1024 * 1024);
    if (sizeMB > 10) {
      quality.score = 30;
      quality.issues.push('File too large (max 10MB)');
    }

    return quality;
  } catch (error) {
    throw new Error('Invalid image file');
  }
};

/**
 * Get basic image info
 */
const extractExifData = async (imageBuffer) => {
  try {
    const metadata = await sharp(imageBuffer).metadata();
    return {
      width: metadata.width,
      height: metadata.height,
      format: metadata.format
    };
  } catch (error) {
    return null;
  }
};

/**
 * Create thumbnail
 */
const createThumbnail = async (imageBuffer) => {
  try {
    return await sharp(imageBuffer)
      .resize(300, 300, { fit: 'cover' })
      .jpeg({ quality: 80 })
      .toBuffer();
  } catch (error) {
    throw new Error('Thumbnail creation failed');
  }
};

/**
 * Simple fraud check
 */
const calculateFraudScore = () => {
  // Simplified - just return low fraud score
  // Can enhance later with real checks
  return { 
    fraudScore: 10, 
    fraudFlags: {
      edited: false,
      screenshot: false,
      no_exif: false
    }
  };
};

module.exports = {
  generateImageHash,
  validateImageQuality,
  extractExifData,
  createThumbnail,
  calculateFraudScore
};