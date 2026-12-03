import { Build } from '../models/Build.js';
import { validateBlueprint, toSlug } from '../schemas/blueprint.schema.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, escapeRegex } from '../utils/apiResponse.js';

const ALLOWED_SORTS = new Set(['-createdAt', 'createdAt', 'name', '-name', '-updatedAt']);

function assertBuildAccess(build, user) {
  if (!build) {
    throw new AppError(404, 'NOT_FOUND', 'Build configuration not found');
  }
  const isOwner = build.ownerId.toString() === user._id.toString();
  if (!isOwner && user.role !== 'ADMIN') {
    throw new AppError(403, 'FORBIDDEN', 'You do not have access to this build');
  }
}

export const createBuild = asyncHandler(async (req, res) => {
  const validated = validateBlueprint(req.body);
  const build = await Build.create({
    ownerId: req.user._id,
    ...validated,
  });
  return ok(res, build, 'Build saved', 201);
});

export const listMyBuilds = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const sort = ALLOWED_SORTS.has(req.query.sort) ? req.query.sort : '-createdAt';
  const search = String(req.query.search || '').trim();

  const filter = { ownerId: req.user._id };
  if (search) {
    filter.name = { $regex: escapeRegex(search), $options: 'i' };
  }

  const [items, total] = await Promise.all([
    Build.find(filter)
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Build.countDocuments(filter),
  ]);

  return ok(res, {
    items,
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
});

export const getBuild = asyncHandler(async (req, res) => {
  const build = await Build.findById(req.params.id);
  assertBuildAccess(build, req.user);
  return ok(res, build);
});

export const updateBuild = asyncHandler(async (req, res) => {
  const existing = await Build.findById(req.params.id);
  assertBuildAccess(existing, req.user);

  const mergedInput = {
    name: req.body.name ?? existing.name,
    store: req.body.store ?? existing.store,
    modules: req.body.modules ?? existing.modules,
    options: req.body.options ?? existing.options,
  };

  const validated = validateBlueprint(mergedInput);
  existing.name = validated.name;
  existing.store = validated.store;
  existing.modules = validated.modules;
  existing.options = validated.options;
  await existing.save();

  return ok(res, existing, 'Build updated');
});

export const duplicateBuild = asyncHandler(async (req, res) => {
  const existing = await Build.findById(req.params.id);
  assertBuildAccess(existing, req.user);

  const copyName = `${existing.name.slice(0, 52)} Copy`;
  const duplicated = await Build.create({
    ownerId: req.user._id,
    name: copyName,
    store: {
      ...existing.store.toObject?.() ?? existing.store,
      name: copyName,
      slug: toSlug(copyName),
    },
    modules: existing.modules,
    options: existing.options,
  });

  return ok(res, duplicated, 'Build duplicated', 201);
});

export const deleteBuild = asyncHandler(async (req, res) => {
  const existing = await Build.findById(req.params.id);
  assertBuildAccess(existing, req.user);
  await existing.deleteOne();
  return ok(res, { id: req.params.id }, 'Build deleted');
});
