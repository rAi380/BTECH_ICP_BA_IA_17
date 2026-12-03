import { ZodError } from 'zod';
import { AppError } from '../utils/AppError.js';

export function notFound(req, _res, next) {
  next(new AppError(404, 'NOT_FOUND', `Route not found: ${req.method} ${req.originalUrl}`));
}

export function errorHandler(err, _req, res, next) {
  if (res.headersSent) {
    return next(err);
  }
  let status = err.status || 500;
  let code = err.code || 'INTERNAL_ERROR';
  let message = err.message || 'Internal server error';
  let details = err.details;

  if (err instanceof ZodError) {
    status = 400;
    code = 'VALIDATION_ERROR';
    message = err.issues[0]?.message || 'Validation failed';
    details = err.issues.map((i) => ({ path: i.path.join('.'), message: i.message }));
  } else if (err.name === 'CastError') {
    status = 400;
    code = 'INVALID_ID';
    message = `Invalid ${err.path || 'identifier'}`;
    details = undefined;
  } else if (err.code === 11000) {
    status = 409;
    code = 'CONFLICT';
    const field = Object.keys(err.keyValue || {})[0] || 'record';
    message = `Duplicate value for ${field}`;
    details = undefined;
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    status = 401;
    code = 'UNAUTHENTICATED';
    message = 'Invalid or expired token';
    details = undefined;
  }

  // Never expose stack traces or raw internal errors on 5xx responses.
  if (status >= 500 && !err.isOperational) {
    console.error('[Store Error]', err);
    code = 'INTERNAL_ERROR';
    message = 'Internal server error';
    details = undefined;
  }

  const body = { success: false, error: { code, message } };
  if (details !== undefined) body.error.details = details;
  res.status(status).json(body);
}
