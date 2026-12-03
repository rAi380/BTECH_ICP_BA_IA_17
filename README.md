# ForgeCart — PS 17 | Autonomous E-commerce Builder

## Team
| Name | Roll No. | GitHub | Primary responsibility |
| :--- | :--- | :--- | :--- |
| Rishabh Rai | — | `@rAi380` | Generator engine, module catalogue, templates & builder integration |

## Live Links
- Frontend: `http://localhost:5173` (local)
- Backend : `http://localhost:5000/api/v1` (local)
- Demo video: Add unlisted YouTube / Drive link before final submission

## Tech Stack
- **Frontend:** React 18, Vite, Tailwind CSS, Zustand, React Router, Axios, Lucide React
- **Backend & Generator:** Node.js 20+ (ESM), Express, MongoDB, Mongoose, Zod, EJS, fs-extra, archiver (`ZipArchive`), Prettier, Helmet, CORS, Express Rate Limit, bcryptjs, jsonwebtoken

## Features
- [x] `AUTH-1` Builder user registration/login, protected routes, seeded admin & demo user
- [x] `MOD-1` 7-module catalogue (`auth`, `products`, `cart`, `orders`, `payments`, `admin`, `reviews`)
- [x] `MOD-2` Transitive, cycle-safe topological dependency resolution with `autoAdded` reasons
- [x] `WIZ-1` 4-step Builder Wizard (Basics → Modules → Options → Review) with validation
- [x] `WIZ-2` Live collapsible file-tree & `.env.example` preview panel
- [x] `GEN-1` Complete runnable MERN store generation (`client/` + `server/` + models + routes + UI)
- [x] `GEN-2` Cross-module relations (`Order` refs `Product` & `User`, checkout wired to `Payments`)
- [x] `GEN-3` Deduplicated `.env.example` with comments and required/optional flags
- [x] `GEN-4` Generated `README.md` + per-module seed scripts
- [x] `ZIP-1` Streamed `.zip` download with automatic temp-dir cleanup
- [x] `OPT-1` Per-module options (`variants`, `categories`, `payments.provider` razorpay/mock) change generated output
- [x] `SAVE-1` Save, load, duplicate, delete, and regenerate builds per user
- [x] `QUAL-1` Prettier pass over all generated `.js`, `.jsx`, `.json`, `.css`, `.html` files
- [x] `THEME-1` Store theme (`primary`, `accent`, `name`, `logoUrl`) injected into generated storefront
- [ ] `PREV-1` In-browser WebContainer sandbox preview (P2 bonus)
- [ ] `DEPLOY-1` One-click GitHub push (P2 bonus)

## Architecture
The builder React app (`client/`) sends store basics, selected modules, and per-module options to the Express API (`server/src/`). On preview (`POST /api/v1/resolve` or `/builds/:id/resolve`), the generator runs Zod validation, topological dependency resolution (`resolve.js`), and an in-memory template dry run (`previewTemplates`) to return `resolved`, `autoAdded`, `envKeys`, and `fileTree`. On generation (`POST /api/v1/generate`), it renders `server/src/templates/base` and `templates/modules/<key>` via EJS into a temp directory, performs line-based marker injection (`merge.js`), builds `.env.example` (`envBuilder.js`), formats output with Prettier (`format.js`), and streams `<slug>.zip` directly via `archiver` (`zip.js`) before deleting the temp directory.

## Local Setup
1. Clone the repository and configure environment files:
   ```bash
   cp .env.example .env
   cp client/.env.example client/.env
   ```
2. Install dependencies, seed the builder database, and start the builder backend:
   ```bash
   cd server
   npm install
   npm run seed:builder
   npm run dev:builder
   ```
3. Install dependencies and start the builder frontend:
   ```bash
   cd ../client
   npm install
   npm run dev
   ```
4. Run generator & edge-case tests:
   ```bash
   node server/scripts/test-resolve.mjs
   node server/scripts/test-blueprint.mjs
   node server/scripts/test-generate.mjs
   node server/scripts/test-edge-cases.mjs
   ```

## Test Credentials
- **Admin:** `admin@demo.com` / `Admin@123` (role: `ADMIN`)
- **User:** `user@demo.com` / `User@123` (role: `USER`)

## API Documentation
Base URL: `/api/v1`

| Method | Endpoint | Access | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/register`, `/auth/login`, `GET /auth/me` | Public / User | Builder user accounts & JWT auth |
| `GET` | `/modules` | Public | Module catalogue with dependencies & options |
| `POST` | `/builds` | User | Save a build configuration |
| `GET` | `/builds/mine` | User | Paginated list of saved builds (`?page&limit&sort&search`) |
| `GET` / `PATCH` / `DELETE` | `/builds/:id` | User | Load, update, or delete a saved build |
| `POST` | `/builds/:id/duplicate` | User | Duplicate a saved build |
| `POST` | `/builds/:id/resolve`, `/resolve` | User / Public | Dry-run dependency resolution + file tree + `.env` keys |
| `POST` | `/generate` | User | Stream generated `<slug>.zip` (or return download token with `mode: "token"`) |
| `GET` | `/download/:token` | User | Download zip generated via token mode |
| `GET` / `POST` / `PATCH` | `/admin/modules` | Admin | Manage module catalogue & view generation stats |

## Known Limitations
- In-browser WebContainer live preview (`PREV-1`) and one-click GitHub repo push (`DEPLOY-1`) are P2 bonus items not implemented.
- Optional modules beyond the 7 implemented (`coupons`, `wishlist`, `search & filter`) are not included in the catalogue; the core 7 modules (`auth`, `products`, `cart`, `orders`, `payments`, `admin`, `reviews`) are fully implemented and wired end-to-end.
