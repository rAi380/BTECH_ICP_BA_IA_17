import { Build } from '../models/Build.js';
import { Generation } from '../models/Generation.js';
import { generate, previewBuild } from '../generator/index.js';
import { streamZipToResponse } from '../generator/zip.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok } from '../utils/apiResponse.js';

/**
 * Dry-run resolve for POST /api/v1/builds/:id/resolve (or /api/v1/resolve):
 * returns resolved modules, autoAdded reasons, envKeys, and fileTree without disk writes.
 */
export const resolveBuildPreview = asyncHandler(async (req, res) => {
  let payload = req.body || {};

  if (req.params.id && req.params.id !== 'draft') {
    const build = await Build.findById(req.params.id);
    if (!build) {
      throw new AppError(404, 'NOT_FOUND', 'Build configuration not found');
    }
    const isOwner = build.ownerId.toString() === req.user._id.toString();
    if (!isOwner && req.user.role !== 'ADMIN') {
      throw new AppError(403, 'FORBIDDEN', 'You do not have access to this build');
    }
    payload = {
      name: payload.name ?? build.name,
      store: payload.store ?? build.store,
      modules: payload.modules ?? build.modules,
      options: payload.options ?? build.options,
    };
  }

  try {
    const preview = await previewBuild(payload);
    return ok(res, preview);
  } catch (err) {
    throw new AppError(400, 'VALIDATION_ERROR', err.message);
  }
});

/**
 * POST /api/v1/generate
 * Accepts { buildId } (verifies ownership) or an inline blueprint config,
 * generates the full MERN store into a temp dir, logs a Generation record,
 * and streams `<slug>.zip` directly to the client.
 */
export const generateProject = asyncHandler(async (req, res) => {
  const { buildId } = req.body || {};
  let buildDoc = null;
  let blueprintInput = req.body;

  if (buildId) {
    buildDoc = await Build.findById(buildId);
    if (!buildDoc) {
      throw new AppError(404, 'NOT_FOUND', 'Build configuration not found');
    }
    const isOwner = buildDoc.ownerId.toString() === req.user._id.toString();
    if (!isOwner && req.user.role !== 'ADMIN') {
      throw new AppError(403, 'FORBIDDEN', 'You do not have permission to generate this build');
    }
    blueprintInput = {
      name: buildDoc.name,
      store: buildDoc.store?.toObject?.() ?? buildDoc.store,
      modules: buildDoc.modules,
      options: buildDoc.options,
    };
  }

  const result = await generate(blueprintInput);

  try {
    const zipOutcome = await streamZipToResponse(result.dir, result.slug, res);

    if (buildDoc) {
      await Promise.all([
        Generation.create({
          buildId: buildDoc._id,
          ownerId: req.user._id,
          resolvedModules: result.resolved,
          fileCount: result.fileTree.length,
          sizeBytes: zipOutcome.sizeBytes,
          status: zipOutcome.aborted ? 'ABORTED' : 'SUCCESS',
        }),
        Build.updateOne({ _id: buildDoc._id }, { $set: { lastGeneratedAt: new Date() } }),
      ]);
    }
  } catch (err) {
    if (buildDoc) {
      await Generation.create({
        buildId: buildDoc._id,
        ownerId: req.user._id,
        resolvedModules: result.resolved,
        fileCount: result.fileTree.length,
        sizeBytes: 0,
        status: 'FAILED',
      }).catch(() => {});
    }
    throw err;
  }
});
