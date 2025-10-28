// controllers/scanController.js
// Purpose: Handle palm scan upload logic

const supabase = require('../config/supabase');
const { 
  generateImageHash, 
  validateImageQuality,
  extractExifData,
  createThumbnail,
  calculateFraudScore 
} = require('../utils/imageProcessing');
const { successResponse, errorResponse, validationError } = require('../utils/responseHelper');

const uploadPalmScan = async (req, res) => {
  try {
    console.log('📤 Upload request received');

    if (!req.file) {
      return validationError(res, ['No image file uploaded']);
    }

    const { hand_type } = req.body;
    const imageBuffer = req.file.buffer;

    if (!hand_type || !['left', 'right'].includes(hand_type)) {
      return validationError(res, ['hand_type must be either "left" or "right"']);
    }

    console.log('📊 Validating image quality...');
    const qualityCheck = await validateImageQuality(imageBuffer);
    
    if (qualityCheck.score < 50) {
      return errorResponse(res, 'Image quality too low', 400, {
        score: qualityCheck.score,
        issues: qualityCheck.issues,
        suggestions: [
          'Use better lighting',
          'Hold camera steady',
          'Move closer to palm',
          'Use higher resolution camera'
        ]
      });
    }

    console.log('🔑 Generating image hash...');
    const imageHash = await generateImageHash(imageBuffer);

    console.log('📸 Extracting EXIF data...');
    const exifData = await extractExifData(imageBuffer);

    const { fraudScore, fraudFlags } = calculateFraudScore(exifData, imageHash);

    if (fraudScore > 70) {
      return errorResponse(res, 'Image appears to be edited or invalid', 400, {
        fraud_score: fraudScore,
        flags: fraudFlags,
        message: 'Please upload an original, unedited photo of your palm'
      });
    }

    const userId = req.user?.id;
    
    if (userId) {
      const { data: existingScan } = await supabase
        .from('palm_scans')
        .select('id, uploaded_at')
        .eq('user_id', userId)
        .eq('image_hash', imageHash)
        .single();

      if (existingScan) {
        return errorResponse(res, 'You have already uploaded this palm image', 400, {
          previous_upload: existingScan.uploaded_at,
          message: 'Please upload a new photo'
        });
      }
    }

    console.log('🖼️ Creating thumbnail...');
    const thumbnail = await createThumbnail(imageBuffer);

    const timestamp = Date.now();
    const randomString = Math.random().toString(36).substring(7);
    const filename = `${hand_type}_${timestamp}_${randomString}.jpg`;
    const thumbnailFilename = `thumb_${filename}`;

    console.log('☁️ Uploading to Supabase Storage...');
    
    const imagePath = userId 
      ? `${userId}/${filename}` 
      : `temp/${filename}`;
    
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('palm-images')
      .upload(imagePath, imageBuffer, {
        contentType: 'image/jpeg',
        upsert: false
      });

    if (uploadError) {
      console.error('Upload error:', uploadError);
      return errorResponse(res, 'Failed to upload image', 500, uploadError.message);
    }

    const thumbnailPath = userId 
      ? `${userId}/${thumbnailFilename}` 
      : `temp/${thumbnailFilename}`;
    
    await supabase.storage
      .from('palm-images')
      .upload(thumbnailPath, thumbnail, {
        contentType: 'image/jpeg',
        upsert: false
      });

    const { data: { publicUrl: imageUrl } } = supabase.storage
      .from('palm-images')
      .getPublicUrl(imagePath);

    const { data: { publicUrl: thumbnailUrl } } = supabase.storage
      .from('palm-images')
      .getPublicUrl(thumbnailPath);

    console.log('💾 Saving scan record...');
    
    const scanData = {
      user_id: userId || null,
      image_url: imageUrl,
      image_path: imagePath,
      thumbnail_url: thumbnailUrl,
      hand_type,
      image_hash: imageHash,
      file_size: imageBuffer.length,
      image_width: qualityCheck.width,
      image_height: qualityCheck.height,
      image_format: qualityCheck.format,
      exif_data: exifData,
      image_quality_score: qualityCheck.score,
      fraud_score: fraudScore,
      status: userId ? 'processing' : 'pending'
    };

    const { data: scan, error: dbError } = await supabase
      .from('palm_scans')
      .insert(scanData)
      .select()
      .single();

    if (dbError) {
      console.error('Database error:', dbError);
      return errorResponse(res, 'Failed to save scan', 500, dbError.message);
    }

    console.log('✅ Upload successful!');

    return successResponse(res, {
      scan_id: scan.id,
      image_url: imageUrl,
      thumbnail_url: thumbnailUrl,
      quality_score: qualityCheck.score,
      fraud_score: fraudScore,
      status: scan.status,
      hand_type: hand_type,
      message: userId 
        ? 'Palm scan uploaded successfully. Processing...'
        : 'Palm scan uploaded. Please sign up to continue.'
    }, 'Upload successful', 201);

  } catch (error) {
    console.error('❌ Upload error:', error);
    return errorResponse(res, 'Upload failed', 500, error.message);
  }
};

