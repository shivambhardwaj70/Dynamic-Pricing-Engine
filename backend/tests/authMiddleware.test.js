const request = require('supertest');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

process.env.JWT_ACCESS_SECRET = 'test-access-secret-for-jest-only-123456';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-for-jest-only-654321';

const app = require('../src/app');
const User = require('../src/models/User');
const Product = require('../src/models/Product');
const { generateAccessToken, generateRefreshToken } = require('../src/utils/jwt');

describe('Phase 4: Auth Middleware & Protected Routes', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  const makeMockUser = () => ({
    _id: new mongoose.Types.ObjectId(),
    name: 'Shivam Bhardwaj',
    email: 'shivam@example.com',
    authProvider: 'local',
    emailVerified: false,
    avatar: '',
    role: 'user',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
  });

  describe('Unauthenticated requests', () => {
    it.each([
      ['get', '/api/auth/me'],
      ['get', '/api/products'],
      ['post', '/api/products'],
      ['get', '/api/inventory'],
      ['get', '/api/competitor-prices'],
      ['get', '/api/pricing/history'],
      ['post', '/api/pricing/calculate-price'],
      ['get', '/api/pricing-history'],
    ])('rejects %s %s with 401 when accessToken cookie is missing', async (method, path) => {
      const res = await request(app)[method](path);
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('keeps GET /api/health public (200)', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('preserves 404 for unknown /api/* routes (pricing alias trap avoided)', async () => {
      const res = await request(app).get('/api/does-not-exist');
      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });
  });

  describe('Invalid / expired / wrong-type tokens', () => {
    it('rejects tampered JWT with 401', async () => {
      const res = await request(app)
        .get('/api/auth/me')
        .set('Cookie', ['accessToken=invalid.tampered.token']);

      expect(res.status).toBe(401);
      expect(res.body.message).toMatch(/invalid/i);
    });

    it('rejects expired JWT with 401', async () => {
      const expiredToken = jwt.sign(
        { sub: new mongoose.Types.ObjectId().toString(), type: 'access' },
        process.env.JWT_ACCESS_SECRET,
        { expiresIn: -10 }
      );

      const res = await request(app)
        .get('/api/auth/me')
        .set('Cookie', [`accessToken=${expiredToken}`]);

      expect(res.status).toBe(401);
      expect(res.body.message).toMatch(/expired/i);
    });

    it('rejects a refresh token presented as accessToken with 401', async () => {
      const refreshToken = generateRefreshToken({ _id: new mongoose.Types.ObjectId() });
      const res = await request(app)
        .get('/api/auth/me')
        .set('Cookie', [`accessToken=${refreshToken}`]);

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('rejects valid JWT when user no longer exists in database', async () => {
      const user = makeMockUser();
      const accessToken = generateAccessToken(user);
      jest.spyOn(User, 'findById').mockResolvedValue(null);

      const res = await request(app)
        .get('/api/auth/me')
        .set('Cookie', [`accessToken=${accessToken}`]);

      expect(res.status).toBe(401);
      expect(res.body.message).toMatch(/no longer exists/i);
    });
  });

  describe('Authenticated requests', () => {
    it('returns 200 and sanitized user profile on GET /api/auth/me', async () => {
      const user = makeMockUser();
      const accessToken = generateAccessToken(user);
      jest.spyOn(User, 'findById').mockResolvedValue(user);

      const res = await request(app)
        .get('/api/auth/me')
        .set('Cookie', [`accessToken=${accessToken}`]);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe(user.email);
      expect(res.body.data.user.password).toBeUndefined();
    });

    it('allows authenticated requests through protect() to GET /api/products', async () => {
      const user = makeMockUser();
      const accessToken = generateAccessToken(user);
      jest.spyOn(User, 'findById').mockResolvedValue(user);
      jest.spyOn(Product, 'find').mockReturnValue({
        sort: jest.fn().mockResolvedValue([{ _id: 'p1', productName: 'Mouse', currentPrice: 799 }]),
      });

      const res = await request(app)
        .get('/api/products')
        .set('Cookie', [`accessToken=${accessToken}`]);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.count).toBe(1);
    });
  });
});
