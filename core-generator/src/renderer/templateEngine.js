"use strict";

const fs = require("fs-extra");
const path = require("path");
const ejs = require("ejs");
const { TemplateError, ERROR_CODES } = require("../utils/errors");
const { safeJoin, isSafeRelativePath, toPosix } = require("../utils/pathSafety");
const { createLogger } = require("../utils/logger");

const log = createLogger("templateEngine");
const TEMPLATE_EXTENSION = ".ejs";

async function assertDirectory(dir, label = "Template directory") {
  let stat;
  try {
    stat = await fs.stat(dir);
  } catch (err) {
    throw new TemplateError(`${label} not found: ${dir}`, { dir }, ERROR_CODES.TEMPLATE_NOT_FOUND);
  }
  if (!stat.isDirectory()) throw new TemplateError(`${label} is not a directory: ${dir}`, { dir }, ERROR_CODES.TEMPLATE_NOT_FOUND);
}

/**
 * List every file below a template directory (recursively, sorted).
 * Symbolic links are skipped on purpose so a template cannot point outside itself.
 *
 * @returns {Promise<Array<{sourcePath, relativePath, outputRelativePath, isTemplate}>>}
 *   `outputRelativePath` is the POSIX path in the generated project (".ejs" removed).
 */
async function listTemplateFiles(templateDir) {
  await assertDirectory(templateDir);
  const root = path.resolve(templateDir);
  const files = [];

  async function walk(dir) {
    const entries = (await fs.readdir(dir, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isSymbolicLink()) {
        log.warn(`Skipping symbolic link in templates: ${fullPath}`);
      } else if (entry.isDirectory()) {
        await walk(fullPath);
      } else if (entry.isFile()) {
        const relativePath = toPosix(path.relative(root, fullPath));
        const isTemplate = entry.name.endsWith(TEMPLATE_EXTENSION) && entry.name.length > TEMPLATE_EXTENSION.length;
        const outputRelativePath = isTemplate ? relativePath.slice(0, -TEMPLATE_EXTENSION.length) : relativePath;
        if (!isSafeRelativePath(outputRelativePath)) {
          throw new TemplateError(`Unsafe template path: ${relativePath}`, { relativePath }, ERROR_CODES.PATH_TRAVERSAL);
        }
        files.push({ sourcePath: fullPath, relativePath, outputRelativePath, isTemplate });
      }
    }
  }

  await walk(root);
  return files;
}

/** Render an EJS string. */
function renderString(templateString, context = {}, { filename } = {}) {
  try {
    return ejs.render(templateString, context, { filename, cache: false, rmWhitespace: false });
  } catch (err) {
    throw new TemplateError(`Failed to render template${filename ? ` ${filename}` : ""}: ${err.message}`,
      { file: filename, cause: err.message });
  }
}

/** Render one EJS file and return the text. */
async function renderTemplateFile(sourcePath, context = {}) {
  try {
    return await ejs.renderFile(sourcePath, context, { cache: false, rmWhitespace: false });
  } catch (err) {
    throw new TemplateError(`Failed to render template ${sourcePath}: ${err.message}`, { file: sourcePath, cause: err.message });
  }
}

/**
 * Render (".ejs") or copy (everything else) ONE template file into an output folder.
 * - The destination is checked with safeJoin (no path traversal).
 * - Existing files are never overwritten unless `overwrite: true`.
 *
 * @returns {Promise<string>} the absolute destination path
 */
async function renderFileInto({ sourcePath, isTemplate, outputRoot, outputRelativePath, context = {}, overwrite = false }) {
  const destination = safeJoin(outputRoot, outputRelativePath); // throws PathTraversalError
  await fs.ensureDir(path.dirname(destination));

  try {
    if (isTemplate) {
      const content = await renderTemplateFile(sourcePath, context);
      await fs.writeFile(destination, content, { encoding: "utf8", flag: overwrite ? "w" : "wx" });
    } else {
      await fs.copyFile(sourcePath, destination, overwrite ? 0 : fs.constants.COPYFILE_EXCL);
    }
  } catch (err) {
    if (err.code === "EEXIST") {
      throw new TemplateError(`Refusing to overwrite existing file: ${outputRelativePath}`, { outputRelativePath }, ERROR_CODES.OUTPUT_EXISTS);
    }
    throw err;
  }
  return destination;
}

/**
 * Render a whole template directory into a target directory.
 * Static files are copied unchanged, ".ejs" files are rendered, nested folders are preserved.
 *
 * @returns {Promise<{ files: string[], rendered: number, copied: number }>}
 */
async function renderDirectory(templateDir, targetDir, context = {}, { overwrite = false } = {}) {
  const files = await listTemplateFiles(templateDir);
  await fs.ensureDir(targetDir);

  const written = [];
  let rendered = 0;
  let copied = 0;
  for (const file of files) {
    await renderFileInto({ ...file, outputRoot: targetDir, context, overwrite });
    written.push(file.outputRelativePath);
    if (file.isTemplate) rendered += 1; else copied += 1;
  }
  return { files: written, rendered, copied };
}

module.exports = { listTemplateFiles, renderString, renderTemplateFile, renderFileInto, renderDirectory, TEMPLATE_EXTENSION };
