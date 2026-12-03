import crypto from 'node:crypto';
import fs from 'fs-extra';
import { Build } from '../models/Build.js';
import { Generation } from '../models/Generation.js';
import { generate, previewBuild } from '../generator/index.js';
import { streamZipToResponse } from '../generator/zip.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok } from '../utils/apiResponse.js';

// Short-lived in-memory registry for optional token-based zip downloads (GET /download/:token).
const pendingDownloads = new Map();
const DOWNLOAD_TTL_MS = 5 * 60 * 1000;

function registerDownloadToken({ dir, slug, ownerId, buildId, resolved, fileCount }) {
  const token = crypto.randomBytes(24).toString('hex');
  const timer = setTimeout(() => {
    const entry = pendingDownloads.get(token);
    if (entry) {
      pendingDownloads.delete(token);
      fs.remove(entry.dir).catch(() => {});
    }
  }, DOWNLOAD_TTL_MS);
  timer.unref?.();

  pendingDownloads.set(token, { dir, slug, ownerId, buildId, resolved, fileCount, timer });
  return token;
}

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

async function recordGeneration({ buildId, ownerId, resolved, fileCount, sizeBytes, status }) {
  if (!buildId) return;
  await Promise.all([
    Generation.create({
      buildId,
      ownerId,
      resolvedModules: resolved,
      fileCount,
      sizeBytes,
      status,
    }),
    status === 'SUCCESS'
      ? Build.updateOne({ _id: buildId }, { $set: { lastGeneratedAt: new Date() } })
      : Promise.resolve(),
  ]);
}

/**
 * POST /api/v1/generate
 * Accepts { buildId } (verifies ownership) or an inline blueprint config.
 * Streams `<slug>.zip` directly by default, or returns `{ downloadToken, downloadUrl }`
 * when `mode === 'token'`.
 */
export const generateProject = asyncHandler(async (req, res) => {
  const { buildId, mode } = req.body || {};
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

  if (mode === 'token') {
    const token = registerDownloadToken({
      dir: result.dir,
      slug: result.slug,
      ownerId: req.user._id.toString(),
      buildId: buildDoc?._id || null,
      resolved: result.resolved,
      fileCount: result.fileTree.length,
    });
    return ok(res, {
      downloadToken: token,
      downloadUrl: `/api/v1/download/${token}`,
      slug: result.slug,
      resolved: result.resolved,
      fileCount: result.fileTree.length,
    });
  }

  try {
    const zipOutcome = await streamZipToResponse(result.dir, result.slug, res);
    await recordGeneration({
      buildId: buildDoc?._id,
      ownerId: req.user._id,
      resolved: result.resolved,
      fileCount: result.fileTree.length,
      sizeBytes: zipOutcome.sizeBytes,
      status: zipOutcome.aborted ? 'ABORTED' : 'SUCCESS',
    });
  } catch (err) {
    await recordGeneration({
      buildId: buildDoc?._id,
      ownerId: req.user._id,
      resolved: result.resolved,
      fileCount: result.fileTree.length,
      sizeBytes: 0,
      status: 'FAILED',
    }).catch(() => {});
    throw err;
  }
});

/**
 * GET /api/v1/download/:token
 * Streams a previously generated project zip for the owning user and cleans up temp files.
 */
export const downloadByToken = asyncHandler(async (req, res) => {
  const entry = pendingDownloads.get(req.params.token);
  if (!entry) {
    throw new AppError(404, 'NOT_FOUND', 'Download link expired or not found');
  }

  if (entry.ownerId !== req.user._id.toString() && req.user.role !== 'ADMIN') {
    throw new AppError(403, 'FORBIDDEN', 'You do not have access to this download');
  }

  clearTimeout(entry.timer);
  pendingDownloads.delete(req.params.token);

  const zipOutcome = await streamZipToResponse(entry.dir, entry.slug, res);
  await recordGeneration({
    buildId: entry.buildId,
    ownerId: req.user._id,
    resolved: entry.resolved,
    fileCount: entry.fileCount,
    sizeBytes: zipOutcome.sizeBytes,
    status: zipOutcome.aborted ? 'ABORTED' : 'SUCCESS',
  });
});
