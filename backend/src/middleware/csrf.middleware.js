const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Extracts the origin (scheme + host + port) from a URL string, or returns null.
 */
const extractOrigin = (urlValue) => {
  try {
    return new URL(urlValue).origin;
  } catch {
    return null;
  }
};

/**
 * CSRF Protection Middleware (Origin / Referer Verification).
 *
 * Why this matters for cookie-based auth:
 *   In production, cookies use `SameSite=None; Secure` so Vercel (`dynapricer.vercel.app`)
 *   can talk to Render (`*.onrender.com`). Because browsers send ambient cookies on
 *   cross-site POST/PUT/DELETE requests, verifying `Origin` (or `Referer`) against our
 *   explicit allowlist blocks forged requests triggered from malicious third-party sites.
 */
const createCsrfOriginGuard = (allowedOrigins) => (req, res, next) => {
  if (!STATE_CHANGING_METHODS.has(req.method)) {
    return next();
  }

  const originHeader = req.get('Origin');
  if (originHeader) {
    if (!allowedOrigins.includes(originHeader)) {
      return res.status(403).json({
        success: false,
        message: 'CSRF check failed: request origin is not allowed',
      });
    }
    return next();
  }

  const refererHeader = req.get('Referer');
  if (refererHeader) {
    const refererOrigin = extractOrigin(refererHeader);
    if (!refererOrigin || !allowedOrigins.includes(refererOrigin)) {
      return res.status(403).json({
        success: false,
        message: 'CSRF check failed: request referer is not allowed',
      });
    }
    return next();
  }

  // Non-browser API clients (curl, Postman, Supertest) typically omit both headers
  // and do not automatically send browser session cookies.
  return next();
};

module.exports = {
  createCsrfOriginGuard,
};
