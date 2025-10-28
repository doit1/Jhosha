// test-image-processing.js
// Test if imageProcessing utility loads without errors

console.log('🧪 Testing imageProcessing utility...');

try {
  console.log('1. Loading sharp...');
  const sharp = require('sharp');
  console.log('✅ Sharp loaded successfully');

  console.log('2. Loading imageProcessing...');
  const imageProcessing = require('./utils/imageProcessing');
  console.log('✅ ImageProcessing loaded successfully');

  console.log('3. Testing functions...');
  console.log('Available functions:', Object.keys(imageProcessing));
  console.log('🎉 ImageProcessing utility works!');

} catch (error) {
  console.error('❌ Error in imageProcessing:', error.message);
  console.error('Stack trace:', error.stack);
}
