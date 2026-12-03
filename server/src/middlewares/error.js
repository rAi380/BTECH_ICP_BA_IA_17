import { ZodError } from 'zod';
import { AppError } from '../utils/AppError.js';

export const notFound = (req, res, next) =>
  next(new AppError(404, 'NOT_FOUND', `Route ${req.method} ${req.originalUrl} not found`));

// Central error handler: always returns { success:false, error:{ code, message, details? } }.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }
  let status = err.status || 500;
  let code = err.code || 'SERVER_ERROR';
  let message = err.message;
  let details = err.details;

  if (err instanceof ZodError) {
    status = 400;
    code = 'VALIDATION_ERROR';
    message = 'Invalid request data';
    details = err.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
  } else if (err.name === 'CastError') {
    status = 400;
    code = 'VALIDATION_ERROR';
    message = `Invalid ${err.path}`;
  } else if (err.name === 'ValidationError') {
    status = 400;
    code = 'VALIDATION_ERROR';
    details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
  } else if (err.code === 11000) {
    status = 409;
    code = 'CONFLICT';
    message = 'Resource already exists';
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    code = 'VALIDATION_ERROR';
    message = 'Malformed JSON body';
  }

  if (status >= 500) {
    console.error(err);
    message = 'Something went wrong';
    details = undefined;
  }

  res.status(status).json({ success: false, error: { code, message, ...(details && { details }) } });
}