const express = require('express');
const { register, login, refresh, logout } = require('../controllers/auth.controller');

// Isolated Express router for authentication routes mounted at /api/auth
const router = express.Router();

// POST /api/auth/register -> Register a new local user account
router.post('/register', register);

// POST /api/auth/login -> Verify credentials and issue HttpOnly JWT cookies
router.post('/login', login);

// POST /api/auth/refresh -> Rotate refresh token and issue a fresh access token
router.post('/refresh', refresh);

// POST /api/auth/logout -> Revoke refresh token in DB and clear auth cookies
router.post('/logout', logout);

module.exports = router;
