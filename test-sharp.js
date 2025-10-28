// test-sharp.js
// Test if sharp package is working

console.log('Testing sharp package...');

try {
  const sharp = require('sharp');
  console.log('✅ Sharp package loaded successfully');
  console.log('Sharp version:', sharp.versions);
} catch (error) {
  console.error('❌ Sharp package error:', error.message);
  console.error('This might be causing the server crash');
}
