// test-routes.js
// Test if routes can be loaded without errors

console.log('🧪 Testing route loading...');

try {
  console.log('1. Loading express...');
  const express = require('express');
  console.log('✅ Express loaded');

  console.log('2. Loading multer...');
  const upload = require('./config/multer');
  console.log('✅ Multer loaded');

  console.log('3. Loading scan controller...');
  const { uploadPalmScan } = require('./controllers/scanController');
  console.log('✅ Scan controller loaded');

  console.log('4. Creating router...');
  const router = express.Router();
  router.post('/upload', upload.single('palm_image'), uploadPalmScan);
  console.log('✅ Router created');

  console.log('5. Testing route registration...');
  const app = express();
  app.use('/api/scan', router);
  console.log('✅ Routes registered successfully');

  console.log('🎉 All route components loaded successfully!');

} catch (error) {
  console.error('❌ Error loading routes:', error.message);
  console.error('Stack trace:', error.stack);
}
