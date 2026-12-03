"use strict";

/**
 * Run with:  npm run example
 * Generates a project from examples/payments-config.json, prints a summary and
 * writes a ZIP to ./output.
 */
const path = require("path");
const fs = require("fs-extra");
const core = require("../src");

async function main() {
  const config = await fs.readJson(path.join(__dirname, "payments-config.json"));

  // 1. Validate the configuration
  const validation = core.validateConfiguration(config);
  console.log("Configuration valid:", validation.valid);

  // 2. See which modules will be included and why
  const resolution = core.resolveDependencies(validation.configuration.selectedModules);
  console.log("Resolved order :", resolution.resolvedModules.join(" -> "));
  console.log("Auto-added     :", resolution.autoAdded.join(", "));
  resolution.explanations.forEach((e) => console.log("  -", e.message));

  // 3. Generate the project in a temporary workspace
  const result = await core.generateProject(config);
  if (!result.success) {
    console.error("Generation failed:", JSON.stringify(result.errors, null, 2));
    process.exitCode = 1;
    return;
  }
  console.log(`Generated ${result.project.files.length} files in ${result.projectDir}`);

  // 4. Save as ZIP (the workspace is cleaned up automatically afterwards)
  const zipPath = path.join(__dirname, "..", "output", `${result.project.storeSlug}.zip`);
  const archive = await core.generateZip(result.projectDir, zipPath, { cleanupWorkspace: result.workspaceDir });
  console.log(`ZIP written: ${archive.zipPath} (${archive.bytes} bytes)`);

  // Streaming works the same way with an Express response:
  //   res.setHeader("Content-Type", "application/zip");
  //   res.setHeader("Content-Disposition", 'attachment; filename="store.zip"');
  //   await core.streamZip(result.projectDir, res, { cleanupWorkspace: result.workspaceDir });
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
