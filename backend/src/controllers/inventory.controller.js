const Inventory = require('../models/Inventory');
const Product = require('../models/Product');

/**
 * Helper function to determine stock status based on inventory thresholds.
 */
const calculateStockStatus = (quantity) => {
  if (quantity <= 10) return 'LOW_STOCK';
  if (quantity >= 100) return 'HIGH_STOCK';
  return 'NORMAL_STOCK';
};

/**
 * @desc    Add initial inventory for a product owned by the authenticated user
 * @route   POST /api/inventory
 * @access  Private
 */
const addInventory = async (req, res, next) => {
  try {
    const { productId, availableQuantity } = req.body;

    // Verify product exists AND belongs to the authenticated user
    const product = await Product.findOne({ _id: productId, userId: req.user._id });
    if (!product) {
      return res.status(404).json({
        success: false,
        message: `Cannot create inventory: Product not found with ID ${productId}`,
      });
    }

    const existingInventory = await Inventory.findOne({
      productId,
      userId: req.user._id,
    });
    if (existingInventory) {
      return res.status(400).json({
        success: false,
        message:
          'Inventory record already exists for this product. Use PUT /api/inventory/:id to update stock.',
      });
    }

    const inventory = await Inventory.create({
      userId: req.user._id,
      productId,
      availableQuantity: availableQuantity !== undefined ? availableQuantity : 0,
    });

    await inventory.populate('productId', 'productName category currentPrice');

    res.status(201).json({
      success: true,
      message: 'Inventory record created successfully',
      data: {
        ...inventory.toObject(),
        stockStatus: calculateStockStatus(inventory.availableQuantity),
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get all inventory records belonging to the authenticated user
 * @route   GET /api/inventory
 * @access  Private
 */
const getAllInventory = async (req, res, next) => {
  try {
    const inventoryList = await Inventory.find({ userId: req.user._id })
      .populate('productId', 'productName category currentPrice')
      .sort({ updatedAt: -1 });

    const validInventoryList = inventoryList.filter((item) => item.productId !== null);

    const formattedInventory = validInventoryList.map((item) => ({
      ...item.toObject(),
      stockStatus: calculateStockStatus(item.availableQuantity),
    }));

    const { status } = req.query;
    let filteredList = formattedInventory;

    if (status) {
      const upperStatus = status.toUpperCase();
      if (upperStatus === 'LOW') {
        filteredList = formattedInventory.filter((item) => item.stockStatus === 'LOW_STOCK');
      } else if (upperStatus === 'HIGH') {
        filteredList = formattedInventory.filter((item) => item.stockStatus === 'HIGH_STOCK');
      }
    }

    res.status(200).json({
      success: true,
      count: filteredList.length,
      data: filteredList,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Update stock quantity for a product owned by the authenticated user
 * @route   PUT /api/inventory/:id
 * @access  Private
 */
const updateStock = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { availableQuantity } = req.body;

    if (availableQuantity === undefined || availableQuantity < 0) {
      return res.status(400).json({
        success: false,
        message: 'Available quantity is required and cannot be negative',
      });
    }

    // Both lookup paths MUST enforce userId ownership to prevent dual-ID IDOR attacks
    let inventory = await Inventory.findOne({ _id: id, userId: req.user._id });
    if (!inventory) {
      inventory = await Inventory.findOne({ productId: id, userId: req.user._id });
    }

    if (!inventory) {
      return res.status(404).json({
        success: false,
        message: `Inventory record not found for ID: ${id}`,
      });
    }

    inventory.availableQuantity = availableQuantity;
    await inventory.save();

    await inventory.populate('productId', 'productName category currentPrice');

    res.status(200).json({
      success: true,
      message: 'Stock updated successfully',
      data: {
        ...inventory.toObject(),
        stockStatus: calculateStockStatus(inventory.availableQuantity),
      },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  addInventory,
  getAllInventory,
  updateStock,
};
