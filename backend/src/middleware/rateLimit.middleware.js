const { rateLimit } = require('express-rate-limit');

const isTestEnv = () => process.env.NODE_ENV === 'test';

/**
 * Rate limiter for authentication endpoints (login, register, Google OAuth).
 * Mitigates brute-force password guessing and credential stuffing attacks.
 */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20, // Limit each IP to 20 auth attempts per 15-minute window
  standardHeaders: true,
  legacyHeaders: false,
  skip: isTestEnv, // Keep automated Jest suites deterministic
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again in 15 minutes.',
  },
});

/**
 * Rate limiter for session refresh endpoint.
 * More generous than login since active users refresh every 15 minutes.
 */
const refreshLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  skip: isTestEnv,
  message: {
    success: false,
    message: 'Too many token refresh requests. Please try again shortly.',
  },
});

module.exports = {
  authLimiter,
  refreshLimiter,
};
