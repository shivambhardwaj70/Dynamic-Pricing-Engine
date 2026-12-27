const express = require('express');
const {
  register,
  login,
  refresh,
  logout,
  getMe,
  googleAuth,
} = require('../controllers/auth.controller');
const { protect } = require('../middleware/auth.middleware');
const { authLimiter, refreshLimiter } = require('../middleware/rateLimit.middleware');

// Isolated Express router for authentication routes mounted at /api/auth
const router = express.Router();

// POST /api/auth/register -> Register a new local user account (rate-limited)
router.post('/register', authLimiter, register);

// POST /api/auth/login -> Verify credentials and issue HttpOnly JWT cookies (rate-limited)
router.post('/login', authLimiter, login);

// POST /api/auth/google -> Verify Google ID token and issue HttpOnly JWT cookies (rate-limited)
router.post('/google', authLimiter, googleAuth);

// POST /api/auth/refresh -> Rotate refresh token and issue a fresh access token (rate-limited)
router.post('/refresh', refreshLimiter, refresh);

// POST /api/auth/logout -> Revoke refresh token in DB and clear auth cookies
router.post('/logout', logout);

// GET /api/auth/me -> Return the currently authenticated user (protected)
router.get('/me', protect, getMe);

module.exports = router;
