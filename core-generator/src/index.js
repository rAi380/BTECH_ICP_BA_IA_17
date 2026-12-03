"use strict";

/**
 * Public API of the core generator (Member 1).
 *
 *   getModules()                      -> module definitions
 *   resolveDependencies(selected)     -> resolved modules + explanations
 *   validateConfiguration(config)     -> { valid, errors, warnings, configuration }
 *   detectCycles(registry)            -> { hasCycle, cycles }
 *   generateProject(config, options)  -> builds the project in a temporary workspace
 *   generateZip(projectDir, zipPath)  -> writes a ZIP file
 *   streamZip(projectDir, writable)   -> streams a ZIP (Express response, file, ...)
 *
 * Extras: cleanupWorkspace(), generateProjectZip(), WorkspaceManager.
 */
const moduleRegistry = require("./catalogue/moduleRegistry");
const { resolveDependencies: resolveDeps } = require("./resolver/dependencyResolver");
const { detectCycles: detectCyclesInRegistry } = require("./resolver/cycleDetector");
const { validateCombination } = require("./resolver/conflictValidator");
const { validateConfiguration: validateConfig } = require("./validators/configurationValidator");
const { buildContext } = require("./renderer/contextBuilder");
const { assembleProject } = require("./assembler/fileAssembler");
const zip = require("./zip/zipGenerator");
const { WorkspaceManager, getDefaultWorkspaceManager } = require("./zip/workspaceManager");
const { getConfig } = require("./config");
const { toErrorObject } = require("./utils/errors");
const { createLogger } = require("./utils/logger");

const log = createLogger("generator");

function getModules() {
  return moduleRegistry.getModules();
}

function resolveDependencies(selectedModules, options = {}) {
  return resolveDeps(selectedModules, options);
}

function validateConfiguration(configuration, options = {}) {
  return validateConfig(configuration, options);
}

function detectCycles(registry) {
  return detectCyclesInRegistry(registry === undefined ? moduleRegistry.getRegistry() : registry);
}

/**
 * Generate a project in a temporary workspace.
 *
 * @param {object} configuration  user configuration (see README)
 * @param {object} [options]
 * @param {string} [options.templatesRoot]   folder with base/ and modules/ (default: TEMPLATES_ROOT)
 * @param {object} [options.registry]        custom module registry
 * @param {WorkspaceManager} [options.workspaceManager]
 * @param {boolean} [options.keepWorkspaceOnFailure=false]
 * @param {Date} [options.now]               fixed timestamp (useful in tests)
 * @returns {Promise<object>} { success, stage, errors, warnings, project, workspaceDir, projectDir }
 *   Never throws. When success is true the caller must eventually call cleanupWorkspace(workspaceDir)
 *   (generateZip/streamZip do it for you with the `cleanupWorkspace` option).
 */
async function generateProject(configuration, options = {}) {
  const registry = options.registry || moduleRegistry.getRegistry();
  const manager = options.workspaceManager || getDefaultWorkspaceManager();
  const templatesRoot = options.templatesRoot || getConfig().templatesRoot;
  const failure = (stage, errors, warnings = []) => ({
    success: false, stage, errors, warnings, project: null, workspaceDir: null, projectDir: null,
  });

  let workspace = null;
  let stage = "configuration";
  try {
    // 1. Validate configuration
    const validation = validateConfig(configuration, { registry });
    if (!validation.valid) return failure(stage, validation.errors, validation.warnings);
    const config = validation.configuration;

    // 2. Resolve dependencies
    stage = "dependencies";
    const resolution = resolveDeps(config.selectedModules, { registry });
    if (!resolution.success) return failure(stage, resolution.errors, validation.warnings);

    // 2b. Check the final combination (conflicts, options for modules that are not in the project)
    stage = "combination";
    const combination = validateCombination({ resolvedModules: resolution.resolvedModules, options: config.options }, registry);
    if (!combination.valid) return failure(stage, combination.errors, validation.warnings);

    // 3. Build template context
    stage = "context";
    const context = buildContext(config, resolution, { registry, now: options.now });

    // 4. Create temporary workspace
    stage = "workspace";
    workspace = await manager.createWorkspace();

    // 5-8. Copy/render templates, merge routes, navigation and package dependencies
    stage = "assembly";
    const report = await assembleProject({
      templatesRoot,
      projectDir: workspace.projectDir,
      resolvedModules: resolution.resolvedModules,
      context,
      registry,
    });

    // 9. Return metadata and workspace location
    return {
      success: true,
      stage: "done",
      errors: [],
      warnings: [...validation.warnings, ...report.warnings],
      workspaceDir: workspace.workspaceDir,
      projectDir: workspace.projectDir,
      project: {
        storeName: config.storeName,
        storeSlug: context.storeSlug,
        configuration: config,
        selectedModules: resolution.selectedModules,
        resolvedModules: resolution.resolvedModules,
        autoAdded: resolution.autoAdded,
        dependencyGraph: resolution.dependencyGraph,
        explanations: resolution.explanations,
        moduleOptions: context.options,
        envKeys: context.envKeys,
        files: report.files,
        generatedFiles: report.generatedFiles,
        dependenciesAdded: report.dependenciesAdded,
        backendRoutes: report.backendRoutes,
        frontendRoutes: report.frontendRoutes,
        navigationItems: report.navigationItems,
        generatedAt: context.project.generatedAt,
      },
    };
  } catch (err) {
    log.error(`generateProject failed during "${stage}": ${err.message}`);
    if (workspace && !options.keepWorkspaceOnFailure) {
      await manager.cleanup(workspace).catch((cleanupErr) => log.warn(`Cleanup failed: ${cleanupErr.message}`));
    }
    const details = err && err.details && err.details.conflicts ? err.details.conflicts : null;
    const errors = [toErrorObject(err)];
    if (details) errors.push(...details.map((c) => ({ code: c.code, message: c.message, details: c })));
    return failure(stage, errors);
  }
}

/** Delete a workspace created by generateProject (accepts workspaceDir or projectDir). */
async function cleanupWorkspace(workspaceDirOrProjectDir, options = {}) {
  const manager = options.workspaceManager || getDefaultWorkspaceManager();
  return manager.cleanup(workspaceDirOrProjectDir);
}

/**
 * Convenience: generateProject + generateZip + workspace cleanup.
 * @returns {Promise<object>} the generateProject result plus { zipPath, bytes } (workspace is deleted)
 */
async function generateProjectZip(configuration, zipOutputPath, options = {}) {
  const result = await generateProject(configuration, options);
  if (!result.success) return result;
  try {
    const archive = await zip.generateZip(result.projectDir, zipOutputPath, {
      cleanupWorkspace: result.workspaceDir,
      workspaceManager: options.workspaceManager,
    });
    return { ...result, workspaceDir: null, projectDir: null, zipPath: archive.zipPath, bytes: archive.bytes, entryCount: archive.entryCount };
  } catch (err) {
    return { ...result, success: false, stage: "zip", errors: [toErrorObject(err)], workspaceDir: null, projectDir: null };
  }
}

module.exports = {
  getModules,
  resolveDependencies,
  validateConfiguration,
  detectCycles,
  generateProject,
  generateZip: zip.generateZip,
  streamZip: zip.streamZip,
  cleanupWorkspace,
  generateProjectZip,
  WorkspaceManager,
};
