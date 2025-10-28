// server.js
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Health check
app.get('/', (req, res) => {
  res.json({ 
    message: '🌟 Jhosha API is running!',
    version: '1.0.0',
    status: 'healthy'
  });
});

// Database health check
app.get('/api/health/db', async (req, res) => {
  const supabase = require('./config/supabase');
  
  try {
    const { data, error } = await supabase
      .from('insight_categories')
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

// Import routes
const scanRoutes = require('./routes/scan');
const authRoutes = require('./routes/auth');
const insightsRoutes = require('./routes/insights');
const paymentRoutes = require('./routes/payment');

// Register routes
app.use('/api/auth', authRoutes);
app.use('/api/scan', scanRoutes);
app.use('/api/insights', insightsRoutes);
app.use('/api/payment', paymentRoutes);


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

// Start server
app.listen(PORT, () => {
  console.log('\n🚀 ============================================');
  console.log(`   Jhosha Backend Server`);
  console.log(`   Port: ${PORT}`);
  console.log(`   Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log('   ============================================\n');
});