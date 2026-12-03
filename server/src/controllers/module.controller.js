import { z } from 'zod';
import { MODULES } from '../catalogue/modules.js';
import { Module } from '../models/Module.js';
import { Build } from '../models/Build.js';
import { Generation } from '../models/Generation.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok } from '../utils/apiResponse.js';

export const createModuleSchema = z.object({
  key: z.string().trim().min(2).max(32).regex(/^[a-z0-9-]+$/),
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().min(4).max(300),
  icon: z.string().trim().default('box'),
  category: z.string().trim().default('general'),
  dependsOn: z.array(z.string()).default([]),
  options: z.record(z.string(), z.unknown()).default({}),
  envKeys: z
    .array(
      z.object({
        key: z.string().trim().min(1),
        example: z.string().default(''),
        comment: z.string().default(''),
        required: z.boolean().default(false),
      })
    )
    .default([]),
  order: z.number().int().min(0).default(99),
  isActive: z.boolean().default(true),
});

export const updateModuleSchema = createModuleSchema.partial().omit({ key: true });

export const getPublicModules = asyncHandler(async (_req, res) => {
  const dbModules = await Module.find({ isActive: true }).sort({ order: 1, key: 1 }).lean();
  const items = dbModules.length > 0 ? dbModules : MODULES;
  return ok(res, items);
});

export const getAdminModulesAndStats = asyncHandler(async (_req, res) => {
  const [modules, totalBuilds, totalGenerations, recentGenerations] = await Promise.all([
    Module.find({}).sort({ order: 1, key: 1 }).lean(),
    Build.countDocuments(),
    Generation.countDocuments(),
    Generation.find({})
      .sort({ createdAt: -1 })
      .limit(10)
      .populate('buildId', 'name store')
      .populate('ownerId', 'name email')
      .lean(),
  ]);

  return ok(res, {
    modules: modules.length > 0 ? modules : MODULES,
    stats: {
      totalBuilds,
      totalGenerations,
      recentGenerations,
    },
  });
});

export const createAdminModule = asyncHandler(async (req, res) => {
  const created = await Module.create(req.body);
  return ok(res, created, 'Module created', 201);
});

export const updateAdminModule = asyncHandler(async (req, res) => {
  const updated = await Module.findOneAndUpdate(
    { key: req.params.key },
    { $set: req.body },
    { new: true, runValidators: true }
  );
  if (!updated) {
    throw new AppError(404, 'NOT_FOUND', `Module "${req.params.key}" not found`);
  }
  return ok(res, updated, 'Module updated');
});
