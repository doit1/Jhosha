// debug-crash.js
// Detailed debug script to find the exact crash point

console.log('🔍 Starting detailed debug...');

try {
  console.log('Step 1: Loading dotenv...');
  require('dotenv').config();
  console.log('✅ Dotenv loaded successfully');

  console.log('Step 2: Checking environment variables...');
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  
  console.log('SUPABASE_URL:', supabaseUrl ? `Found (${supabaseUrl.substring(0, 20)}...)` : 'MISSING');
  console.log('SUPABASE_SERVICE_ROLE_KEY:', supabaseServiceKey ? `Found (${supabaseServiceKey.substring(0, 20)}...)` : 'MISSING');

  if (!supabaseUrl || !supabaseServiceKey) {
    console.error('❌ CRASH POINT: Missing environment variables');
    console.error('Available SUPABASE env vars:', Object.keys(process.env).filter(key => key.includes('SUPABASE')));
    process.exit(1);
  }

  console.log('Step 3: Loading Supabase package...');
  const { createClient } = require('@supabase/supabase-js');
  console.log('✅ Supabase package loaded');

  console.log('Step 4: Creating Supabase client...');
  const supabase = createClient(supabaseUrl, supabaseServiceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });
  console.log('✅ Supabase client created');

  console.log('Step 5: Loading Express...');
  const express = require('express');
  console.log('✅ Express loaded');

  console.log('Step 6: Creating Express app...');
  const app = express();
  console.log('✅ Express app created');

  console.log('Step 7: Setting up basic route...');
  app.get('/', (req, res) => {
    res.json({ message: 'Debug server running!' });
  });
  console.log('✅ Route set up');

  console.log('Step 8: Starting server...');
  const PORT = 3000;
  app.listen(PORT, () => {
    console.log(`🎉 SUCCESS! Server running on http://localhost:${PORT}`);
    console.log('✅ All steps completed successfully!');
  });

} catch (error) {
  console.error('❌ CRASH DETECTED!');
  console.error('Error message:', error.message);
  console.error('Error stack:', error.stack);
  console.error('This is where the server is crashing!');
}