/**
 * Create a new palm reading session before uploading hands
 */
const createPalmSession = async (req, res) => {
  try {
    console.log('🆕 Creating palm reading session...');

    const userId = req.user?.id || null;

    if (!userId) {
      return errorResponse(res, 'Authentication required to create session', 401);
    }

    // Get next reading number
    const { data: readingNumData, error: numError } = await supabase
      .rpc('get_next_reading_number', { p_user_id: userId });

    if (numError) {
      console.error('Error getting reading number:', numError);
      return errorResponse(res, 'Failed to create session', 500, numError.message);
    }

    const readingNumber = readingNumData || 1;

    // Check for previous readings
    const { data: previousReading } = await supabase
      .from('palm_reading_sessions')
      .select('session_id, created_at, reading_number')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    // Create new session
    const { data: session, error: sessionError } = await supabase
      .from('palm_reading_sessions')
      .insert({
        user_id: userId,
        reading_number: readingNumber,
        status: 'incomplete',
        left_hand_uploaded: false,
        right_hand_uploaded: false
      })
      .select()
      .single();

    if (sessionError) {
      console.error('Session creation error:', sessionError);
      return errorResponse(res, 'Failed to create session', 500, sessionError.message);
    }

    console.log('✅ Session created:', session.session_id);

    const response = {
      session_id: session.session_id,
      reading_number: session.reading_number,
      status: session.status,
      message: 'Palm reading session created. Please upload both hands.',
      next_steps: [
        'Upload left hand image',
        'Upload right hand image'
      ]
    };

    if (previousReading) {
      response.previous_reading = {
        session_id: previousReading.session_id,
        date: previousReading.created_at,
        reading_number: previousReading.reading_number,
        months_ago: Math.floor((Date.now() - new Date(previousReading.created_at)) / (1000 * 60 * 60 * 24 * 30))
      };
    }

    return successResponse(res, response, 'Session created', 201);

  } catch (error) {
    console.error('❌ Session creation error:', error);
    return errorResponse(res, 'Failed to create session', 500, error.message);
  }
};

/**
 * Upload hand image to an existing session
 */
