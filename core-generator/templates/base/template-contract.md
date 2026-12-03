# Template Contract (Member 1 -> Member 2)

This document tells Member 2 exactly how to deliver the real MERN templates so that
the core generator can consume them **without code changes**.

> **Two separate things must be delivered for every module**
> 1. **Template files** - the MERN source code, placed in a template folder (this document, sections 1-4).
> 2. **Metadata** - one entry per module in `src/catalogue/moduleRegistry.js` (sections 5-9).
>
> The registry is the single source of truth for metadata. Do **not** add a second
> metadata file inside the template folders.

---

## 1. Template root and directory structure

A *template root* is any folder with this shape:

```
<templates-root>/
├── base/                         # ALWAYS copied (project skeleton)
│   ├── package.json.ejs          # REQUIRED - the generator merges module dependencies into it
│   ├── README.md.ejs
│   ├── server/index.js.ejs       # Express entry point (calls registerRoutes(app), see section 6)
│   └── client/...                # Vite + React skeleton
└── modules/
    ├── auth/                     # copied only when "auth" is in the resolved modules
    │   ├── server/...
    │   └── client/...
    ├── products/
    ├── cart/
    ├── orders/
    ├── payments/
    ├── admin/
    ├── reviews/
    └── wishlist/
```

* The generator finds the template root through `TEMPLATES_ROOT` in `.env`
  (or the `templatesRoot` option of `generateProject`).
* **Fixtures** live in `templates/fixtures/` and only demonstrate the contract.
  Member 2 should create a sibling folder, for example `templates/mern/`, with the same
  shape, and set `TEMPLATES_ROOT=./templates/mern`.
* `templates/base/` (this folder) only holds this document. It is **not** a template root.
* A module's folder is `templatePath` from the registry (default `modules/<id>`).
  Every module folder is mirrored into the **root of the generated project**:
  `modules/auth/server/routes/auth.routes.js.ejs` becomes `server/routes/auth.routes.js`.

## 2. Required files

| Where | Required file | Why |
|---|---|---|
| `base/` | `package.json.ejs` | The generator merges module dependencies into the rendered file. It must render to valid JSON. If it is missing, a minimal `package.json` is created and a warning is returned. |
| every module folder | at least the files named in that module's `backendRoutes[].routeFile` and `frontendRoutes[].file` (with `.ejs` added if they are templates) | The generated route registration files `require` / `import` these paths. A missing file breaks the generated app, not the generator. |
| every module folder | must exist (even if only a `.gitkeep`) | A missing folder is a `TEMPLATE_NOT_FOUND` error. |

Do **not** put these files in any template - they are generated:

| Generated path | Created by |
|---|---|
| `server/routes/index.js` | route merger (exports `routes` and `registerRoutes(app)`) |
| `client/src/config/routes.js` | route merger (exports `appRoutes`) |
| `client/src/config/navigation.js` | navigation merger (exports `navigation`) |
| `.env.example` | assembler (built from `envKeys`) |
| `package.json` in a **module** | never allowed - declare dependencies in the registry |

Shipping one of these is reported as `RESERVED_OUTPUT_PATH` and nothing is generated.

## 3. EJS naming convention

* A file ending in **`.ejs`** is rendered; the `.ejs` suffix is removed:
  `package.json.ejs` -> `package.json`, `Login.jsx.ejs` -> `Login.jsx`.
* Every other file is copied byte-for-byte (images, fonts, `.gitignore`, ...).
* Dotfiles are supported (`.gitignore` is copied as-is).
* Folders are copied recursively. Symbolic links are ignored.
* **Use `<%- ... %>` (raw output) in code files.** `<%= ... %>` HTML-escapes its value
  (`&` becomes `&amp;`), which corrupts JS, JSON and Markdown.
* To put a value inside JS or JSON safely use `<%- JSON.stringify(value) %>`.
  Inside JSX text, write `{<%- JSON.stringify(storeName) %>}`.
