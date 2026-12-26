const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const RefreshToken = require('../models/RefreshToken');

const ACCESS_TOKEN_COOKIE = 'accessToken';
const REFRESH_TOKEN_COOKIE = 'refreshToken';

const ACCESS_TOKEN_EXPIRES_IN = process.env.JWT_ACCESS_EXPIRES_IN || '15m';
const REFRESH_TOKEN_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d';

const ACCESS_TOKEN_MAX_AGE_MS = 15 * 60 * 1000; // 15 minutes
const REFRESH_TOKEN_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

/**
 * Returns a required JWT secret from environment variables.
 * Never falls back to a hardcoded secret in code.
 */
const getSecret = (envVarName) => {
  const secret = process.env[envVarName];
  if (!secret) {
    const err = new Error(`${envVarName} is not defined in environment variables`);
    err.statusCode = 500;
    throw err;
  }
  return secret;
};

/**
 * Produces a deterministic SHA-256 hex hash of a token string.
 * Stored in MongoDB instead of the raw refresh token.
 */
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

/**
 * Signs a short-lived JWT access token containing minimal user claims.
 */
const generateAccessToken = (user) =>
  jwt.sign(
    {
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
      type: 'access',
    },
    getSecret('JWT_ACCESS_SECRET'),
    { expiresIn: ACCESS_TOKEN_EXPIRES_IN }
  );

/**
 * Signs a longer-lived JWT refresh token with a unique jti claim.
 * The jti ensures two tokens issued within the same second never collide.
 */
const generateRefreshToken = (user) =>
  jwt.sign(
    {
      sub: user._id.toString(),
      jti: crypto.randomUUID(),
      type: 'refresh',
    },
    getSecret('JWT_REFRESH_SECRET'),
    { expiresIn: REFRESH_TOKEN_EXPIRES_IN }
  );

/**
 * Verifies an access token signature and expiration.
 */
const verifyAccessToken = (token) => jwt.verify(token, getSecret('JWT_ACCESS_SECRET'));

/**
 * Verifies a refresh token signature and expiration.
 */
const verifyRefreshToken = (token) => jwt.verify(token, getSecret('JWT_REFRESH_SECRET'));

/**
 * Builds cookie security options for local dev vs production cross-origin hosting
 * (e.g., Vercel frontend <-> Render backend).
 */
const getCookieOptions = (maxAge, isRefresh = false) => {
  const isProduction = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true, // Blocks JavaScript (document.cookie) access -> mitigates XSS token theft
    secure: isProduction, // HTTPS only in production (false on http://localhost)
    sameSite: isProduction ? 'none' : 'lax', // 'none' required for cross-site Vercel <-> Render cookies
    path: isRefresh ? '/api/auth' : '/', // Scope refresh token strictly to auth endpoints
    ...(maxAge !== undefined && { maxAge }),
  };
};

/**
 * Attaches both access and refresh tokens as HttpOnly cookies on the response.
 */
const setAuthCookies = (res, accessToken, refreshToken) => {
  res.cookie(ACCESS_TOKEN_COOKIE, accessToken, getCookieOptions(ACCESS_TOKEN_MAX_AGE_MS, false));
  res.cookie(REFRESH_TOKEN_COOKIE, refreshToken, getCookieOptions(REFRESH_TOKEN_MAX_AGE_MS, true));
};

/**
 * Clears both auth cookies using matching path/security flags.
 */
const clearAuthCookies = (res) => {
  res.clearCookie(ACCESS_TOKEN_COOKIE, getCookieOptions(undefined, false));
  res.clearCookie(REFRESH_TOKEN_COOKIE, getCookieOptions(undefined, true));
};

/**
 * Generates a fresh access + refresh token pair, stores the hashed refresh token
 * in MongoDB, and sets both HttpOnly cookies on the response.
 * Reused by both email/password login and Google OAuth.
 */
const issueSessionTokens = async (res, user) => {
  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);
  const tokenHash = hashToken(refreshToken);

  await RefreshToken.create({
    userId: user._id,
    tokenHash,
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_MAX_AGE_MS),
  });

  setAuthCookies(res, accessToken, refreshToken);

  return { accessToken, refreshToken, tokenHash };
};

module.exports = {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  ACCESS_TOKEN_MAX_AGE_MS,
  REFRESH_TOKEN_MAX_AGE_MS,
  hashToken,
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  getCookieOptions,
  setAuthCookies,
  clearAuthCookies,
  issueSessionTokens,
};
