const express = require('express');
const {
  calculateRecommendedPrice,
  getPricingHistory,
} = require('../controllers/pricing.controller');

const { protect } = require('../middleware/auth.middleware');

// Create isolated Express router instance for pricing operations
const router = express.Router();

// NOTE: Attach `protect` per-route (instead of router.use) because app.js also
// mounts this router at '/api'. Using router.use(protect) here would intercept
// unknown '/api/*' paths and return 401 instead of 404!

// POST /api/pricing/calculate-price -> Calculates dynamic price and logs recommendation to history
router.post('/calculate-price', protect, calculateRecommendedPrice);

// GET /api/pricing/history -> Lists chronological price history (optional ?productId=...)
router.get('/history', protect, getPricingHistory);

// GET /api/pricing/history/:productId -> Filter history directly by product ID path parameter
router.get('/history/:productId', protect, getPricingHistory);

// GET /api/pricing/pricing-history & GET /api/pricing-history -> Alias matching PDF specification
router.get('/pricing-history', protect, getPricingHistory);

module.exports = router;
