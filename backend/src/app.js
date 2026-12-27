const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');

const healthRoutes = require('./routes/health.routes');
const authRoutes = require('./routes/auth.routes');
const productRoutes = require('./routes/product.routes');
const inventoryRoutes = require('./routes/inventory.routes');
const competitorRoutes = require('./routes/competitor.routes');
const pricingRoutes = require('./routes/pricing.routes');
const notFoundHandler = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');
const { createCsrfOriginGuard } = require('./middleware/csrf.middleware');

const app = express();

// Trust the first reverse proxy (required on Render/Heroku so req.ip works for
// rate limiting and HTTPS detection works for secure cookies).
app.set('trust proxy', 1);

// Build explicit allowed origins list for credentialed (cookie-based) CORS requests.
// Wildcard '*' cannot be used when credentials: true is enabled.
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

if (process.env.NODE_ENV !== 'production' && !allowedOrigins.includes('http://localhost:5173')) {
  allowedOrigins.push('http://localhost:5173');
}

// 1. Core Middlewares
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no Origin header (e.g., curl, Postman, server-to-server, Supertest)
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      const corsError = new Error(`Origin ${origin} is not allowed by CORS`);
      corsError.statusCode = 403;
      return callback(corsError);
    },
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());
app.use(createCsrfOriginGuard(allowedOrigins));

// Log HTTP requests in non-test environments
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// 2. API Routes
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/competitor-prices', competitorRoutes);
app.use('/api/pricing', pricingRoutes);
// Direct alias so both /api/pricing/calculate-price and /api/calculate-price work cleanly
app.use('/api', pricingRoutes);

// 3. 404 Fallback Middleware (catches unknown routes)
app.use(notFoundHandler);

// 4. Global Error Handling Middleware (catches any unhandled errors)
app.use(errorHandler);

module.exports = app;
