const CompetitorPrice = require('../models/CompetitorPrice');
const Product = require('../models/Product');

/**
 * @desc    Add or update a competitor price for a user-owned product
 * @route   POST /api/competitor-prices
 * @access  Private
 */
const addCompetitorPrice = async (req, res, next) => {
  try {
    const { productId, competitorName, competitorPrice } = req.body;

    // Verify product exists AND belongs to the authenticated user
    const product = await Product.findOne({ _id: productId, userId: req.user._id });
    if (!product) {
      return res.status(404).json({
        success: false,
        message: `Product not found with ID: ${productId}`,
      });
    }

    let competitorRecord = await CompetitorPrice.findOne({
      productId,
      competitorName,
      userId: req.user._id,
    });

    if (competitorRecord) {
      competitorRecord.competitorPrice = competitorPrice;
      await competitorRecord.save();
    } else {
      competitorRecord = await CompetitorPrice.create({
        userId: req.user._id,
        productId,
        competitorName,
        competitorPrice,
      });
    }

    await competitorRecord.populate('productId', 'productName category currentPrice');

    res.status(201).json({
      success: true,
      message: 'Competitor price recorded successfully',
      data: competitorRecord,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get all competitor prices belonging to the authenticated user
 * @route   GET /api/competitor-prices
 * @access  Private
 */
const getCompetitorPrices = async (req, res, next) => {
  try {
    const { productId } = req.query;
    const filter = productId
      ? { userId: req.user._id, productId }
      : { userId: req.user._id };

    const competitorPrices = await CompetitorPrice.find(filter)
      .populate('productId', 'productName category currentPrice')
      .sort({ updatedAt: -1 });

    res.status(200).json({
      success: true,
      count: competitorPrices.length,
      data: competitorPrices,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update a competitor price owned by the authenticated user
 * @route   PUT /api/competitor-prices/:id
 * @access  Private
 */
const updateCompetitorPrice = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { competitorPrice, competitorName } = req.body;

    const updatedRecord = await CompetitorPrice.findOneAndUpdate(
      { _id: id, userId: req.user._id },
      { competitorPrice, competitorName },
      { new: true, runValidators: true }
    ).populate('productId', 'productName category currentPrice');

    if (!updatedRecord) {
      return res.status(404).json({
        success: false,
        message: `Competitor price record not found for ID: ${id}`,
      });
    }

    res.status(200).json({
      success: true,
      message: 'Competitor price updated successfully',
      data: updatedRecord,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Compare a user-owned product's price against its competitor prices
 * @route   GET /api/competitor-prices/compare/:productId
 * @access  Private
 */
const compareProductPrices = async (req, res, next) => {
  try {
    const { productId } = req.params;

    const product = await Product.findOne({ _id: productId, userId: req.user._id });
    if (!product) {
      return res.status(404).json({
        success: false,
        message: `Product not found with ID: ${productId}`,
      });
    }

    const competitors = await CompetitorPrice.find({
      productId,
      userId: req.user._id,
    });

    if (competitors.length === 0) {
      return res.status(200).json({
        success: true,
        data: {
          product: {
            id: product._id,
            productName: product.productName,
            ourPrice: product.currentPrice,
          },
          competitorCount: 0,
          competitors: [],
          comparisonStatus: 'NO_COMPETITOR_DATA',
        },
      });
    }

    const prices = competitors.map((c) => c.competitorPrice);
    const lowestCompetitorPrice = Math.min(...prices);
    const highestCompetitorPrice = Math.max(...prices);
    const averageCompetitorPrice = Number(
      (prices.reduce((sum, price) => sum + price, 0) / prices.length).toFixed(2)
    );
    const priceDifference = Number((product.currentPrice - lowestCompetitorPrice).toFixed(2));

    let comparisonStatus = 'PRICES_MATCH';
    if (lowestCompetitorPrice < product.currentPrice) {
      comparisonStatus = 'COMPETITOR_IS_CHEAPER';
    } else if (lowestCompetitorPrice > product.currentPrice) {
      comparisonStatus = 'COMPETITOR_IS_MORE_EXPENSIVE';
    }

    res.status(200).json({
      success: true,
      data: {
        product: {
          id: product._id,
          productName: product.productName,
          ourPrice: product.currentPrice,
        },
        competitorCount: competitors.length,
        lowestCompetitorPrice,
        highestCompetitorPrice,
        averageCompetitorPrice,
        priceDifference,
        comparisonStatus,
        competitors: competitors.map((c) => ({
          competitorName: c.competitorName,
          competitorPrice: c.competitorPrice,
          updatedAt: c.updatedAt,
        })),
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  addCompetitorPrice,
  getCompetitorPrices,
  updateCompetitorPrice,
  compareProductPrices,
};
