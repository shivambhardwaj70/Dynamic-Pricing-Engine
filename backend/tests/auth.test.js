const bcrypt = require('bcryptjs');
const request = require('supertest');
const mongoose = require('mongoose');

// Configure test-only JWT secrets before loading the app
process.env.JWT_ACCESS_SECRET = 'test-access-secret-for-jest-only-123456';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-for-jest-only-654321';

const app = require('../src/app');
const User = require('../src/models/User');
const RefreshToken = require('../src/models/RefreshToken');
const { hashToken, generateRefreshToken } = require('../src/utils/jwt');

describe('Phase 2 & 3: User Model, Registration, Login, JWT & Cookies', () => {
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

      await user.validate();
      expect(user.email).toBe('shivam@example.com');
      expect(user.role).toBe('user');
      expect(user.emailVerified).toBe(false);

      const salt = await bcrypt.genSalt(12);
      user.password = await bcrypt.hash('Password123', salt);

      expect(user.password).not.toBe('Password123');
      expect(user.password.startsWith('$2')).toBe(true);

      expect(await user.comparePassword('Password123')).toBe(true);
      expect(await user.comparePassword('WrongPass1')).toBe(false);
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

  describe('POST /api/auth/login', () => {
    it('returns 400 when email or password is missing', async () => {
      const res = await request(app).post('/api/auth/login').send({ email: 'a@b.com' });
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('returns 401 for non-existent user with generic error message', async () => {
      jest.spyOn(User, 'findOne').mockReturnValue({
        select: jest.fn().mockResolvedValue(null),
      });

      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'ghost@example.com', password: 'Password123' });

      expect(res.status).toBe(401);
      expect(res.body.message).toBe('Invalid email or password');
    });

    it('returns 401 for incorrect password', async () => {
      const userDoc = {
        _id: new mongoose.Types.ObjectId(),
        name: 'Shivam',
        email: 'shivam@example.com',
        authProvider: 'local',
        password: 'hashed-password',
        comparePassword: jest.fn().mockResolvedValue(false),
      };
      jest.spyOn(User, 'findOne').mockReturnValue({
        select: jest.fn().mockResolvedValue(userDoc),
      });

      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'shivam@example.com', password: 'WrongPassword1' });

      expect(res.status).toBe(401);
      expect(res.body.message).toBe('Invalid email or password');
    });

    it('issues HttpOnly accessToken & refreshToken cookies and stores hashed refresh token', async () => {
      const userId = new mongoose.Types.ObjectId();
      const userDoc = {
        _id: userId,
        name: 'Shivam',
        email: 'shivam@example.com',
        authProvider: 'local',
        emailVerified: false,
        avatar: '',
        role: 'user',
        password: 'hashed-password',
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        comparePassword: jest.fn().mockResolvedValue(true),
      };

      jest.spyOn(User, 'findOne').mockReturnValue({
        select: jest.fn().mockResolvedValue(userDoc),
      });
      const tokenCreateSpy = jest.spyOn(RefreshToken, 'create').mockResolvedValue({});

      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'Shivam@Example.com', password: 'Password123' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.password).toBeUndefined();

      // Verify both cookies are set with HttpOnly flag
      const cookies = res.headers['set-cookie'];
      expect(cookies).toBeDefined();
      const accessCookie = cookies.find((c) => c.startsWith('accessToken='));
      const refreshCookie = cookies.find((c) => c.startsWith('refreshToken='));
      expect(accessCookie).toContain('HttpOnly');
      expect(refreshCookie).toContain('HttpOnly');
      expect(refreshCookie).toContain('Path=/api/auth');

      // Verify DB stores ONLY a SHA-256 hash, never the raw JWT
      expect(tokenCreateSpy).toHaveBeenCalledTimes(1);
      const savedDoc = tokenCreateSpy.mock.calls[0][0];
      expect(savedDoc.userId).toEqual(userId);
      expect(savedDoc.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    });
  });

  describe('POST /api/auth/refresh', () => {
    it('returns 401 when refreshToken cookie is missing', async () => {
      const res = await request(app).post('/api/auth/refresh');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('rotates a valid refresh token and revokes the old one', async () => {
      const userId = new mongoose.Types.ObjectId();
      const userDoc = {
        _id: userId,
        name: 'Shivam',
        email: 'shivam@example.com',
        authProvider: 'local',
        emailVerified: false,
        avatar: '',
        role: 'user',
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
      };

      const oldRefreshToken = generateRefreshToken(userDoc);
      const oldRecord = {
        userId,
        tokenHash: hashToken(oldRefreshToken),
        expiresAt: new Date(Date.now() + 60_000),
        revokedAt: null,
        replacedByTokenHash: null,
        save: jest.fn().mockResolvedValue(true),
      };

      jest.spyOn(RefreshToken, 'findOne').mockResolvedValue(oldRecord);
      jest.spyOn(User, 'findById').mockResolvedValue(userDoc);
      jest.spyOn(RefreshToken, 'create').mockResolvedValue({});

      const res = await request(app)
        .post('/api/auth/refresh')
        .set('Cookie', [`refreshToken=${oldRefreshToken}`]);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(oldRecord.revokedAt).toBeInstanceOf(Date);
      expect(oldRecord.replacedByTokenHash).toMatch(/^[a-f0-9]{64}$/);
      expect(oldRecord.save).toHaveBeenCalledTimes(1);
    });

    it('detects refresh token reuse and revokes all active user sessions', async () => {
      const userId = new mongoose.Types.ObjectId();
      const reusedToken = generateRefreshToken({ _id: userId });

      jest.spyOn(RefreshToken, 'findOne').mockResolvedValue({
        userId,
        tokenHash: hashToken(reusedToken),
        expiresAt: new Date(Date.now() + 60_000),
        revokedAt: new Date(Date.now() - 5_000), // already revoked!
      });
      const revokeAllSpy = jest.spyOn(RefreshToken, 'updateMany').mockResolvedValue({});

      const res = await request(app)
        .post('/api/auth/refresh')
        .set('Cookie', [`refreshToken=${reusedToken}`]);

      expect(res.status).toBe(401);
      expect(revokeAllSpy).toHaveBeenCalledWith(
        { userId, revokedAt: null },
        expect.objectContaining({ revokedAt: expect.any(Date) })
      );
    });
  });

  describe('POST /api/auth/logout', () => {
    it('revokes refresh token hash in DB and clears both auth cookies', async () => {
      const rawToken = generateRefreshToken({ _id: new mongoose.Types.ObjectId() });
      const updateSpy = jest.spyOn(RefreshToken, 'updateOne').mockResolvedValue({});

      const res = await request(app)
        .post('/api/auth/logout')
        .set('Cookie', [`refreshToken=${rawToken}`]);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(updateSpy).toHaveBeenCalledWith(
        { tokenHash: hashToken(rawToken), revokedAt: null },
        expect.objectContaining({ revokedAt: expect.any(Date) })
      );

      const cookies = res.headers['set-cookie'];
      expect(cookies.some((c) => c.startsWith('accessToken=;'))).toBe(true);
      expect(cookies.some((c) => c.startsWith('refreshToken=;'))).toBe(true);
    });
  });
});
