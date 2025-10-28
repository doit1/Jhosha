// middleware/paymentMiddleware.js
// Purpose: Check payment status for dual payment models (session + monthly subscription)

const supabase = require('../config/supabase');
const { errorResponse } = require('../utils/responseHelper');

/**
 * Check if user has free credits remaining
 * Decrements credit if available
 */
const checkFreeCredits = async (req, res, next) => {
  try {
    const userId = req.user.id;

    // Get user profile to check free credits
    const { data: profile, error } = await supabase
      .from('user_profiles')
      .select('free_credits_remaining')
      .eq('user_id', userId)
      .single();

    if (error) {
      console.error('❌ Error fetching user profile:', error);
      return errorResponse(res, 'Failed to verify access', 500);
    }

    // Check if free credits available
    if (profile.free_credits_remaining > 0) {
      // Decrement free credit
      const { error: updateError } = await supabase
        .from('user_profiles')
        .update({ free_credits_remaining: profile.free_credits_remaining - 1 })
        .eq('user_id', userId);

      if (updateError) {
        console.error('❌ Error decrementing free credit:', updateError);
        return errorResponse(res, 'Failed to process request', 500);
      }

      console.log(`✅ Free credit used. Remaining: ${profile.free_credits_remaining - 1}`);
      req.isFreeAccess = true;
      req.creditsRemaining = profile.free_credits_remaining - 1;
      return next();
    }

    // No free credits remaining
    req.isFreeAccess = false;
    return res.status(402).json({
      status: 'payment_required',
      message: 'Free credits used. Choose payment option:',
      options: [
        { type: 'session', price: 3, duration: '1 hour', description: 'Access all 8 insights + chat for 1 hour' },
        { type: 'monthly', price: 10, duration: '30 days', description: 'Unlimited access for 30 days' }
      ]
    });

  } catch (error) {
    console.error('❌ checkFreeCredits error:', error);
    return errorResponse(res, 'Failed to verify access', 500);
  }
};

/**
 * Check if user has valid paid access (session or monthly subscription)
 */
const checkPaidAccess = async (req, res, next) => {
  try {
    const userId = req.user.id;

    // Get user profile to check subscription status
    const { data: profile, error } = await supabase
      .from('user_profiles')
      .select('subscription_tier, session_expires_at, subscription_expires_at, subscription_status')
      .eq('user_id', userId)
      .single();

    if (error) {
      console.error('❌ Error fetching user profile:', error);
      return errorResponse(res, 'Failed to verify access', 500);
    }

    const now = new Date();

    // Check subscription tier
    switch (profile.subscription_tier) {
      case 'monthly':
        // Check if monthly subscription is active
        const subscriptionExpiry = new Date(profile.subscription_expires_at);

        if (subscriptionExpiry > now && profile.subscription_status === 'active') {
          console.log('✅ Active monthly subscription');
          req.accessType = 'monthly';
          req.expiresAt = profile.subscription_expires_at;
          return next();
        } else {
          // Subscription expired
          return res.status(402).json({
            status: 'subscription_expired',
            message: 'Your monthly subscription has expired',
            options: [
              { type: 'session', price: 3, duration: '1 hour' },
              { type: 'monthly', price: 10, duration: '30 days', recommended: true }
            ]
          });
        }

      case 'session':
        // Check if session is still valid
        const sessionExpiry = new Date(profile.session_expires_at);

        if (sessionExpiry > now) {
          console.log('✅ Valid session access');
          req.accessType = 'session';
          req.expiresAt = profile.session_expires_at;
          return next();
        } else {
          // Session expired
          return res.status(402).json({
            status: 'session_expired',
            message: 'Your session has expired',
            options: [
              { type: 'session', price: 3, duration: '1 hour' },
              { type: 'monthly', price: 10, duration: '30 days', recommended: true }
            ]
          });
        }

      case 'free':
      default:
        // No paid access
        return res.status(402).json({
          status: 'payment_required',
          message: 'Choose payment option to unlock all insights:',
          options: [
            { type: 'session', price: 3, duration: '1 hour', description: 'One-time access' },
            { type: 'monthly', price: 10, duration: '30 days', description: 'Best value - unlimited access', recommended: true }
          ]
        });
    }

  } catch (error) {
    console.error('❌ checkPaidAccess error:', error);
    return errorResponse(res, 'Failed to verify access', 500);
  }
};

/**
 * Combined middleware for insight access
 * Tries free credits first, then checks paid access
 */
const checkInsightAccess = async (req, res, next) => {
  try {
    console.log('🔍 checkInsightAccess - req.user:', req.user);

    if (!req.user || !req.user.id) {
      console.error('❌ No user found in request');
      return errorResponse(res, 'Authentication required', 401);
    }

    const userId = req.user.id;
    console.log('👤 Checking access for user:', userId);

    // Get user profile
    const { data: profile, error } = await supabase
      .from('user_profiles')
      .select('free_credits, subscription_tier, session_expires_at, subscription_expires_at')
      .eq('id', userId)
      .single();

    if (error) {
      console.error('❌ Error fetching user profile:', error);
      return errorResponse(res, 'Failed to verify access', 500);
    }

    const now = new Date();

    // Priority 1: Check for active paid subscription (monthly)
    if (profile.subscription_tier === 'monthly' && profile.subscription_expires_at) {
      const subscriptionExpiry = new Date(profile.subscription_expires_at);
      if (subscriptionExpiry > now) {
        console.log('✅ Access via monthly subscription');
        req.accessType = 'monthly';
        req.expiresAt = profile.subscription_expires_at;
        req.isFreeAccess = false;
        return next();
      }
    }

    // Priority 2: Check for active session
    if (profile.subscription_tier === 'session') {
      const sessionExpiry = new Date(profile.session_expires_at);
      if (sessionExpiry > now) {
        console.log('✅ Access via session');
        req.accessType = 'session';
        req.expiresAt = profile.session_expires_at;
        req.isFreeAccess = false;
        return next();
      }
    }

    // Priority 3: Check free credits
    if (profile.free_credits > 0) {
      // Decrement free credit
      const { error: updateError } = await supabase
        .from('user_profiles')
        .update({ free_credits: profile.free_credits - 1 })
        .eq('id', userId);

      if (updateError) {
        console.error('❌ Error decrementing free credit:', updateError);
        return errorResponse(res, 'Failed to process request', 500);
      }

      console.log(`✅ Access via free credit. Remaining: ${profile.free_credits - 1}`);
      req.accessType = 'free';
      req.isFreeAccess = true;
      req.creditsRemaining = profile.free_credits - 1;
      return next();
    }

    // No valid access method found
    return res.status(402).json({
      status: 'payment_required',
      message: 'No active access found. Choose payment option:',
      free_credits_remaining: 0,
      options: [
        {
          type: 'session',
          price: 3,
          duration: '1 hour',
          description: 'Access all 8 insights + chat for 1 hour'
        },
        {
          type: 'monthly',
          price: 10,
          duration: '30 days',
          description: 'Unlimited access - best value',
          recommended: true
        }
      ]
    });

  } catch (error) {
    console.error('❌ checkInsightAccess error:', error);
    return errorResponse(res, 'Failed to verify access', 500);
  }
};

module.exports = {
  checkFreeCredits,
  checkPaidAccess,
  checkInsightAccess
};
