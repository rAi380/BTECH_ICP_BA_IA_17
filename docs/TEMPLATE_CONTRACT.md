# Store Template Authoring Contract

All store templates live under `server/src/templates/`:
- `base/**`: Always copied/rendered for every generated store.
- `modules/<key>/**`: Copied/rendered only when `<key>` is present in the topologically resolved module list.

## Rendering Rules
1. Files ending in `.ejs` are rendered with EJS and written without the `.ejs` extension.
2. If a rendered `.ejs` file is whitespace-only (`rendered.trim() === ''`), it is skipped (not written to disk and omitted from `fileTree`).
3. Every EJS file receives:
   - `store`: `{ name, slug, currency, theme: { primary, accent }, logoUrl? }`
   - `options`: `{ <moduleKey>: { ...defaults } }` for every resolved module
   - `modules`: resolved module keys in dependency order
   - `has(key)`: helper returning `true` if `key` is in `modules`

## `module.json.ejs` Manifest
Each template folder may include `module.json.ejs`, which renders to JSON:
```json
{
  "inject": {
    "server/src/index.js": {
      "// @imports": ["import xRoutes from './routes/x.routes.js';"],
      "// @mount-routes": ["app.use('/api/v1/x', xRoutes);"]
    }
  },
  "envKeys": [
    { "key": "EXAMPLE_KEY", "example": "placeholder", "comment": "Purpose", "required": true }
  ]
}
```
