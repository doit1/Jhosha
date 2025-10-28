const supabase = require('../config/supabase');

/**
 * Purchase a 1-hour session for $3
 * Grants access to all 8 insights + chat for 1 hour
 */
const purchaseSession = async (req, res) => {
  try {
    console.log('=³ Processing payment: session');

    // Validation
    if (!req.user || !req.user.id) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required'
      });
    }

    const userId = req.user.id;

    // Calculate expiry: 1 hour from now
    const sessionExpiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();

    // Step 1: Update user_profiles
    const { data: updatedUser, error: updateError } = await supabase
      .from('user_profiles')
      .update({
        subscription_tier: 'session',
        session_expires_at: sessionExpiresAt,
        total_insights_unlocked: 8
      })
      .eq('id', userId)
      .select()
      .single();

    if (updateError) {
      console.error('Error updating user profile:', updateError);
      return res.status(500).json({
        success: false,
        error: 'Failed to update user profile',
        details: updateError.message
      });
    }

    // Step 2: Log payment in payments table
    const { data: payment, error: paymentError } = await supabase
      .from('payments')
      .insert({
        user_id: userId,
        amount: 3.00,
        currency: 'USD',
        status: 'completed',
        payment_type: 'session',
        payment_method: req.body.payment_method || 'card',
        completed_at: new Date().toISOString()
      })
      .select()
      .single();

    if (paymentError) {
      console.error('Error logging payment:', paymentError);
      return res.status(500).json({
        success: false,
        error: 'Failed to log payment',
        details: paymentError.message
      });
    }

    // Step 3: Return success response
    return res.status(200).json({
      success: true,
      message: 'Session purchased successfully',
      data: {
        subscription_tier: 'session',
        session_expires_at: sessionExpiresAt,
        insights_unlocked: 8,
        access_duration: '1 hour',
        amount_paid: 3.00,
        currency: 'USD'
      }
    });

  } catch (error) {
    console.error('Payment controller error:', error);
    return res.status(500).json({
      success: false,
      error: 'Payment processing failed',
      details: error.message
    });
  }
};

/**
 * Purchase a monthly subscription for $10
 * Grants unlimited access to all features for 30 days
 */
const purchaseSubscription = async (req, res) => {
  try {
    console.log('=³ Processing payment: monthly');

    // Validation
    if (!req.user || !req.user.id) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required'
      });
    }

    const userId = req.user.id;

    // Calculate expiry: 30 days from now
    const subscriptionExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

    // Step 1: Update user_profiles
    const { data: updatedUser, error: updateError } = await supabase
      .from('user_profiles')
      .update({
        subscription_tier: 'monthly',
        subscription_expires_at: subscriptionExpiresAt,
        total_insights_unlocked: 8,
        session_expires_at: null // Clear any existing session
      })
      .eq('id', userId)
      .select()
      .single();

    if (updateError) {
      console.error('Error updating user profile:', updateError);
      return res.status(500).json({
        success: false,
        error: 'Failed to update user profile',
        details: updateError.message
      });
    }

    // Step 2: Log payment
    const { data: payment, error: paymentError } = await supabase
      .from('payments')
      .insert({
        user_id: userId,
        amount: 10.00,
        currency: 'USD',
        status: 'completed',
        payment_type: 'monthly',
        payment_method: req.body.payment_method || 'card',
        completed_at: new Date().toISOString()
      })
      .select()
      .single();

    if (paymentError) {
      console.error('Error logging payment:', paymentError);
      return res.status(500).json({
        success: false,
        error: 'Failed to log payment',
        details: paymentError.message
      });
    }

    // Step 3: Return success response
    return res.status(200).json({
      success: true,
      message: 'Monthly subscription purchased successfully',
      data: {
        subscription_tier: 'monthly',
        subscription_expires_at: subscriptionExpiresAt,
        insights_unlocked: 8,
        access_duration: '30 days',
        amount_paid: 10.00,
        currency: 'USD'
      }
    });

  } catch (error) {
    console.error('Payment controller error:', error);
    return res.status(500).json({
      success: false,
      error: 'Payment processing failed',
      details: error.message
    });
  }
};

/**
 * Get current payment and subscription status for the user
 */
const getPaymentStatus = async (req, res) => {
  try {
    // Validation
    if (!req.user || !req.user.id) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required'
      });
    }

    const userId = req.user.id;

    // Query user_profiles for subscription info
    const { data: user, error } = await supabase
      .from('user_profiles')
      .select('subscription_tier, session_expires_at, subscription_expires_at, free_credits, total_insights_unlocked')
      .eq('id', userId)
      .single();

    if (error) {
      console.error('Error fetching user profile:', error);
      return res.status(500).json({
        success: false,
        error: 'Failed to fetch payment status',
        details: error.message
      });
    }

    // Check status
    const now = new Date();
    let accessStatus = 'free';
    let expiresAt = null;
    let isActive = false;

    if (user.subscription_tier === 'monthly') {
      const expiryDate = new Date(user.subscription_expires_at);
      isActive = expiryDate > now;
      accessStatus = isActive ? 'monthly_active' : 'monthly_expired';
      expiresAt = user.subscription_expires_at;
    } else if (user.subscription_tier === 'session') {
      const expiryDate = new Date(user.session_expires_at);
      isActive = expiryDate > now;
      accessStatus = isActive ? 'session_active' : 'session_expired';
      expiresAt = user.session_expires_at;
    }

    return res.status(200).json({
      success: true,
      data: {
        subscription_tier: user.subscription_tier,
        access_status: accessStatus,
        is_active: isActive,
        expires_at: expiresAt,
        free_credits_remaining: user.free_credits,
        total_insights_unlocked: user.total_insights_unlocked,
        payment_options: [
          { type: 'session', price: 3, duration: '1 hour' },
          { type: 'monthly', price: 10, duration: '30 days' }
        ]
      }
    });

  } catch (error) {
    console.error('Payment controller error:', error);
    return res.status(500).json({
      success: false,
      error: 'Payment processing failed',
      details: error.message
    });
  }
};

module.exports = {
  purchaseSession,
  purchaseSubscription,
  getPaymentStatus
};
