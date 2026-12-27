const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');
const RefreshToken = require('../models/RefreshToken');
const {
  REFRESH_TOKEN_COOKIE,
  hashToken,
  verifyRefreshToken,
  clearAuthCookies,
  issueSessionTokens,
} = require('../utils/jwt');

const googleOAuthClient = new OAuth2Client();

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Formats a Mongoose User document into a safe public object.
 * Never exposes password hashes or internal fields to the client.
 */
const formatUserResponse = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  authProvider: user.authProvider,
  emailVerified: user.emailVerified,
  avatar: user.avatar,
  role: user.role,
  createdAt: user.createdAt,
});

/**
 * @desc    Register a new user with email and password
 * @route   POST /api/auth/register
 * @access  Public
 */
const register = async (req, res, next) => {
  try {
    // 1. Explicitly pick allowed fields only (prevents mass-assignment attacks
    //    such as a client sending role: "admin" or emailVerified: true).
    const { name, email, password } = req.body || {};

    // 2. Validate required fields and types
    if (typeof name !== 'string' || name.trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Name is required and must be at least 2 characters long',
      });
    }

    if (name.trim().length > 80) {
      return res.status(400).json({
        success: false,
        message: 'Name cannot exceed 80 characters',
      });
    }

    if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address',
      });
    }

    if (typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters long',
      });
    }

    if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      return res.status(400).json({
        success: false,
        message: 'Password must contain at least one letter and one number',
      });
    }

    // 3. Normalize email so "User@Example.com" and "user@example.com" match
    const normalizedEmail = email.trim().toLowerCase();

    // 4. Reject duplicate accounts early with 409 Conflict
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists',
      });
    }

    // 5. Create user — password is automatically hashed by the User pre-save hook
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      authProvider: 'local',
      emailVerified: false,
      role: 'user',
    });

    // 6. Return 201 Created with sanitized user profile (no password hash)
    return res.status(201).json({
      success: true,
      message: 'User registered successfully',
      data: {
        user: formatUserResponse(user),
      },
    });
  } catch (error) {
    // 7. Forward validation or duplicate-key race errors to centralized errorHandler
    return next(error);
  }
};

/**
 * @desc    Authenticate user with email & password and issue HttpOnly JWT cookies
 * @route   POST /api/auth/login
 * @access  Public
 */
