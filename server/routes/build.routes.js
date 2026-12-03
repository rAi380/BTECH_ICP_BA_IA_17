const express = require('express');
const { z } = require('zod');
const {
  createBuild,
  getMyBuilds,
  getAllBuildsAdmin,
  getBuildById,
  updateBuild,
  deleteBuild
} = require('../controllers/build.controller');
const { protect, requireAdmin } = require('../middleware/auth.middleware');
const validate = require('../middleware/validate.middleware');

const router = express.Router();

const createBuildSchema = z.object({
  name: z
    .string({ required_error: 'Build name is required' })
    .trim()
    .min(2, 'Build name must be at least 2 characters')
    .max(120, 'Build name cannot exceed 120 characters'),
  currency: z
    .string()
    .trim()
    .min(1, 'Currency cannot be empty')
    .max(10, 'Currency code cannot exceed 10 characters')
    .transform((val) => val.toUpperCase())
    .optional()
    .default('INR'),
  theme: z.record(z.unknown()).optional().default({}),
  modules: z.array(z.string().trim().min(1)).optional().default([]),
  options: z.record(z.unknown()).optional().default({})
});

const updateBuildSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Build name must be at least 2 characters')
      .max(120, 'Build name cannot exceed 120 characters')
      .optional(),
    currency: z
      .string()
      .trim()
      .min(1, 'Currency cannot be empty')
      .max(10, 'Currency code cannot exceed 10 characters')
      .transform((val) => val.toUpperCase())
      .optional(),
    theme: z.record(z.unknown()).optional(),
    modules: z.array(z.string().trim().min(1)).optional(),
    options: z.record(z.unknown()).optional()
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update'
  });

router.use(protect);

router.get('/', requireAdmin, getAllBuildsAdmin);
router.post('/', validate(createBuildSchema), createBuild);
router.get('/mine', getMyBuilds);
router.get('/:id', getBuildById);
router.patch('/:id', validate(updateBuildSchema), updateBuild);
router.delete('/:id', deleteBuild);

module.exports = router;
