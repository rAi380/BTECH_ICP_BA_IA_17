require('dotenv').config();

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');

const connectDB = require('./config/db');
const authRoutes = require('./routes/auth.routes');
const buildRoutes = require('./routes/build.routes');
const notFound = require('./middleware/notFound.middleware');
const errorHandler = require('./middleware/error.middleware');

const app = express();

// Security headers
app.use(helmet());

// CORS configured from CLIENT_URL
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true
  })
);

// Parse JSON request bodies
app.use(express.json({ limit: '100kb' }));

// Rate limiting on authentication endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 50,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many authentication requests, please try again later.'
    }
  }
});

// Health check
app.get('/api/v1/health', (_req, res) => {
  res.status(200).json({
    success: true,
    data: { status: 'ok' },
    message: 'PS-17 Builder API is running'
  });
});

// API v1 routes
app.use('/api/v1/auth', authLimiter, authRoutes);
app.use('/api/v1/builds', buildRoutes);

// 404 & central error handling
app.use(notFound);
app.use(errorHandler);

async function startServer() {
  const port = Number.parseInt(process.env.PORT, 10) || 5000;

  try {
    await connectDB();
    console.log('Connected to MongoDB');

    const server = app.listen(port, () => {
      console.log(`Server listening on port ${port}`);
    });

    return server;
  } catch (error) {
    console.error(`Startup failed: ${error.message}`);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = { app, startServer };
