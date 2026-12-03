const mongoose = require('mongoose');
const Build = require('../models/Build');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

function parsePagination(query) {
  const rawPage = Number.parseInt(query.page, 10);
  const rawLimit = Number.parseInt(query.limit, 10);

  const page = Number.isNaN(rawPage) || rawPage < 1 ? 1 : rawPage;
  const limit = Number.isNaN(rawLimit) || rawLimit < 1 ? 10 : Math.min(rawLimit, 50);
  const skip = (page - 1) * limit;

  return { page, limit, skip };
}

async function findAccessibleBuild(buildId, user) {
  if (!mongoose.Types.ObjectId.isValid(buildId)) {
    throw new ApiError(404, 'NOT_FOUND', 'Build not found');
  }

  const build = await Build.findById(buildId);
  if (!build) {
    throw new ApiError(404, 'NOT_FOUND', 'Build not found');
  }

  const isOwner = build.user.toString() === user._id.toString();
  const isAdmin = user.role === 'admin';

  if (!isOwner && !isAdmin) {
    throw new ApiError(404, 'NOT_FOUND', 'Build not found');
  }

  return build;
}

/**
 * POST /api/v1/builds
 * Creates a new saved build configuration owned by the authenticated user.
 */
const createBuild = asyncHandler(async (req, res) => {
  const { name, currency, theme, modules, options } = req.body;

  const build = await Build.create({
    user: req.user._id,
    name,
    currency,
    theme,
    modules,
    options
  });

  res.status(201).json({
    success: true,
    data: { build },
    message: 'Build configuration saved successfully'
  });
});

/**
 * GET /api/v1/builds/mine
 * Lists builds owned by the authenticated user with pagination.
 */
const getMyBuilds = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);
  const filter = { user: req.user._id };

  const [builds, total] = await Promise.all([
    Build.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limit),
    Build.countDocuments(filter)
  ]);

  res.status(200).json({
    success: true,
    data: {
      builds,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1
      }
    },
    message: 'Builds retrieved successfully'
  });
});

/**
 * GET /api/v1/builds
 * Admin-only endpoint to list all builds across users with pagination.
 */
const getAllBuildsAdmin = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query);

  const [builds, total] = await Promise.all([
    Build.find({})
      .populate('user', 'name email role')
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit),
    Build.countDocuments({})
  ]);

  res.status(200).json({
    success: true,
    data: {
      builds,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1
      }
    },
    message: 'All builds retrieved successfully'
  });
});

/**
 * GET /api/v1/builds/:id
 * Retrieves a single build owned by the user (or any build for admin).
 */
const getBuildById = asyncHandler(async (req, res) => {
  const build = await findAccessibleBuild(req.params.id, req.user);

  res.status(200).json({
    success: true,
    data: { build },
    message: 'Build retrieved successfully'
  });
});

/**
 * PATCH /api/v1/builds/:id
 * Updates a build owned by the user (or any build for admin).
 */
const updateBuild = asyncHandler(async (req, res) => {
  const build = await findAccessibleBuild(req.params.id, req.user);

  const updatableFields = ['name', 'currency', 'theme', 'modules', 'options'];
  for (const field of updatableFields) {
    if (req.body[field] !== undefined) {
      build[field] = req.body[field];
    }
  }

  await build.save();

  res.status(200).json({
    success: true,
    data: { build },
    message: 'Build updated successfully'
  });
});

/**
 * DELETE /api/v1/builds/:id
 * Deletes a build owned by the user (or any build for admin).
 */
const deleteBuild = asyncHandler(async (req, res) => {
  const build = await findAccessibleBuild(req.params.id, req.user);
  await build.deleteOne();

  res.status(200).json({
    success: true,
    data: {},
    message: 'Build deleted successfully'
  });
});

module.exports = {
  createBuild,
  getMyBuilds,
  getAllBuildsAdmin,
  getBuildById,
  updateBuild,
  deleteBuild
};
