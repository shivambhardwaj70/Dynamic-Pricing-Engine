const User = require('../models/User');
const { ACCESS_TOKEN_COOKIE, verifyAccessToken } = require('../utils/jwt');

/**
 * Authentication middleware: protects routes by requiring a valid accessToken cookie.
 *
 * Execution flow:
 * 1. Extract JWT from HttpOnly cookie `req.cookies.accessToken`.
 * 2. Verify cryptographic signature & expiration with jwt.verify().
 * 3. Confirm token type is 'access' (rejects refresh tokens used as access tokens).
 * 4. Confirm the user still exists in MongoDB.
 * 5. Attach `req.user` (without password) and `req.userId`, then call `next()`.
 */
const protect = async (req, res, next) => {
  try {
    const token = req.cookies?.[ACCESS_TOKEN_COOKIE];

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please log in.',
      });
    }

    let decoded;
    try {
      decoded = verifyAccessToken(token);
    } catch (jwtError) {
      const message =
        jwtError.name === 'TokenExpiredError'
          ? 'Access token has expired'
          : 'Invalid authentication token';
      return res.status(401).json({
        success: false,
        message,
      });
    }

    if (decoded.type !== 'access' || !decoded.sub) {
      return res.status(401).json({
        success: false,
        message: 'Invalid authentication token payload',
      });
    }

    const user = await User.findById(decoded.sub);
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User account no longer exists. Please log in again.',
      });
    }

    req.user = user;
    req.userId = user._id.toString();

    return next();
  } catch (error) {
    return next(error);
  }
};

/**
 * Optional role-based authorization middleware factory.
 * Must be placed AFTER `protect` so `req.user` is already populated.
 */
const restrictTo = (...allowedRoles) => (req, res, next) => {
  if (!req.user || !allowedRoles.includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      message: 'You do not have permission to perform this action.',
    });
  }
  return next();
};

module.exports = {
  protect,
  restrictTo,
};
