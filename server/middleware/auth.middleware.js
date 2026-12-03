const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

/**
 * Verifies the Bearer JWT from the Authorization header, loads the user,
 * and attaches the safe user document to req.user.
 */
const protect = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Authentication token is missing');
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Authentication token is missing');
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new ApiError(500, 'SERVER_CONFIG_ERROR', 'JWT_SECRET is not configured');
  }

  let decoded;
  try {
    decoded = jwt.verify(token, secret);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new ApiError(401, 'TOKEN_EXPIRED', 'Authentication token has expired');
    }
    throw new ApiError(401, 'INVALID_TOKEN', 'Invalid authentication token');
  }

  const user = await User.findById(decoded.sub);
  if (!user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'User belonging to this token no longer exists');
  }

  req.user = user;
  next();
});

/**
 * Restricts route access to users with one of the allowed roles.
 * Returns 403 Forbidden if an authenticated user lacks the required role.
 */
const authorize = (...allowedRoles) => (req, _res, next) => {
  if (!req.user) {
    return next(new ApiError(401, 'UNAUTHORIZED', 'Authentication is required'));
  }

  if (!allowedRoles.includes(req.user.role)) {
    return next(
      new ApiError(403, 'FORBIDDEN', 'You do not have permission to perform this action')
    );
  }

  return next();
};

const requireAdmin = authorize('admin');

module.exports = {
  protect,
  authorize,
  requireAdmin
};
