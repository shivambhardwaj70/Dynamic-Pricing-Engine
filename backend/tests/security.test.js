const request = require('supertest');
const app = require('../src/app');

describe('Phase 8: Security Hardening (CSRF & Proxy Trust)', () => {
  it('enables trust proxy (1) for accurate client IPs behind Render reverse proxy', () => {
    expect(app.get('trust proxy')).toBe(1);
  });

  it('blocks state-changing POST requests from untrusted Origin with 403 (CORS/CSRF defense in depth)', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Origin', 'https://evil-attacker.example')
      .send({ email: 'a@b.com', password: 'Password123' });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toMatch(/CSRF|CORS/i);
  });

  it('blocks state-changing PUT requests with untrusted Referer with 403', async () => {
    const res = await request(app)
      .put('/api/products/12345')
      .set('Referer', 'https://evil-attacker.example/steal')
      .send({ currentPrice: 1 });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toMatch(/CSRF/i);
  });

  it('allows state-changing POST requests from allowed Origin (http://localhost:5173)', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Origin', 'http://localhost:5173')
      .send({}); // Fails validation with 400, proving it passed CSRF guard

    expect(res.status).toBe(400);
  });

  it('allows safe GET requests without blocking CSRF', async () => {
    const res = await request(app)
      .get('/api/health')
      .set('Origin', 'http://localhost:5173');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});
