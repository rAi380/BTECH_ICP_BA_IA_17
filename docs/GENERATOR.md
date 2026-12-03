# Generator Engine Architecture (`server/src/generator/`)

The generator converts a validated store blueprint into a formatted, runnable MERN codebase in 6 deterministic stages:

1. **Validate (`schemas/blueprint.schema.js`)**: Parses store basics (`name`, `currency`, `theme`, optional `logoUrl`), validates module options strictly via Zod, fills defaults, enforces the `products` business rule, and computes `store.slug`.
2. **Resolve (`generator/resolve.js`)**: Runs Kahn's topological sort with alphabetical tie-breaking across the dependency graph (`auth`, `products`, `cart`, `orders`, `payments`, `admin`, `reviews`) and computes `autoAdded` reasons. Rejects unknown keys and cycles via 3-color DFS.
3. **Render (`generator/render.js`)**: Copies `templates/base` then each resolved module in dependency order into a unique `os.tmpdir()` directory. `.ejs` files are rendered with `{ store, options, modules, has }`; blank renders are skipped; `module.json.ejs` manifests are parsed for `inject` and `envKeys`. All output paths pass `safeTargetPath` to block path traversal.
4. **Merge (`generator/merge.js`)**: Replaces line-based file-scoped markers (`// @imports`, `// @mount-routes`, `// @seed-imports`, `// @seed-run`, `// @providers`, `{/* @routes */}`, `{/* @nav-links */}`) preserving indentation, and strips unused markers.
5. **Env & Format (`envBuilder.js`, `format.js`)**: Deduplicates `envKeys` to write `.env.example` (placeholders only) and runs Prettier (`singleQuote: true`, `printWidth: 100`) across `.js`, `.jsx`, `.json`, `.css`, `.html`.
6. **Zip Stream (`zip.js`)**: Streams `<slug>/` directly to the HTTP response via `ZipArchive` without buffering the whole zip in memory, deleting the temp directory on `finish`, `error`, or client `close`.
