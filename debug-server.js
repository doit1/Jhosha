// debug-server.js
// Simple debug script to test server startup

console.log('🔍 Starting debug...');

try {
  console.log('1. Loading dotenv...');
  require('dotenv').config();
  console.log('✅ Dotenv loaded');

  console.log('2. Loading express...');
  const express = require('express');
  console.log('✅ Express loaded');

  console.log('3. Loading cors...');
  const cors = require('cors');
  console.log('✅ CORS loaded');

  console.log('4. Loading Supabase config...');
  const supabase = require('./config/supabase');
  console.log('✅ Supabase config loaded');

  console.log('5. Loading scan routes...');
  const scanRoutes = require('./routes/scan');
  console.log('✅ Scan routes loaded');

  console.log('6. Creating Express app...');
  const app = express();
  console.log('✅ Express app created');

  console.log('7. Setting up middleware...');
  app.use(cors());
  app.use(express.json());
  console.log('✅ Middleware set up');

  console.log('8. Setting up routes...');
  app.get('/', (req, res) => res.json({ message: 'Debug server running' }));
  app.use('/api/scan', scanRoutes);
  console.log('✅ Routes set up');

  console.log('9. Starting server...');
  const PORT = 3000;
  app.listen(PORT, () => {
    console.log(`🚀 Debug server running on port ${PORT}`);
    console.log('✅ Server started successfully!');
  });

} catch (error) {
  console.error('❌ Error during startup:', error.message);
  console.error('Stack trace:', error.stack);
}
