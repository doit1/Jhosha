// simple-server.js
// Simplified server without scan routes to test

console.log('🚀 Starting simplified server...');

const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

console.log('✅ Basic modules loaded');

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

console.log('✅ Middleware set up');

// Health check endpoint
app.get('/', (req, res) => {
  res.json({ 
    message: '🌟 Jhosha API is running!',
    version: '1.0.0',
    status: 'healthy'
  });
});

console.log('✅ Basic route set up');

// Test database connection endpoint (without loading scan routes)
app.get('/api/health/db', async (req, res) => {
  try {
    console.log('Testing Supabase connection...');
    const supabase = require('./config/supabase');
    
    const { data, error } = await supabase
      .from('user_profiles')
      .select('count')
      .limit(1);
    
    if (error) throw error;
    
    res.json({ 
      database: 'connected',
      message: '✅ Database connection successful'
    });
  } catch (error) {
    res.status(500).json({ 
      database: 'error',
      message: error.message 
    });
  }
});

console.log('✅ Database health route set up');

// 404 handler
app.use((req, res) => {
  res.status(404).json({ 
    error: 'Route not found',
    path: req.path 
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error('❌ Error:', err);
  res.status(500).json({ 
    error: 'Internal server error',
    message: err.message 
  });
});

console.log('✅ Error handlers set up');

// Start server
app.listen(PORT, () => {
  console.log('\n🚀 ============================================');
  console.log(`   Jhosha Backend Server (Simplified)`);
  console.log(`   Port: ${PORT}`);
  console.log(`   Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log('   ============================================\n');
  console.log('✅ Server started successfully!');
});

console.log('✅ Server setup complete');
