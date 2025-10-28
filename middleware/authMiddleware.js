// middleware/authMiddleware.js
// Purpose: Verify user is authenticated

const supabase = require('../config/supabase');
const { errorResponse } = require('../utils/responseHelper');

const authMiddleware = async (req, res, next) => {
  try {
    // Get token from Authorization header
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return errorResponse(res, 'Authentication required', 401);
    }

    const token = authHeader.split(' ')[1];

    // Verify token with Supabase
    const { data: { user }, error } = await supabase.auth.getUser(token);

    if (error || !user) {
      return errorResponse(res, 'Invalid or expired token', 401);
    }

    // Attach user to request
    req.user = user;
    next();

  } catch (error) {
    console.error('❌ Auth middleware error:', error);
    return errorResponse(res, 'Authentication failed', 401);
  }
};

module.exports = {
  verifyToken: authMiddleware,
  authMiddleware
};