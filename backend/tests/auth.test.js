const bcrypt = require('bcryptjs');
const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');
const User = require('../src/models/User');

describe('Phase 2: User Model & Registration API', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('User Model Schema & Security', () => {
    it('hashes password securely and verifies it with comparePassword()', async () => {
      const user = new User({
        name: 'Shivam Bhardwaj',
        email: 'Shivam@Example.com',
        password: 'Password123',
        authProvider: 'local',
      });

      // Trigger schema validation
      await user.validate();
      expect(user.email).toBe('shivam@example.com'); // lowercased automatically
      expect(user.role).toBe('user');
      expect(user.emailVerified).toBe(false);

      // Simulate bcrypt hashing directly as the pre-save hook does
      const salt = await bcrypt.genSalt(12);
      user.password = await bcrypt.hash('Password123', salt);

      expect(user.password).not.toBe('Password123');
      expect(user.password.startsWith('$2')).toBe(true);

      const isMatch = await user.comparePassword('Password123');
      const isWrong = await user.comparePassword('WrongPass1');
      expect(isMatch).toBe(true);
      expect(isWrong).toBe(false);
    });

    it('never exposes password or __v when serialized with toJSON()', () => {
      const user = new User({
        name: 'Test User',
        email: 'test@example.com',
        password: 'hashedpassword123',
        authProvider: 'local',
      });

      const json = user.toJSON();
      expect(json.password).toBeUndefined();
      expect(json.__v).toBeUndefined();
      expect(json.email).toBe('test@example.com');
    });

    it('allows Google users without a password', async () => {
      const googleUser = new User({
        name: 'Google User',
        email: 'google@example.com',
        authProvider: 'google',
        googleId: 'google-sub-12345',
        emailVerified: true,
      });

      await expect(googleUser.validate()).resolves.toBeUndefined();
    });

    it('requires a password for local users', async () => {
      const localUser = new User({
        name: 'Local User',
        email: 'local@example.com',
        authProvider: 'local',
      });

      await expect(localUser.validate()).rejects.toThrow(mongoose.Error.ValidationError);
    });
  });

  describe('POST /api/auth/register', () => {
    it('rejects missing or short name with 400', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ name: 'A', email: 'valid@example.com', password: 'Password123' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/name/i);
    });

    it('rejects invalid email format with 400', async () => {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Valid Name', email: 'not-an-email', password: 'Password123' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/email/i);
    });

    it('rejects weak passwords with 400', async () => {
      const shortRes = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Valid Name', email: 'valid@example.com', password: 'Ab1' });
      expect(shortRes.status).toBe(400);

      const noNumberRes = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Valid Name', email: 'valid@example.com', password: 'OnlyLettersPassword' });
      expect(noNumberRes.status).toBe(400);
    });

    it('returns 409 Conflict when email already exists', async () => {
      jest.spyOn(User, 'findOne').mockResolvedValue({
        _id: '507f1f77bcf86cd799439011',
        email: 'existing@example.com',
      });

      const res = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Duplicate User', email: 'Existing@Example.com', password: 'Password123' });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/already exists/i);
    });

    it('returns 409 Conflict on MongoDB duplicate key race condition (code 11000)', async () => {
      jest.spyOn(User, 'findOne').mockResolvedValue(null);
      jest.spyOn(User, 'create').mockRejectedValue({
        code: 11000,
        keyPattern: { email: 1 },
      });

      const res = await request(app)
        .post('/api/auth/register')
        .send({ name: 'Race User', email: 'race@example.com', password: 'Password123' });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/already exists/i);
    });

    it('registers a valid user, ignores mass-assigned role/emailVerified, and omits password', async () => {
      jest.spyOn(User, 'findOne').mockResolvedValue(null);
      const createSpy = jest.spyOn(User, 'create').mockImplementation(async (data) => ({
        _id: '507f1f77bcf86cd799439012',
        ...data,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
      }));

      const res = await request(app)
        .post('/api/auth/register')
        .send({
          name: '  New Seller  ',
          email: '  Seller@Example.com ',
          password: 'Password123',
          role: 'admin',
          emailVerified: true,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(createSpy).toHaveBeenCalledWith({
        name: 'New Seller',
        email: 'seller@example.com',
        password: 'Password123',
        authProvider: 'local',
        emailVerified: false,
        role: 'user',
      });
      expect(res.body.data.user.password).toBeUndefined();
      expect(res.body.data.user.role).toBe('user');
      expect(res.body.data.user.emailVerified).toBe(false);
      expect(res.body.data.user.email).toBe('seller@example.com');
    });
  });
});
