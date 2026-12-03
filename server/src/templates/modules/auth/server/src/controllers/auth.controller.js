import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok } from '../utils/apiResponse.js';

function signToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

function toPublicUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

export const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  const exists = await User.findOne({ email });
  if (exists) {
    throw new AppError(409, 'CONFLICT', 'Email is already registered');
  }

  const passwordHash = await bcrypt.hash(password, 10);
  // Public signup is always USER so callers cannot escalate privileges.
  const user = await User.create({ name, email, passwordHash, role: 'USER' });
  const token = signToken(user);

  return ok(res, { user: toPublicUser(user), token }, 'Registered', 201);
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+passwordHash');

  if (!user || !user.isActive || !(await user.comparePassword(password))) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const token = signToken(user);
  return ok(res, { user: toPublicUser(user), token }, 'Logged in');
});

export const me = asyncHandler(async (req, res) => {
  return ok(res, { user: toPublicUser(req.user) });
});
