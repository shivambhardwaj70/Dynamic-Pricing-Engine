const Product = require('../models/Product');
const Inventory = require('../models/Inventory');
const CompetitorPrice = require('../models/CompetitorPrice');
const PriceHistory = require('../models/PriceHistory');
const pricingEngineService = require('../services/pricingEngine.service');
const aiExplanationService = require('../services/aiExplanation.service');

/**
 * @desc    Calculate recommended dynamic price for a user-owned product and log history
 * @route   POST /api/pricing/calculate-price
 * @access  Private
 */
const calculateRecommendedPrice = async (req, res, next) => {
  try {
    const { productId, demand, manualCompetitorPrice, manualStockQuantity } = req.body;

    if (!productId) {
      return res.status(400).json({
        success: false,
        message: 'Product ID is required to calculate dynamic pricing',
      });
    }

    // Enforce ownership before calculating or logging pricing history
    const product = await Product.findOne({ _id: productId, userId: req.user._id });
    if (!product) {
      return res.status(404).json({
        success: false,
        message: `Product not found with ID: ${productId}`,
      });
    }

    const inventory = await Inventory.findOne({ productId, userId: req.user._id });
    const availableQuantity =
      manualStockQuantity !== undefined
        ? Number(manualStockQuantity)
        : inventory
        ? inventory.availableQuantity
        : 50;

    const competitorRecords = await CompetitorPrice.find({ productId, userId: req.user._id });
    let competitorPrice = null;

    if (manualCompetitorPrice !== undefined) {
      competitorPrice = Number(manualCompetitorPrice);
    } else if (competitorRecords.length > 0) {
      competitorPrice = Math.min(...competitorRecords.map((c) => c.competitorPrice));
    }

    const pricingResult = pricingEngineService.calculatePrice({
      currentPrice: product.currentPrice,
      demand: demand || 'NORMAL',
      availableQuantity,
      competitorPrice,
    });

    const reason =
      pricingResult.appliedRules.length > 0
        ? pricingResult.appliedRules
            .map(
              (r) =>
                `${r.name} (${r.adjustmentPercentage > 0 ? '+' : ''}${r.adjustmentPercentage}%)`
            )
            .join(' | ')
        : 'Market conditions stable; base price maintained';

    const aiExplanation = await aiExplanationService.generateExplanation({
      productName: product.productName,
      originalPrice: product.currentPrice,
      recommendedPrice: pricingResult.recommendedPrice,
      appliedRules: pricingResult.appliedRules,
      factorsEvaluated: pricingResult.factorsEvaluated,
    });

    // Persist recommendation scoped to the authenticated user
    const historyEntry = await PriceHistory.create({
      userId: req.user._id,
      productId: product._id,
      oldPrice: product.currentPrice,
      recommendedPrice: pricingResult.recommendedPrice,
      reason,
      aiExplanation,
      appliedRules: pricingResult.appliedRules.map((r) => ({
        rule: r.rule,
        name: r.name,
        adjustmentPercentage: r.adjustmentPercentage,
      })),
    });

    res.status(200).json({
      success: true,
      message: 'Dynamic price calculated and explained successfully',
      data: {
        product: {
          id: product._id,
          productName: product.productName,
          category: product.category,
        },
        historyId: historyEntry._id,
        reasonSummary: reason,
        aiExplanation,
        ...pricingResult,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get pricing history records owned by the authenticated user
 * @route   GET /api/pricing/history
 * @route   GET /api/pricing/history/:productId
 * @route   GET /api/pricing-history
 * @access  Private
 */
const getPricingHistory = async (req, res, next) => {
  try {
    const productId = req.params.productId || req.query.productId;
    const filter = productId
      ? { userId: req.user._id, productId }
      : { userId: req.user._id };

    const historyList = await PriceHistory.find(filter)
      .populate('productId', 'productName category currentPrice')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: historyList.length,
      data: historyList,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  calculateRecommendedPrice,
  getPricingHistory,
};
