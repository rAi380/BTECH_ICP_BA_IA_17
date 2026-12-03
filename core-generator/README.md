# core-generator - Member 1: Core Technical Logic

Reusable, independently testable Node.js module for the **Autonomous E-commerce Builder (PS-17)**.
It turns a store configuration into a ZIP file with a generated project:

```
configuration -> validate -> resolve dependencies -> render templates -> merge routes/nav/package.json -> ZIP
```

It has **no** Express, MongoDB, authentication or frontend code. The backend team (Member 3/4)
calls its functions; Member 2 supplies the real MERN templates through the
[template contract](templates/base/template-contract.md).

## Quick start

```bash
npm install
npm test            # 196 automated tests
npm run example     # generates output/bloom-boutique.zip from examples/payments-config.json
```

Requires Node.js 18 or newer. Dependencies: `ejs`, `archiver`, `fs-extra`, `dotenv`, `semver`
(only used to compare npm version ranges) and `jest` for tests.

## Public API (`require("./src")`)

| Function | Returns |
|---|---|
| `getModules()` | array of the eight module definitions (copies) |
| `resolveDependencies(selectedModules)` | `{ success, selectedModules, resolvedModules, autoAdded, dependencyGraph, explanations, errors }` |
| `validateConfiguration(configuration)` | `{ valid, errors, warnings, configuration }` (normalized copy) |
| `detectCycles(moduleRegistry)` | `{ hasCycle, cycles }`, for example `[["A","B","C","A"]]` |
| `generateProject(configuration, options?)` | `{ success, stage, errors, warnings, project, workspaceDir, projectDir }` |
| `generateZip(projectDir, zipPath, options?)` | `Promise<{ zipPath, bytes, entryCount }>` |
| `streamZip(projectDir, writable, options?)` | `Promise<{ bytes, entryCount }>` |
| `cleanupWorkspace(dir)` | deletes a workspace created by `generateProject` |
| `generateProjectZip(configuration, zipPath)` | generate + zip + cleanup in one call |

Validation and generation **return** structured errors (`{ code, message, field?, ... }`) instead of
throwing. `generateZip` / `streamZip` return promises that reject with a `ZipError`.

### Configuration

```json
{
  "storeName": "Bloom Boutique",
  "description": "Online fashion store",
  "currency": "INR",
  "theme": "dark",
  "selectedModules": ["products", "cart", "orders", "payments"],
  "options": { "payments": { "provider": "razorpay", "mode": "test" } }
}
```

Required: `storeName`, `currency` (3 letters), `selectedModules` (known IDs, at least one).
Optional: `description`, `theme` (`light` | `dark`, default `light`), `options`.

### Dependency resolution

```js
core.resolveDependencies(["payments"]);
// resolvedModules: ["auth", "products", "cart", "orders", "payments"]
// autoAdded:       ["auth", "products", "cart", "orders"]
// explanations:    [{ module: "auth", requiredBy: "payments", message: "auth is required by payments." },
//                   { module: "cart", requiredBy: "orders",   chain: ["payments","orders","cart"], ... }, ...]
```

### Generating and downloading

```js
const result = await core.generateProject(config);
if (!result.success) return res.status(400).json({ errors: result.errors });

// Option A - save to disk (workspace is deleted afterwards)
await core.generateZip(result.projectDir, "output/store.zip", { cleanupWorkspace: result.workspaceDir });

// Option B - stream to the browser (future Express route)
res.setHeader("Content-Type", "application/zip");
res.setHeader("Content-Disposition", 'attachment; filename="store.zip"');
await core.streamZip(result.projectDir, res, { cleanupWorkspace: result.workspaceDir });
```

If the response was already started and `streamZip` rejects, end or destroy the response yourself.

`result.project` contains the metadata for the UI: resolved modules, explanations, file list,
env keys, routes, navigation and dependencies that were added.

## Configuration (`.env`)

See [.env.example](.env.example): `TEMPLATES_ROOT`, `WORKSPACE_ROOT`, `OUTPUT_DIR`,
`WORKSPACE_MAX_AGE_MS`, `LOG_LEVEL`. Relative paths are resolved from this folder.

## Project layout

See [ARCHITECTURE.md](ARCHITECTURE.md) for the design, data flow and safety rules.

```
src/catalogue   module registry + schema          src/assembler   file assembly, route/nav/dependency mergers
src/resolver    dependencies, cycles, conflicts   src/zip         workspaces + ZIP generation/streaming
src/renderer    EJS engine + context builder      src/validators  configuration validation
templates/      contract for Member 2 + fixtures  tests/          Jest tests
```

## Testing

`npm test` runs everything. `npm run test:coverage` adds a coverage report.
Tests use temporary folders only; they never touch `output/`.

## Integration notes

* **Member 2**: read `templates/base/template-contract.md`, add templates and update registry metadata.
* **Member 3/4 (backend)**: wrap `generateProject`, `streamZip` and `cleanupWorkspace` in an Express route;
  call `new WorkspaceManager().cleanupStale()` occasionally to remove workspaces left by crashes.
* Adding a module = one registry entry + one template folder. No other code changes.
