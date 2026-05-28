const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const compression = require('compression');
const swaggerUi = require('swagger-ui-express');
const YAML = require('yamljs');
const path = require('path');
const hpp = require('hpp');
const rateLimit = require('express-rate-limit');

const globalErrorHandler = require('./middleware/errorMiddleware');
const AppError = require('./utils/AppError');

const app = express();


// ── Security ─────────────────────────────────────────────────────
app.use(helmet());
app.use(cors());
app.use(hpp({
  whitelist: ['price', 'rating', 'sold', 'discount'],
}));

// ── Rate limiting ────────────────────────────────────────────────
app.use('/api', rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { status: 'fail', message: 'Too many requests, please try again later.' },
}));

// ── Body parser ──────────────────────────────────────────────────
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// ── Dev logging ──────────────────────────────────────────────────
if (process.env.NODE_ENV === 'development') app.use(morgan('dev'));

// ── Compression ──────────────────────────────────────────────────
app.use(compression());

// ── Routes ───────────────────────────────────────────────────────
// Mounted step by step — uncomment as each step is completed
 app.use('/api/v1/auth', require('./routes/authRoutes'));
 app.use('/api/v1/users', require('./routes/userRoutes'));
 app.use('/api/v1/categories', require('./routes/categoryRoutes'));
 app.use('/api/v1/products', require('./routes/productRoutes'));
 app.use('/api/v1/reviews', require('./routes/reviewRoutes'));
 app.use('/api/v1/products/:productId/reviews', require('./routes/reviewRoutes'));
 app.use('/api/v1/cart', require('./routes/cartRoutes'));
 app.use('/api/v1/coupons', require('./routes/couponRoutes'));
 app.use('/api/v1/orders', require('./routes/orderRoutes'));
 app.use('/api/v1/payments', require('./routes/paymentRoutes'));
 app.use('/api/v1/wishlist', require('./routes/wishlistRoutes'));


// Load swagger docs
const swaggerDocument = YAML.load(path.join(__dirname, 'swagger/index.yaml'));

// Swagger UI
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument, {
  customSiteTitle: 'E-commerce API Docs',
  customCss: '.swagger-ui .topbar { display: none }',
}));

// ── 404 ──────────────────────────────────────────────────────────
app.all('*splat', (req, res, next) => {
  next(new AppError(`Route ${req.originalUrl} not found`, 404));
});

// ── Global error handler ─────────────────────────────────────────
app.use(globalErrorHandler);

module.exports = app;