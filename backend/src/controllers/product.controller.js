const mongoose = require('mongoose');
const Product = require('../models/Product');
const Inventory = require('../models/Inventory');
const CompetitorPrice = require('../models/CompetitorPrice');
const PriceHistory = require('../models/PriceHistory');

/**
 * @desc    Create a new product owned by the authenticated user
 * @route   POST /api/products
 * @access  Private
 */
const createProduct = async (req, res, next) => {
  try {
    // 1. Explicitly pick allowed fields only — NEVER trust userId from req.body!
    const { productName, category, currentPrice } = req.body;

    // 2. Store product owned by req.user._id (derived from verified JWT)
    const product = await Product.create({
      userId: req.user._id,
      productName,
      category,
      currentPrice,
    });

    res.status(201).json({
      success: true,
      message: 'Product created successfully',
      data: product,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get all products belonging to the authenticated user
 * @route   GET /api/products
 * @access  Private
 */
const getAllProducts = async (req, res, next) => {
  try {
    const products = await Product.find({ userId: req.user._id }).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: products.length,
      data: products,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get a single product by ID (must be owned by authenticated user)
 * @route   GET /api/products/:id
 * @access  Private
 */
const getProductById = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Filtering by BOTH _id AND userId prevents IDOR attacks.
    // Returns 404 whether the product doesn't exist or belongs to another user.
    const product = await Product.findOne({ _id: id, userId: req.user._id });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: `Product not found with ID: ${id}`,
      });
    }

    res.status(200).json({
      success: true,
      data: product,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update an existing product owned by the authenticated user
 * @route   PUT /api/products/:id
 * @access  Private
 */
const updateProduct = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { productName, category, currentPrice } = req.body;

    const updatedProduct = await Product.findOneAndUpdate(
      { _id: id, userId: req.user._id },
      { productName, category, currentPrice },
      { new: true, runValidators: true }
    );

    if (!updatedProduct) {
      return res.status(404).json({
        success: false,
        message: `Product not found with ID: ${id}`,
      });
    }

    res.status(200).json({
      success: true,
      message: 'Product updated successfully',
      data: updatedProduct,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete a user-owned product and cascade delete its inventory, competitors & history
 * @route   DELETE /api/products/:id
 * @access  Private
 */
const deleteProduct = async (req, res, next) => {
  let session = null;
  try {
    const { id } = req.params;
    const ownershipFilter = { _id: id, userId: req.user._id };
    const relatedFilter = { productId: id, userId: req.user._id };

    try {
      session = await mongoose.startSession();
      session.startTransaction();

      const product = await Product.findOne(ownershipFilter).session(session);
      if (!product) {
        await session.abortTransaction();
        await session.endSession();
        return res.status(404).json({
          success: false,
          message: `Product not found with ID: ${id}`,
        });
      }

      await Inventory.deleteMany(relatedFilter).session(session);
      await CompetitorPrice.deleteMany(relatedFilter).session(session);
      await PriceHistory.deleteMany(relatedFilter).session(session);

      const deletedProduct = await Product.findOneAndDelete(ownershipFilter).session(session);

      await session.commitTransaction();
      await session.endSession();

      return res.status(200).json({
        success: true,
        message: 'Product and associated records deleted successfully',
        data: deletedProduct,
      });
    } catch (txError) {
      if (session) {
        try {
          await session.abortTransaction();
          await session.endSession();
        } catch (_) {}
      }

      // Fallback for environments that do not support transactions (e.g. standalone Mongo)
      const product = await Product.findOne(ownershipFilter);
      if (!product) {
        return res.status(404).json({
          success: false,
          message: `Product not found with ID: ${id}`,
        });
      }

      await Inventory.deleteMany(relatedFilter);
      await CompetitorPrice.deleteMany(relatedFilter);
      await PriceHistory.deleteMany(relatedFilter);

      const deletedProduct = await Product.findOneAndDelete(ownershipFilter);

      return res.status(200).json({
        success: true,
        message: 'Product and associated records deleted successfully',
        data: deletedProduct,
      });
    }
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createProduct,
  getAllProducts,
  getProductById,
  updateProduct,
  deleteProduct,
};
