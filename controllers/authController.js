// controllers/authController.js
// Purpose: Handle user authentication (Email + Google OAuth)

const supabase = require('../config/supabase');
const { successResponse, errorResponse, validationError } = require('../utils/responseHelper');

/**
 * Email/Password Signup
 */
const signup = async (req, res) => {
  try {
    const { email, password, gender, date_of_birth, full_name } = req.body;

    // Validation
    if (!email || !password) {
      return validationError(res, ['Email and password are required']);
    }

    if (!gender || !['male', 'female', 'other', 'prefer_not_to_say'].includes(gender)) {
      return validationError(res, ['Valid gender is required']);
    }

    if (!date_of_birth) {
      return validationError(res, ['Date of birth is required']);
    }

    if (password.length < 8) {
      return validationError(res, ['Password must be at least 8 characters']);
    }

    console.log('📝 Creating user account...');

    // Create user with Supabase Auth
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: full_name || null,
          gender,
          date_of_birth
        },
        emailRedirectTo: `${process.env.FRONTEND_URL}/auth/callback`
      }
    });

    if (authError) {
      console.error('Auth error:', authError);
      return errorResponse(res, authError.message, 400);
    }

    if (!authData.user) {
      return errorResponse(res, 'Signup failed', 400);
    }

    const userId = authData.user.id;
    console.log('✅ User created:', userId);

    // Create user profile with initial free credits
    const { error: profileError } = await supabase
      .from('user_profiles')
      .upsert({
        id: userId,
        email: authData.user.email,
        full_name: full_name || null,
        gender,
        date_of_birth,
        subscription_tier: 'free',
        free_credits: 3,
        total_insights_unlocked: 0
      }, {
        onConflict: 'id'
      });

    if (profileError) {
      console.error('❌ Profile creation error:', profileError);
    } else {
      console.log('✅ User profile created with 3 free credits');
    }

    // Link any pending scans
    await linkPendingScans(userId);

    return successResponse(res, {
      user: {
        id: userId,
        email: authData.user.email,
        email_confirmed: authData.user.email_confirmed_at ? true : false
      },
      session: authData.session,
      message: authData.user.email_confirmed_at 
        ? 'Account created successfully' 
        : 'Please check your email to verify your account'
    }, 'Signup successful', 201);

  } catch (error) {
    console.error('❌ Signup error:', error);
    return errorResponse(res, 'Signup failed', 500, error.message);
  }
};

/**
 * Email/Password Login
 */
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return validationError(res, ['Email and password are required']);
    }

    console.log('🔐 Logging in user...');

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      console.error('Login error:', error);
      return errorResponse(res, 'Invalid email or password', 401);
    }

    console.log('✅ Login successful');

    // Get or create profile
    let { data: profile, error: profileError } = await supabase
      .from('user_profiles')
      .select('*')
      .eq('id', data.user.id)
      .single();

    // If profile doesn't exist, create it
    if (profileError || !profile) {
      console.log('📝 Profile not found, creating one...');

      const userMetadata = data.user.user_metadata || {};

      const { data: newProfile } = await supabase
        .from('user_profiles')
        .insert({
          id: data.user.id,
          email: data.user.email,
          full_name: userMetadata.full_name || null,
          gender: userMetadata.gender || 'prefer_not_to_say',
          date_of_birth: userMetadata.date_of_birth || null,
          subscription_tier: 'free',
          free_credits: 3,
          total_insights_unlocked: 0
        })
        .select()
        .single();

      profile = newProfile;
      console.log('✅ Profile created with 3 free credits');
    }

    return successResponse(res, {
      user: {
        id: data.user.id,
        email: data.user.email,
        ...profile
      },
      session: data.session
    }, 'Login successful');

  } catch (error) {
    console.error('❌ Login error:', error);
    return errorResponse(res, 'Login failed', 500, error.message);
  }
};

/**
 * Google OAuth URL Generator
 */