* To keep a literal `<%` in a file, write `<%%`.
* Include other templates with `<%- include("relative/partial.ejs") %>` (path relative to the file).

### Variables available in every template

| Variable | Type | Example |
|---|---|---|
| `storeName`, `storeSlug`, `description`, `currency`, `theme` | string | `"Bloom Boutique"`, `"bloom-boutique"`, `"INR"`, `"dark"` |
| `selectedModules` | string[] | modules the user picked |
| `resolvedModules` | string[] | selected + dependencies, dependency-first |
| `autoAdded` | string[] | resolved but not selected |
| `modules` | object | `modules.payments === true` when included |
| `hasModule(id)` | function | `<% if (hasModule("wishlist")) { %>...<% } %>` |
| `options` | object | `options.payments.provider`, `options.payments.mode` (defaults already applied) |
| `moduleMeta` | array | `[{ id, name, description, version }]` |
| `envVariables` / `envKeys` | array | `[{ key, value, modules }]` / `["PORT", ...]` |
| `project` | object | `{ name, slug, version, generatedAt, generator: { name, version } }` |
| `currentModule` | object or `null` | inside a module folder: `{ id, name, version, options, envKeys }`; in `base/` it is `null` |

Guard optional modules: `options.payments` only exists when `payments` is in `resolvedModules`;
use `hasModule("payments")` first.

## 4. How the generator consumes templates

1. Validate the configuration, resolve dependencies, build the context.
2. List the files of `base/` and of **only** the resolved modules (`templatePath`).
3. Detect output path conflicts (section 8). **Nothing is written if there is a conflict.**
4. Render/copy `base/` first, then every module in dependency order.
5. Generate route files, navigation, `.env.example`, and merge `package.json` dependencies.
6. The finished project is zipped.

## 5. Module metadata format (registry entry)

```js
{
  id: "payments",                      // lowercase letters, digits, - or _
  name: "Payments",
  description: "Payment processing functionality",
  version: "1.0.0",                    // semver
  dependsOn: ["auth", "orders"],       // other module IDs
  options: { provider: ["razorpay"], mode: ["test", "live"] },  // first value = default
  envKeys: ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET"],          // UPPER_SNAKE_CASE
  templatePath: "modules/payments",    // relative to the template root
  backendRoutes: [ ... ],              // section 6
  frontendRoutes: [ ... ],             // section 6
  navigationItems: [ ... ],            // section 7
  dependencies: [ ... ],               // section 9
  // optional:
  conflictsWith: [],                   // module IDs that cannot be combined with this one
  conflictingOptions: []               // option rules, see ARCHITECTURE.md
}
```

The schema in `src/catalogue/moduleSchema.js` checks every field when the registry loads.

## 6. Route registration format

**Backend** (Express):

```js
backendRoutes: [
  { mountPath: "/api/payments",
    routeFile: "server/routes/payments.routes.js",   // path in the GENERATED project
    variableName: "paymentRoutes" }                  // unique JS identifier
]
```

* The file must `module.exports` an Express `Router` (CommonJS).
* The generator writes `server/routes/index.js`:

  ```js
  const paymentRoutes = require("./payments.routes");
  const routes = [{ module: "payments", mountPath: "/api/payments", router: paymentRoutes }];
  function registerRoutes(app) { routes.forEach(({ mountPath, router }) => app.use(mountPath, router)); }
  module.exports = { routes, registerRoutes };
  ```
* **Member 2's `base/server/index.js.ejs` must call it:**
  `const { registerRoutes } = require("./routes"); registerRoutes(app);`
* `mountPath` and `variableName` must be unique across all modules.

**Frontend** (React, ES modules):

```js
frontendRoutes: [
  { path: "/checkout", component: "Checkout", file: "client/src/pages/Checkout.jsx" }
]
```

