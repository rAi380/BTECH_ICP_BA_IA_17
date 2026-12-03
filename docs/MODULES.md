# Store Module Catalogue Reference

| Key | Category | Depends On | Configurable Options (Defaults) | Environment Keys |
| :--- | :--- | :--- | :--- | :--- |
| `auth` | `core` | `—` | `strategy`: `'jwt'` | `JWT_SECRET` (required), `JWT_EXPIRES_IN` |
| `products` | `catalog` | `—` | `variants`: `true`, `categories`: `true` | `—` |
| `cart` | `commerce` | `products`, `auth` | `—` | `—` |
| `orders` | `commerce` | `cart`, `products`, `auth` | `—` | `—` |
| `payments` | `commerce` | `orders` | `provider`: `'razorpay'` \| `'mock'` (`'razorpay'`) | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` (only when `provider === 'razorpay'`) |
| `admin` | `management` | `auth` | `—` | `—` |
| `reviews` | `engagement` | `products`, `auth` | `—` | `—` |

## Base Environment Keys
Every generated store also receives these base keys in `.env.example`:
- `PORT` (required) — Express API port (`5000`)
- `MONGO_URI` (required) — MongoDB connection URI (`mongodb://127.0.0.1:27017/<slug>`)
- `CLIENT_URL` (required) — Allowed frontend origin for CORS (`http://localhost:5173`)
