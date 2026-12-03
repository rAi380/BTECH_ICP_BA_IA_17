# PROMPTS.md

Key prompts used while building **ForgeCart — Autonomous E-commerce Builder (PS 17)**:

1. **Catalogue & Topological Dependency Resolver**
   - Prompted `server/src/catalogue/modules.js` (pure data catalogue for `auth`, `products`, `cart`, `orders`, `payments`, `admin`, `reviews`) and `server/src/generator/resolve.js` (transitive Kahn topological sort, alphabetical tie-breaking, cycle detection, `autoAdded` reasons).
2. **Blueprint Zod Validation Schema**
   - Prompted `server/src/schemas/blueprint.schema.js` to validate store basics, strict per-module options with defaults, slug computation, and the `products` business rule.
3. **Template Renderer, Marker Merger, Env Builder, Prettier & Zip Streamer**
   - Prompted `render.js`, `merge.js`, `envBuilder.js`, `format.js`, `zip.js`, and `generator/index.js` with path-traversal protection and temp-dir cleanup on finish/error/abort.
4. **Builder Backend API & Seed**
   - Prompted Express ESM server (`auth`, `modules`, `builds`, `generate`, `admin/modules` routes), Mongoose models (`User`, `Module`, `Build`, `Generation`), and `scripts/seed.js`.
5. **Store Backend & Frontend EJS Templates**
   - Prompted `server/src/templates/base` and `server/src/templates/modules/<key>` so generated MERN stores support conditional variants, categories, Razorpay/mock payments, reviews, and admin stats.
6. **Dark Dev-Tool Builder Frontend**
   - Prompted React + Tailwind + Zustand builder UI (`/`, `/login`, `/signup`, `/dashboard`, `/build`, `/build/review`, `/admin`) with live `FileTree` and `.env` key previews.
