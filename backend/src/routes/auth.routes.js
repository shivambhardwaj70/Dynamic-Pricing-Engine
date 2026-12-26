const express = require('express');
const { register } = require('../controllers/auth.controller');

// Isolated Express router for authentication routes mounted at /api/auth
const router = express.Router();

// POST /api/auth/register -> Register a new local user account
router.post('/register', register);

module.exports = router;