const login = async (req, res, next) => {
  try {
    // 1. Extract only email and password from request body
    const { email, password } = req.body || {};

    if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // 2. Explicitly select '+password' because the schema hides it with select: false
    const user = await User.findOne({ email: normalizedEmail }).select('+password');

    // 3. Return a generic 401 message so attackers cannot enumerate registered emails
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    // 4. Reject password login on Google-only accounts that have no local password
    if (user.authProvider === 'google' && !user.password) {
      return res.status(401).json({
        success: false,
        message: 'This account uses Google Sign-In. Please continue with Google.',
      });
    }

    // 5. Verify plaintext password against stored bcrypt hash
    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    // 6. Generate access + refresh tokens, store hashed refresh token, set HttpOnly cookies
    await issueSessionTokens(res, user);

    return res.status(200).json({
      success: true,
      message: 'Logged in successfully',
      data: {
        user: formatUserResponse(user),
      },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * @desc    Rotate refresh token and issue a fresh access + refresh token pair
 * @route   POST /api/auth/refresh
 * @access  Public (requires valid refreshToken HttpOnly cookie)
 */
const refresh = async (req, res, next) => {
  try {
    const rawRefreshToken = req.cookies?.[REFRESH_TOKEN_COOKIE];

    if (!rawRefreshToken) {
      return res.status(401).json({
        success: false,
        message: 'Refresh token missing. Please log in again.',
      });
    }

    // 1. Verify cryptographic signature and expiration of the refresh JWT
    let decoded;
    try {
      decoded = verifyRefreshToken(rawRefreshToken);
    } catch (jwtError) {
      clearAuthCookies(res);
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired refresh token. Please log in again.',
      });
    }

    if (decoded.type !== 'refresh' || !decoded.sub) {
      clearAuthCookies(res);
      return res.status(401).json({
        success: false,
        message: 'Invalid refresh token payload',
      });
    }

    // 2. Hash the token and check its server-side status in MongoDB
    const oldTokenHash = hashToken(rawRefreshToken);
    const storedToken = await RefreshToken.findOne({ tokenHash: oldTokenHash });

    if (!storedToken) {
      clearAuthCookies(res);
      return res.status(401).json({
        success: false,
        message: 'Refresh token not recognized. Please log in again.',
      });
    }

    // 3. Reuse detection: if an already-revoked token is replayed, revoke ALL
    //    active sessions for that user as a precaution against token theft.
    if (storedToken.revokedAt) {
      await RefreshToken.updateMany(
        { userId: storedToken.userId, revokedAt: null },
        { revokedAt: new Date() }
      );
      clearAuthCookies(res);
      return res.status(401).json({
        success: false,
        message: 'Refresh token reuse detected. Please log in again.',
      });
    }

    if (storedToken.expiresAt && storedToken.expiresAt.getTime() <= Date.now()) {
      storedToken.revokedAt = new Date();
      await storedToken.save();
      clearAuthCookies(res);
      return res.status(401).json({
        success: false,
        message: 'Refresh token has expired. Please log in again.',
      });
    }

    // 4. Confirm the user still exists
    const user = await User.findById(decoded.sub);
    if (!user) {
      storedToken.revokedAt = new Date();
      await storedToken.save();
      clearAuthCookies(res);
      return res.status(401).json({
        success: false,
        message: 'User account no longer exists',
      });
    }

    // 5. Rotate: issue a brand-new token pair and revoke the old refresh token
    const { tokenHash: newTokenHash } = await issueSessionTokens(res, user);
    storedToken.revokedAt = new Date();
    storedToken.replacedByTokenHash = newTokenHash;
    await storedToken.save();

    return res.status(200).json({
      success: true,
      message: 'Session refreshed successfully',
      data: {
        user: formatUserResponse(user),
      },
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * @desc    Log out user by revoking their refresh token and clearing auth cookies
 * @route   POST /api/auth/logout
 * @access  Public
 */
const logout = async (req, res, next) => {
  try {
    const rawRefreshToken = req.cookies?.[REFRESH_TOKEN_COOKIE];

    if (rawRefreshToken) {
      const tokenHash = hashToken(rawRefreshToken);
      await RefreshToken.updateOne(
        { tokenHash, revokedAt: null },
        { revokedAt: new Date() }
      );
    }

    clearAuthCookies(res);

    return res.status(200).json({
      success: true,
      message: 'Logged out successfully',
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * @desc    Get the currently authenticated user's profile
 * @route   GET /api/auth/me
 * @access  Private (requires valid accessToken HttpOnly cookie)
 */
const getMe = (req, res) => {
  return res.status(200).json({
    success: true,
    data: {
      user: formatUserResponse(req.user),
    },
  });
};

/**
 * @desc    Authenticate user via Google OAuth 2.0 ID token
 * @route   POST /api/auth/google
 * @access  Public
 */
const googleAuth = async (req, res, next) => {
  try {
    const { credential } = req.body || {};

    if (typeof credential !== 'string' || !credential.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Google ID token (credential) is required',
      });
    }

    const googleClientId = process.env.GOOGLE_CLIENT_ID;
    if (!googleClientId) {
      return res.status(503).json({
        success: false,
        message: 'Google Sign-In is not configured on this server (missing GOOGLE_CLIENT_ID)',
      });
    }

    // 1. Verify the Google ID token cryptographically on the backend.
    //    Never trust email, name, or googleId sent directly from the frontend!
    let payload;
    try {
      const ticket = await googleOAuthClient.verifyIdToken({
        idToken: credential.trim(),
        audience: googleClientId,
      });
      payload = ticket.getPayload();
    } catch {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired Google authentication token',
      });
    }

    const { sub: googleId, email, email_verified: emailVerified, name, picture } = payload || {};

    // 2. Ensure Google verified the user's email address
    if (!googleId || !email || emailVerified !== true) {
      return res.status(401).json({
        success: false,
        message: 'Google account email must be verified to sign in',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // 3. Look up by stable Google subject ID first (never solely by email)
    let user = await User.findOne({ googleId });
    let isNewUser = false;

    if (user) {
      // Keep profile avatar fresh if Google updated it
      if (picture && user.avatar !== picture) {
        user.avatar = picture;
        await user.save();
      }
    } else {
      // 4. Safe account-linking check: if a local email/password account already
      //    uses this email, do NOT auto-link automatically without explicit user consent.
      const existingEmailUser = await User.findOne({ email: normalizedEmail });
      if (existingEmailUser) {
        return res.status(409).json({
          success: false,
          message:
            'An account with this email already exists using email and password. Please sign in with your password instead.',
        });
      }

      // 5. Create a brand-new Google-authenticated user in MongoDB
      user = await User.create({
        name: (name && name.trim()) || normalizedEmail.split('@')[0],
        email: normalizedEmail,
        authProvider: 'google',
        googleId,
        emailVerified: true,
        avatar: picture || '',
        role: 'user',
      });
      isNewUser = true;
    }

    // 6. Establish the EXACT SAME HttpOnly JWT cookie session used by local login
    await issueSessionTokens(res, user);

    return res.status(isNewUser ? 201 : 200).json({
      success: true,
      message: isNewUser
        ? 'Account created with Google successfully'
        : 'Signed in with Google successfully',
      data: {
        user: formatUserResponse(user),
      },
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  register,
  login,
  refresh,
  logout,
  getMe,
  googleAuth,
  formatUserResponse,
};
