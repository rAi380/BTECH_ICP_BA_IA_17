const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

function signAccessToken(user) {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new ApiError(500, 'SERVER_CONFIG_ERROR', 'JWT_SECRET is not configured');
  }

  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role
    },
    secret,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d'
    }
  );
}

/**
 * POST /api/v1/auth/register
 * Registers a new user with role 'user' (never allows public admin assignment).
 */
const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  const normalizedEmail = email.toLowerCase().trim();

  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    throw new ApiError(409, 'DUPLICATE_ERROR', 'An account with this email already exists');
  }

  const passwordHash = await User.hashPassword(password);

  const user = await User.create({
    name,
    email: normalizedEmail,
    passwordHash,
    role: 'user'
  });

  const token = signAccessToken(user);

  res.status(201).json({
    success: true,
    data: {
      user: user.toJSON(),
      token
    },
    message: 'User registered successfully'
  });
});

/**
 * POST /api/v1/auth/login
 * Authenticates a user by email and password and returns a JWT access token.
 */
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const normalizedEmail = email.toLowerCase().trim();

  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
  if (!user) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const token = signAccessToken(user);

  res.status(200).json({
    success: true,
    data: {
      user: user.toJSON(),
      token
    },
    message: 'Login successful'
  });
});

/**
 * POST /api/v1/auth/logout
 * Stateless JWT logout: instructs the client to discard the token.
 */
const logout = asyncHandler(async (_req, res) => {
  res.status(200).json({
    success: true,
    data: {},
    message: 'Logged out successfully. Please discard the access token on the client.'
  });
});

/**
 * GET /api/v1/auth/me
 * Returns the currently authenticated user's safe profile.
 */
const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      user: req.user.toJSON()
    },
    message: 'Authenticated user retrieved successfully'
  });
});

module.exports = {
  register,
  login,
  logout,
  getMe
};
