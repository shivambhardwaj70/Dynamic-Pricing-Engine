const request = require('supertest');
const mongoose = require('mongoose');

process.env.JWT_ACCESS_SECRET = 'test-access-secret-for-jest-only-123456';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-for-jest-only-654321';

const app = require('../src/app');
const User = require('../src/models/User');
const Product = require('../src/models/Product');
const Inventory = require('../src/models/Inventory');
const CompetitorPrice = require('../src/models/CompetitorPrice');
const PriceHistory = require('../src/models/PriceHistory');
const { generateAccessToken } = require('../src/utils/jwt');

describe('Phase 7: Multi-User Data Isolation & IDOR Prevention', () => {
  const userA = {
    _id: new mongoose.Types.ObjectId(),
    name: 'Alice Seller',
    email: 'alice@example.com',
    authProvider: 'local',
    emailVerified: false,
    avatar: '',
    role: 'user',
  };
  const userB = {
    _id: new mongoose.Types.ObjectId(),
    name: 'Bob Seller',
    email: 'bob@example.com',
    authProvider: 'local',
    emailVerified: false,
    avatar: '',
    role: 'user',
  };
  const bobProductId = new mongoose.Types.ObjectId().toString();
  const aliceToken = generateAccessToken(userA);

  beforeEach(() => {
    jest.spyOn(User, 'findById').mockResolvedValue(userA);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('ignores spoofed userId in req.body and assigns req.user._id on product creation', async () => {
    const createSpy = jest.spyOn(Product, 'create').mockImplementation(async (doc) => ({
      _id: new mongoose.Types.ObjectId(),
      ...doc,
    }));

    const res = await request(app)
      .post('/api/products')
      .set('Cookie', [`accessToken=${aliceToken}`])
      .send({
        userId: userB._id.toString(), // Spoofed owner!
        productName: 'Alice Headset',
        category: 'Audio',
        currentPrice: 1999,
      });

    expect(res.status).toBe(201);
    expect(createSpy).toHaveBeenCalledWith({
      userId: userA._id,
      productName: 'Alice Headset',
      category: 'Audio',
      currentPrice: 1999,
    });
  });

  it('filters GET /api/products strictly by authenticated userId', async () => {
    const findSpy = jest.spyOn(Product, 'find').mockReturnValue({
      sort: jest.fn().mockResolvedValue([]),
    });

    const res = await request(app)
      .get('/api/products')
      .set('Cookie', [`accessToken=${aliceToken}`]);

    expect(res.status).toBe(200);
    expect(findSpy).toHaveBeenCalledWith({ userId: userA._id });
  });

  it('blocks User A from reading User B product by ID (404 IDOR defense)', async () => {
    const findOneSpy = jest.spyOn(Product, 'findOne').mockResolvedValue(null);

    const res = await request(app)
      .get(`/api/products/${bobProductId}`)
      .set('Cookie', [`accessToken=${aliceToken}`]);

    expect(res.status).toBe(404);
    expect(findOneSpy).toHaveBeenCalledWith({ _id: bobProductId, userId: userA._id });
  });

  it('blocks User A from updating User B product by ID (404 IDOR defense)', async () => {
    const updateSpy = jest.spyOn(Product, 'findOneAndUpdate').mockResolvedValue(null);

    const res = await request(app)
      .put(`/api/products/${bobProductId}`)
      .set('Cookie', [`accessToken=${aliceToken}`])
      .send({ productName: 'Hacked', category: 'Audio', currentPrice: 1 });

    expect(res.status).toBe(404);
    expect(updateSpy).toHaveBeenCalledWith(
      { _id: bobProductId, userId: userA._id },
      { productName: 'Hacked', category: 'Audio', currentPrice: 1 },
      { new: true, runValidators: true }
    );
  });

  it('blocks User A from deleting User B product by ID (404 IDOR defense)', async () => {
    jest.spyOn(mongoose, 'startSession').mockRejectedValue(new Error('No transactions in unit test'));
    const findOneSpy = jest.spyOn(Product, 'findOne').mockResolvedValue(null);

    const res = await request(app)
      .delete(`/api/products/${bobProductId}`)
      .set('Cookie', [`accessToken=${aliceToken}`]);

    expect(res.status).toBe(404);
    expect(findOneSpy).toHaveBeenCalledWith({ _id: bobProductId, userId: userA._id });
  });

  it('scopes BOTH _id and productId lookups in PUT /api/inventory/:id by userId', async () => {
    const findOneSpy = jest.spyOn(Inventory, 'findOne').mockResolvedValue(null);

    const res = await request(app)
      .put(`/api/inventory/${bobProductId}`)
      .set('Cookie', [`accessToken=${aliceToken}`])
      .send({ availableQuantity: 999 });

    expect(res.status).toBe(404);
    expect(findOneSpy).toHaveBeenNthCalledWith(1, { _id: bobProductId, userId: userA._id });
    expect(findOneSpy).toHaveBeenNthCalledWith(2, { productId: bobProductId, userId: userA._id });
  });

  it('blocks User A from adding competitor price to User B product', async () => {
    const findProductSpy = jest.spyOn(Product, 'findOne').mockResolvedValue(null);

    const res = await request(app)
      .post('/api/competitor-prices')
      .set('Cookie', [`accessToken=${aliceToken}`])
      .send({ productId: bobProductId, competitorName: 'Amazon', competitorPrice: 499 });

    expect(res.status).toBe(404);
    expect(findProductSpy).toHaveBeenCalledWith({ _id: bobProductId, userId: userA._id });
  });

  it('blocks User A from running dynamic pricing on User B product', async () => {
    const findProductSpy = jest.spyOn(Product, 'findOne').mockResolvedValue(null);

    const res = await request(app)
      .post('/api/pricing/calculate-price')
      .set('Cookie', [`accessToken=${aliceToken}`])
      .send({ productId: bobProductId, demand: 'HIGH' });

    expect(res.status).toBe(404);
    expect(findProductSpy).toHaveBeenCalledWith({ _id: bobProductId, userId: userA._id });
  });

  it('filters GET /api/pricing/history strictly by authenticated userId', async () => {
    const findSpy = jest.spyOn(PriceHistory, 'find').mockReturnValue({
      populate: jest.fn().mockReturnValue({
        sort: jest.fn().mockResolvedValue([]),
      }),
    });

    const res = await request(app)
      .get('/api/pricing/history')
      .set('Cookie', [`accessToken=${aliceToken}`]);

    expect(res.status).toBe(200);
    expect(findSpy).toHaveBeenCalledWith({ userId: userA._id });
  });

  it('filters GET /api/competitor-prices strictly by authenticated userId', async () => {
    const findSpy = jest.spyOn(CompetitorPrice, 'find').mockReturnValue({
      populate: jest.fn().mockReturnValue({
        sort: jest.fn().mockResolvedValue([]),
      }),
    });

    const res = await request(app)
      .get('/api/competitor-prices')
      .set('Cookie', [`accessToken=${aliceToken}`]);

    expect(res.status).toBe(200);
    expect(findSpy).toHaveBeenCalledWith({ userId: userA._id });
  });
});
