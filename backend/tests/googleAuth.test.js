const request = require('supertest');
const mongoose = require('mongoose');
const { OAuth2Client } = require('google-auth-library');

process.env.JWT_ACCESS_SECRET = 'test-access-secret-for-jest-only-123456';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-for-jest-only-654321';
process.env.GOOGLE_CLIENT_ID = 'test-google-client-id.apps.googleusercontent.com';

const app = require('../src/app');
const User = require('../src/models/User');
const RefreshToken = require('../src/models/RefreshToken');

describe('Phase 6: Google OAuth 2.0 (POST /api/auth/google)', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    process.env.GOOGLE_CLIENT_ID = 'test-google-client-id.apps.googleusercontent.com';
  });

  const mockTicket = (payload) => ({
    getPayload: () => payload,
  });

  it('returns 400 when credential is missing', async () => {
    const res = await request(app).post('/api/auth/google').send({});
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('returns 503 when GOOGLE_CLIENT_ID is not configured', async () => {
    delete process.env.GOOGLE_CLIENT_ID;
    const res = await request(app).post('/api/auth/google').send({ credential: 'some-token' });
    expect(res.status).toBe(503);
    expect(res.body.success).toBe(false);
  });

  it('returns 401 when Google ID token verification fails', async () => {
    jest.spyOn(OAuth2Client.prototype, 'verifyIdToken').mockRejectedValue(new Error('Invalid token'));
    const res = await request(app).post('/api/auth/google').send({ credential: 'bad-token' });
    expect(res.status).toBe(401);
    expect(res.body.message).toMatch(/invalid or expired/i);
  });

  it('returns 401 when Google email is not verified', async () => {
    jest.spyOn(OAuth2Client.prototype, 'verifyIdToken').mockResolvedValue(
      mockTicket({
        sub: 'google-123',
        email: 'unverified@example.com',
        email_verified: false,
        name: 'Unverified User',
      })
    );

    const res = await request(app).post('/api/auth/google').send({ credential: 'token-123' });
    expect(res.status).toBe(401);
    expect(res.body.message).toMatch(/verified/i);
  });

  it('logs in an existing Google user (200) and issues HttpOnly JWT cookies', async () => {
    const existingUser = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Shivam Google',
      email: 'shivam@gmail.com',
      authProvider: 'google',
      googleId: 'google-sub-999',
      emailVerified: true,
      avatar: 'https://lh3.googleusercontent.com/old.png',
      role: 'user',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      save: jest.fn().mockResolvedValue(true),
    };

    jest.spyOn(OAuth2Client.prototype, 'verifyIdToken').mockResolvedValue(
      mockTicket({
        sub: 'google-sub-999',
        email: 'shivam@gmail.com',
        email_verified: true,
        name: 'Shivam Google',
        picture: 'https://lh3.googleusercontent.com/new.png',
      })
    );
    jest.spyOn(User, 'findOne').mockResolvedValueOnce(existingUser);
    jest.spyOn(RefreshToken, 'create').mockResolvedValue({});

    const res = await request(app).post('/api/auth/google').send({ credential: 'valid-token' });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe('shivam@gmail.com');
    expect(existingUser.avatar).toBe('https://lh3.googleusercontent.com/new.png');
    expect(existingUser.save).toHaveBeenCalledTimes(1);

    const cookies = res.headers['set-cookie'];
    expect(cookies.some((c) => c.startsWith('accessToken=') && c.includes('HttpOnly'))).toBe(true);
    expect(cookies.some((c) => c.startsWith('refreshToken=') && c.includes('HttpOnly'))).toBe(true);
  });

  it('returns 409 Conflict instead of auto-linking an existing local email/password account', async () => {
    jest.spyOn(OAuth2Client.prototype, 'verifyIdToken').mockResolvedValue(
      mockTicket({
        sub: 'google-sub-new',
        email: 'local@example.com',
        email_verified: true,
        name: 'Local Account',
      })
    );
    // 1st findOne({ googleId }) -> null, 2nd findOne({ email }) -> existing local user
    jest
      .spyOn(User, 'findOne')
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        _id: new mongoose.Types.ObjectId(),
        email: 'local@example.com',
        authProvider: 'local',
      });

    const res = await request(app).post('/api/auth/google').send({ credential: 'valid-token' });
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/already exists using email and password/i);
  });

  it('creates a new Google user (201) and establishes HttpOnly JWT cookies', async () => {
    const newId = new mongoose.Types.ObjectId();
    jest.spyOn(OAuth2Client.prototype, 'verifyIdToken').mockResolvedValue(
      mockTicket({
        sub: 'google-sub-brand-new',
        email: 'NewSeller@Gmail.com',
        email_verified: true,
        name: 'New Seller',
        picture: 'https://lh3.googleusercontent.com/avatar.png',
      })
    );
    jest.spyOn(User, 'findOne').mockResolvedValueOnce(null).mockResolvedValueOnce(null);
    const createSpy = jest.spyOn(User, 'create').mockImplementation(async (data) => ({
      _id: newId,
      ...data,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    }));
    jest.spyOn(RefreshToken, 'create').mockResolvedValue({});

    const res = await request(app).post('/api/auth/google').send({ credential: 'valid-token' });
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(createSpy).toHaveBeenCalledWith({
      name: 'New Seller',
      email: 'newseller@gmail.com',
      authProvider: 'google',
      googleId: 'google-sub-brand-new',
      emailVerified: true,
      avatar: 'https://lh3.googleusercontent.com/avatar.png',
      role: 'user',
    });
    const cookies = res.headers['set-cookie'];
    expect(cookies.some((c) => c.startsWith('accessToken=') && c.includes('HttpOnly'))).toBe(true);
    expect(cookies.some((c) => c.startsWith('refreshToken=') && c.includes('HttpOnly'))).toBe(true);
  });
});