const getGoogleAuthUrl = async (req, res) => {
  try {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${process.env.FRONTEND_URL}/auth/callback`,
        queryParams: {
          access_type: 'offline',
          prompt: 'consent'
        }
      }
    });

    if (error) {
      return errorResponse(res, error.message, 400);
    }

    return successResponse(res, {
      url: data.url,
      provider: data.provider
    }, 'Google auth URL generated');

  } catch (error) {
    console.error('❌ Google auth error:', error);
    return errorResponse(res, 'Failed to generate Google auth URL', 500, error.message);
  }
};

/**
 * Handle OAuth Callback
 */
const handleOAuthCallback = async (req, res) => {
  try {
    const { code, provider } = req.query;

    if (!code) {
      return errorResponse(res, 'Authorization code missing', 400);
    }

    console.log(`🔐 Processing ${provider} OAuth callback...`);

    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      console.error('OAuth error:', error);
      return errorResponse(res, error.message, 400);
    }

    const userId = data.user.id;

    // Check if profile needs additional info (gender, DOB)
    const { data: profile } = await supabase
      .from('user_profiles')
      .select('gender, date_of_birth')
      .eq('id', userId)
      .single();

    const needsAdditionalInfo = !profile?.gender || !profile?.date_of_birth;

    // Link any pending scans
    await linkPendingScans(userId);

    return successResponse(res, {
      user: {
        id: userId,
        email: data.user.email,
        ...profile
      },
      session: data.session,
      needs_additional_info: needsAdditionalInfo,
      message: needsAdditionalInfo 
        ? 'Please complete your profile' 
        : 'Login successful'
    }, 'OAuth login successful');

  } catch (error) {
    console.error('❌ OAuth callback error:', error);
    return errorResponse(res, 'OAuth callback failed', 500, error.message);
  }
};

/**
 * Complete Profile (for OAuth users)
 */
const completeProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const { gender, date_of_birth } = req.body;

    if (!gender || !['male', 'female', 'other', 'prefer_not_to_say'].includes(gender)) {
      return validationError(res, ['Valid gender is required']);
    }

    if (!date_of_birth) {
      return validationError(res, ['Date of birth is required']);
    }

    await supabase
      .from('user_profiles')
      .update({ gender, date_of_birth })
      .eq('id', userId);

    const { data: profile } = await supabase
      .from('user_profiles')
      .select('*')
      .eq('id', userId)
      .single();

    return successResponse(res, profile, 'Profile completed successfully');

  } catch (error) {
    console.error('❌ Complete profile error:', error);
    return errorResponse(res, 'Failed to complete profile', 500, error.message);
  }
};

/**
 * Refresh Access Token
 */
const refreshToken = async (req, res) => {
  try {
    const { refresh_token } = req.body;

    if (!refresh_token) {
      return validationError(res, ['Refresh token is required']);
    }

    const { data, error } = await supabase.auth.refreshSession({
      refresh_token
    });

    if (error) {
      return errorResponse(res, 'Invalid refresh token', 401);
    }

    return successResponse(res, {
      session: data.session
    }, 'Token refreshed');

  } catch (error) {
    console.error('❌ Refresh token error:', error);
    return errorResponse(res, 'Token refresh failed', 500, error.message);
  }
};

/**
 * Request Password Reset
 */
const requestPasswordReset = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return validationError(res, ['Email is required']);
    }

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${process.env.FRONTEND_URL}/auth/reset-password`
    });

    if (error) {
      return errorResponse(res, error.message, 400);
    }

    return successResponse(res, null, 'Password reset email sent');

  } catch (error) {
    console.error('❌ Password reset error:', error);
    return errorResponse(res, 'Password reset failed', 500, error.message);
  }
};

/**
 * Update Password
 */
const updatePassword = async (req, res) => {
  try {
    const { password } = req.body;

    if (!password || password.length < 8) {
      return validationError(res, ['Password must be at least 8 characters']);
    }

    const { error } = await supabase.auth.updateUser({
      password
    });

    if (error) {
      return errorResponse(res, error.message, 400);
    }

    return successResponse(res, null, 'Password updated successfully');

  } catch (error) {
    console.error('❌ Update password error:', error);
    return errorResponse(res, 'Password update failed', 500, error.message);
  }
};

/**
 * Get Current User
 */
const getCurrentUser = async (req, res) => {
  try {
    const userId = req.user.id;

    const { data: profile } = await supabase
      .from('user_profiles')
      .select('*')
      .eq('id', userId)
      .single();

    // Get scan count
    const { count: scanCount } = await supabase
      .from('palm_scans')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId);

    return successResponse(res, {
      id: userId,
      email: req.user.email,
      ...profile,
      total_scans: scanCount || 0
    });

  } catch (error) {
    console.error('❌ Get user error:', error);
    return errorResponse(res, 'Failed to get user', 500, error.message);
  }
};

/**
 * Logout
 */
const logout = async (req, res) => {
  try {
    const { error } = await supabase.auth.signOut();

    if (error) {
      return errorResponse(res, error.message, 400);
    }

    return successResponse(res, null, 'Logout successful');

  } catch (error) {
    console.error('❌ Logout error:', error);
    return errorResponse(res, 'Logout failed', 500, error.message);
  }
};

/**
 * Helper: Link pending scans to user
 */
const linkPendingScans = async (userId) => {
  try {
    const { data: pendingScans } = await supabase
      .from('palm_scans')
      .select('*')
      .eq('status', 'pending')
      .is('user_id', null)
      .order('uploaded_at', { ascending: false })
      .limit(5);

    if (pendingScans && pendingScans.length > 0) {
      console.log(`🔗 Linking ${pendingScans.length} pending scan(s) to user...`);
      
      for (const scan of pendingScans) {
        await supabase
          .from('palm_scans')
          .update({
            user_id: userId,
            status: 'processing'
          })
          .eq('id', scan.id);
      }
      
      console.log('✅ Scans linked');
    }
  } catch (error) {
    console.error('Error linking scans:', error);
  }
};

module.exports = {
  signup,
  login,
  getGoogleAuthUrl,
  handleOAuthCallback,
  completeProfile,
  refreshToken,
  requestPasswordReset,
  updatePassword,
  getCurrentUser,
  logout
};