* The file must have a **default export** (the component).
* The generator writes `client/src/config/routes.js` with `import Checkout from "../pages/Checkout.jsx"`
  and exports `appRoutes = [{ module, path, component }]`, which `App.jsx` can map to `<Route>` elements.
* `path` and `component` must be unique across modules.

## 7. Navigation registration format

```js
navigationItems: [
  { id: "orders-list",        // unique across all modules
    label: "My Orders",
    path: "/orders",
    order: 30,                // optional, default 100; lower = earlier
    requiresAuth: true,       // optional, default false
    adminOnly: false }        // optional, default false
]
```

The generator writes `client/src/config/navigation.js` (`export const navigation = [...]`, sorted by
`order`, then `label`). The navbar component in `base/` should import and render it.
Modules without a menu entry use `navigationItems: []`.

## 8. File conflicts

* **A conflict is two sources (base or modules) producing the same output path.**
  The comparison is case-insensitive (`Readme.md` and `README.md` collide on Windows/macOS).
* The generator stops with `OUTPUT_PATH_CONFLICT` and lists both owners, e.g.
  `Both "auth" and "products" produce "client/src/utils/api.js".`
* There is no merging of duplicate files. To share code, put it in **one** place:
  * shared code used by several modules -> put it in `base/`, **or**
  * in the module that every other user depends on (for example `auth`).
* Give files module-specific names or folders (`server/models/Order.js`, not `server/models/index.js`
  in two modules).
* Modules that must never be combined declare `conflictsWith: ["other-id"]` in the registry.

## 9. Dependency declaration format

Declare npm packages **in the registry**, not in a module `package.json`:

```js
dependencies: [
  { name: "razorpay", version: "^2.9.2" },
  { name: "nodemon", version: "^3.1.0", dev: true }      // goes to devDependencies
]
```

* They are merged into `base/package.json.ejs` (one `package.json` for the whole project).
* The same package from several sources is added once. Overlapping ranges resolve to the higher one
  (`^4.18.0` + `^4.19.2` -> `^4.19.2`).
* Ranges that cannot both be satisfied (`^3` vs `^4`) stop generation with
  `INCOMPATIBLE_DEPENDENCY_VERSIONS` and name the sources.
* If the project uses separate `client/` and `server/` packages, tell Member 1: the merger currently
  targets the single root `package.json`.

## 10. Environment variable declaration format

```js
envKeys: ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET"]    // names only, UPPER_SNAKE_CASE
```

* The generator writes `.env.example` with these names (empty values) plus `NODE_ENV`, `PORT`, `MONGODB_URI`.
* A key used by several modules appears once.
* Read them in code as `process.env.RAZORPAY_KEY_ID`. Never put real secrets in templates.
* In templates, `currentModule.envKeys` and `envKeys` give you the names.

## 11. Module options

```js
options: { provider: ["razorpay"], mode: ["test", "live"] }
```

The user chooses `options: { payments: { mode: "live" } }`. Invalid names or values are rejected before
any file is written. Templates read the result as `options.payments.mode` (defaults applied).

## 12. Checklist for Member 2

- [ ] Template root has `base/package.json.ejs` and `modules/<id>/` for all eight modules.
- [ ] Every `routeFile` / `file` listed in the registry exists in the module folder.
- [ ] Code files use `<%- %>`, never `<%= %>`.
- [ ] `base/server/index.js.ejs` calls `registerRoutes(app)`; the navbar reads `navigation.js`.
- [ ] No module ships `package.json`, `.env.example`, `server/routes/index.js`, `client/src/config/routes.js` or `client/src/config/navigation.js`.
- [ ] No two modules produce the same file path.
- [ ] Registry entries are updated; run `npm test` (the registry schema check runs on load).
- [ ] Try it: `TEMPLATES_ROOT=./templates/mern npm run example`.

## 13. Working example

`templates/fixtures/` follows this contract end to end (base + eight tiny modules). Compare with it
when in doubt, for example `modules/payments/server/payments.config.js.ejs` shows options and env keys.
