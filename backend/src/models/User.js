const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

/**
 * Salt rounds (work factor) for bcrypt.
 * 12 means 2^12 = 4,096 key expansion iterations (~200-300ms per hash),
 * which is strong against brute-force attacks while staying responsive for logins.
 */
const BCRYPT_SALT_ROUNDS = 12;

/**
 * User Schema
 * Shared by both Email/Password (local) and Google OAuth authentication.
 */
const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters long'],
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address'],
    },
    password: {
      type: String,
      // Password is only required for local email/password accounts.
      // Google-only accounts authenticate via Google's verified ID token.
      required: [
        function passwordRequired() {
          return this.authProvider === 'local';
        },
        'Password is required',
      ],
      minlength: [8, 'Password must be at least 8 characters long'],
      // Never return the password hash in queries unless explicitly requested via .select('+password')
      select: false,
    },
    authProvider: {
      type: String,
      enum: ['local', 'google'],
      default: 'local',
    },
    googleId: {
      type: String,
      default: null,
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    avatar: {
      type: String,
      default: '',
    },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
    },
  },
  {
    timestamps: true,
    // Strip sensitive/internal fields whenever a document is serialized to JSON
    toJSON: {
      transform(_doc, ret) {
        delete ret.password;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Partial unique index: guarantees no two Google users share the same googleId,
// while allowing multiple local users whose googleId is null.
userSchema.index(
  { googleId: 1 },
  { unique: true, partialFilterExpression: { googleId: { $type: 'string' } } }
);

/**
 * Mongoose Pre-Save Hook (Mongoose 9 async middleware — no `next` callback needed).
 * Automatically hashes the password before saving ONLY when it is new or modified.
 */
userSchema.pre('save', async function hashPasswordIfModified() {
  if (!this.isModified('password') || !this.password) {
    return;
  }

  const salt = await bcrypt.genSalt(BCRYPT_SALT_ROUNDS);
  this.password = await bcrypt.hash(this.password, salt);
});

/**
 * Compares a plaintext password candidate against the stored bcrypt hash.
 * @param {string} candidatePassword - Plaintext password supplied by the user during login
 * @returns {Promise<boolean>} - true if password matches, false otherwise
 */
userSchema.methods.comparePassword = async function comparePassword(candidatePassword) {
  if (!this.password || !candidatePassword) {
    return false;
  }
  return bcrypt.compare(candidatePassword, this.password);
};

const User = mongoose.model('User', userSchema);

module.exports = User;
