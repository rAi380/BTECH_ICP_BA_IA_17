const { ZodError } = require('zod');
const mongoose = require('mongoose');

/**
 * Central Express error-handling middleware.
 * Formats all errors into:
 * { success: false, error: { code, message } }
 * Never leaks stack traces or secrets in production.
 */
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, _req, res, _next) => {
  let statusCode = err.statusCode || 500;
  let code = err.code || 'INTERNAL_ERROR';
  let message = err.message || 'An unexpected error occurred';

  if (err instanceof ZodError) {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = err.errors
      .map((issue) => {
        const field = issue.path.length ? `${issue.path.join('.')}: ` : '';
        return `${field}${issue.message}`;
      })
      .join('; ');
  } else if (err instanceof mongoose.Error.ValidationError) {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = Object.values(err.errors)
      .map((e) => e.message)
      .join('; ');
  } else if (err instanceof mongoose.Error.CastError) {
    statusCode = 400;
    code = 'INVALID_ID';
    message = `Invalid ${err.path}: ${err.value}`;
  } else if (err && err.code === 11000) {
    statusCode = 409;
    code = 'DUPLICATE_ERROR';
    const duplicateField = err.keyValue ? Object.keys(err.keyValue)[0] : 'field';
    message = `A record with this ${duplicateField} already exists`;
  } else if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    code = 'INVALID_TOKEN';
    message = 'Invalid authentication token';
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    code = 'TOKEN_EXPIRED';
    message = 'Authentication token has expired';
  }

  if (statusCode >= 500 && process.env.NODE_ENV === 'production') {
    message = 'Internal server error';
  }

  if (process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'test' && statusCode >= 500) {
    console.error('[Server Error]', err);
  }

  res.status(statusCode).json({
    success: false,
    error: {
      code,
      message
    }
  });
};

module.exports = errorHandler;