const uploadPalmToSession = async (req, res) => {
  try {
    console.log('📤 Upload to session request received');

    const { sessionId } = req.params;
    const { hand_type } = req.body;

    if (!req.file) {
      return validationError(res, ['No image file uploaded']);
    }

    if (!hand_type || !['left', 'right'].includes(hand_type)) {
      return validationError(res, ['hand_type must be either "left" or "right"']);
    }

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

    // Check if this hand already uploaded
    const handField = hand_type === 'left' ? 'left_hand_uploaded' : 'right_hand_uploaded';
    if (session[handField]) {
      return errorResponse(res, `${hand_type} hand already uploaded for this session`, 400);
    }

    const imageBuffer = req.file.buffer;

    // ===== REUSE EXISTING VALIDATION LOGIC =====
    console.log('📊 Validating image quality...');
    const qualityCheck = await validateImageQuality(imageBuffer);

    if (qualityCheck.score < 50) {
      return errorResponse(res, 'Image quality too low', 400, {
        score: qualityCheck.score,
        issues: qualityCheck.issues,
        suggestions: [
          'Use better lighting',
          'Hold camera steady',
          'Move closer to palm',
          'Use higher resolution camera'
        ]
      });
    }

    console.log('🔑 Generating image hash...');
    const imageHash = await generateImageHash(imageBuffer);

    console.log('📸 Extracting EXIF data...');
    const exifData = await extractExifData(imageBuffer);

    const { fraudScore, fraudFlags } = calculateFraudScore(exifData, imageHash);

    if (fraudScore > 70) {
      return errorResponse(res, 'Image appears to be edited or invalid', 400, {
        fraud_score: fraudScore,
        flags: fraudFlags,
        message: 'Please upload an original, unedited photo of your palm'
      });
    }

    // Check for duplicate within THIS session
    const { data: existingScan } = await supabase
      .from('palm_scans')
      .select('id')
      .eq('session_id', sessionId)
      .eq('image_hash', imageHash)
      .single();

    if (existingScan) {
      return errorResponse(res, 'This image already uploaded in this session', 400);
    }

    console.log('🖼️ Creating thumbnail...');
    const thumbnail = await createThumbnail(imageBuffer);

    // Session-based file naming
    const timestamp = Date.now();
    const filename = `${hand_type}-hand-${timestamp}.jpg`;
    const thumbnailFilename = `thumb-${hand_type}-${timestamp}.jpg`;

    console.log('☁️ Uploading to Supabase Storage...');

    // Path: userId/session-{sessionId}/left-hand.jpg
    const imagePath = `${userId}/session-${sessionId}/${filename}`;
    const thumbnailPath = `${userId}/session-${sessionId}/${thumbnailFilename}`;

    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('palm-images')
      .upload(imagePath, imageBuffer, {
        contentType: 'image/jpeg',
        upsert: false
      });

    if (uploadError) {
      console.error('Upload error:', uploadError);
      return errorResponse(res, 'Failed to upload image', 500, uploadError.message);
    }

    await supabase.storage
      .from('palm-images')
      .upload(thumbnailPath, thumbnail, {
        contentType: 'image/jpeg',
        upsert: false
      });

    const { data: { publicUrl: imageUrl } } = supabase.storage
      .from('palm-images')
      .getPublicUrl(imagePath);

    const { data: { publicUrl: thumbnailUrl } } = supabase.storage
      .from('palm-images')
      .getPublicUrl(thumbnailPath);

    console.log('💾 Saving scan record...');

    const scanData = {
      session_id: sessionId,
      user_id: userId,
      image_url: imageUrl,
      image_path: imagePath,
      thumbnail_url: thumbnailUrl,
      hand_type,
      image_hash: imageHash,
      file_size: imageBuffer.length,
      image_width: qualityCheck.width,
      image_height: qualityCheck.height,
      image_format: qualityCheck.format,
      exif_data: exifData,
      image_quality_score: qualityCheck.score,
      fraud_score: fraudScore,
      status: 'processing'
    };

    const { data: scan, error: dbError } = await supabase
      .from('palm_scans')
      .insert(scanData)
      .select()
      .single();

    if (dbError) {
      console.error('Database error:', dbError);
      return errorResponse(res, 'Failed to save scan', 500, dbError.message);
    }

    // Update session: mark hand as uploaded
    const updateData = {
      [handField]: true
    };

    // Check if both hands now uploaded
    const otherHandField = hand_type === 'left' ? 'right_hand_uploaded' : 'left_hand_uploaded';
    const bothHandsUploaded = session[otherHandField] === true;

    if (bothHandsUploaded) {
      updateData.status = 'ready';
      updateData.completed_at = new Date().toISOString();
    }

    const { error: updateError } = await supabase
      .from('palm_reading_sessions')
      .update(updateData)
      .eq('session_id', sessionId);

    if (updateError) {
      console.error('Session update error:', updateError);
    }

    console.log('✅ Upload successful!');

    return successResponse(res, {
      scan_id: scan.id,
      session_id: sessionId,
      image_url: imageUrl,
      thumbnail_url: thumbnailUrl,
      hand_type: hand_type,
      quality_score: qualityCheck.score,
      fraud_score: fraudScore,
      session_status: bothHandsUploaded ? 'ready' : 'incomplete',
      hands_uploaded: {
        left: hand_type === 'left' ? true : session.left_hand_uploaded,
        right: hand_type === 'right' ? true : session.right_hand_uploaded
      },
      message: bothHandsUploaded
        ? 'Both hands uploaded! Ready to generate insights.'
        : `${hand_type} hand uploaded. Please upload ${hand_type === 'left' ? 'right' : 'left'} hand.`,
      next_step: bothHandsUploaded
        ? 'Generate insights using POST /api/insights/generate/:sessionId'
        : `Upload ${hand_type === 'left' ? 'right' : 'left'} hand`
    }, 'Upload successful', 201);

  } catch (error) {
    console.error('❌ Upload error:', error);
    return errorResponse(res, 'Upload failed', 500, error.message);
  }
};

module.exports = {
  uploadPalmScan,
  createPalmSession,
  uploadPalmToSession
};