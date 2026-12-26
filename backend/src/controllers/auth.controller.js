const User = require('../models/User');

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

module.exports = {
  register,
  formatUserResponse,
};
