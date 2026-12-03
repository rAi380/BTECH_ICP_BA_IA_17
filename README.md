# ForgeCart — Autonomous E-commerce Builder (PS 17)

Configure store basics, select modules with automatic topological dependency resolution, customize per-module options, preview the live file tree & `.env.example`, and download a runnable MERN store as a streamed `.zip`.

## Tech Stack
- **Builder Frontend:** React 18, Vite, Tailwind CSS, Zustand, React Router, Axios, Lucide Icons
- **Builder Backend & Generator:** Node.js 20+ (ESM), Express, Mongoose, Zod, EJS, fs-extra, archiver, Prettier, Helmet, CORS, Express Rate Limit

## Modules & Dependencies
| Module | Depends On | Options | Generates |
| :--- | :--- | :--- | :--- |
| `auth` | — | `strategy` (`jwt`) | User model, JWT auth routes/middleware, Login & Register UI |
| `products` | — | `variants` (bool), `categories` (bool) | Product & Category models, catalog APIs, Home & ProductDetail UI |
| `cart` | `products`, `auth` | — | Cart model, server-priced cart APIs, CartContext & Cart UI |
| `orders` | `cart`, `products`, `auth` | — | Order model, atomic stock reservation APIs, Checkout & Orders UI |
| `payments` | `orders` | `provider` (`razorpay` \| `mock`) | Payment create/verify APIs (HMAC-SHA256 or mock) |
| `admin` | `auth` | — | Admin stats API & AdminDashboard UI |
| `reviews` | `products`, `auth` | — | Review model, 409 duplicate guard, rating aggregation |

## Local Setup
1. Copy `.env.example` to `.env` (at repo root or inside `server/`):
   ```bash
   cp .env.example .env
   ```
2. Install & seed the builder server:
   ```bash
   cd server
   npm install
   npm run seed
   npm run dev
   ```
3. Install & start the builder client:
   ```bash
   cd ../client
   npm install
   npm run dev
   ```

## Test Credentials (Builder App & Generated Store)
- **Admin:** `admin@demo.com` / `Admin@123` (`ADMIN`)
- **User:** `user@demo.com` / `User@123` (`USER`)

## Generator Verification Scripts
```bash
node server/scripts/test-resolve.mjs
node server/scripts/test-blueprint.mjs
node server/scripts/test-generate.mjs
```
