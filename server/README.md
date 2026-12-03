# PS-17 Autonomous E-commerce Builder — Backend Server (Member 4)

This directory contains the backend authentication, database models, admin seeding, authorization, validation, and saved build configuration CRUD APIs for **PS-17: Autonomous E-commerce Builder (Code Generator)**.

---

## What Member 4 Implemented

- **MongoDB Connection (`config/db.js`)**: Reusable Mongoose connection reading `MONGODB_URI` from environment variables with clear failure if missing.
- **Database Models (`models/User.js`, `models/Build.js`)**:
  - `User` model with `name`, lowercase unique `email`, `passwordHash` (excluded from queries and JSON responses), `role` (`user` | `admin`), and timestamps.
  - `Build` model for saved builder configurations (`user`, `name`, `currency`, `theme`, `modules`, `options`, and timestamps).
- **Authentication APIs (`/api/v1/auth`)**: Register, Login, Logout, and Me (`GET /api/v1/auth/me`) using `bcryptjs` password hashing and JWT access tokens.
- **Saved Build CRUD APIs (`/api/v1/builds`)**: Create, list own builds (with pagination), get by ID, update, delete, plus an admin-only endpoint (`GET /api/v1/builds`) to list all builds.
- **Middleware (`middleware/`)**:
  - JWT authentication (`protect`) and role-based authorization (`authorize`, `requireAdmin`).
  - Zod request validation (`validate`).
  - Central error handler and 404 handler with a consistent JSON response format.
- **Security**: `helmet`, `cors` configured via `CLIENT_URL`, and `express-rate-limit` on `/api/v1/auth`.
- **Admin Seed Script (`scripts/seedAdmin.js`)**: Idempotent script reading `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` from `.env`.

---

## Folder Structure

```text
server/
  config/
    db.js
  controllers/
    auth.controller.js
    build.controller.js
  middleware/
    auth.middleware.js
    error.middleware.js
    notFound.middleware.js
    validate.middleware.js
  models/
    Build.js
    User.js
  routes/
    auth.routes.js
    build.routes.js
  scripts/
    seedAdmin.js
  utils/
    ApiError.js
    asyncHandler.js
  .env.example
  .gitignore
  package.json
  README.md
  server.js
```

---

## Installation & Environment Setup

1. Navigate to the `server` directory and install dependencies:

   ```bash
   cd server
   npm install
   ```

2. Create a local `.env` file from `.env.example` (never commit `.env` to Git):

   ```bash
   cp .env.example .env
   ```

3. Fill in the values in `server/.env`:
   - `PORT`: Server port (default `5000`)
   - `NODE_ENV`: `development` or `production`
   - `MONGODB_URI`: Your MongoDB Atlas or local MongoDB connection string
   - `JWT_SECRET`: Strong random secret string for signing JWTs
   - `JWT_EXPIRES_IN`: Token lifetime (e.g., `7d`)
   - `CLIENT_URL`: Frontend origin allowed by CORS (e.g., `http://localhost:5173`)
   - `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`: Credentials used by the admin seed script

---

## Running the Server & Seeding Admin

- **Start the server**:

  ```bash
  npm start
  ```

- **Start in watch mode (Node 18.11+ / 24+)**:

  ```bash
  npm run dev
  ```

- **Seed the admin account**:

  ```bash
  npm run seed:admin
  ```

  The seed script checks whether `ADMIN_EMAIL` already exists in the database and skips creation if found, preventing duplicate admin accounts.

---

## API Response Format

- **Success**:

  ```json
  {
    "success": true,
    "data": {},
    "message": "..."
  }
  ```

- **Error**:

  ```json
  {
    "success": false,
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "..."
    }
  }
  ```

---

## Authentication Endpoints (`/api/v1/auth`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Public | Register a new user (`role` is always forced to `user`) |
| `POST` | `/api/v1/auth/login` | Public | Authenticate with email & password, returns JWT |
| `POST` | `/api/v1/auth/logout` | Public | Stateless JWT logout (see note below) |
| `GET` | `/api/v1/auth/me` | Protected | Return currently authenticated user's profile |

### Logout Behavior (Stateless JWT)

This API uses **stateless JWT authentication** without a server-side token blacklist or session store. Calling `POST /api/v1/auth/logout` returns `200 OK` instructing the client to discard the stored token. Until a token's `exp` timestamp expires, the token itself remains cryptographically valid if presented again.

---

## Saved Build Endpoints (`/api/v1/builds`)

All `/api/v1/builds` routes require `Authorization: Bearer <token>`.

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/builds` | User / Admin | Save a new build configuration (owner set from `req.user._id`) |
| `GET` | `/api/v1/builds/mine` | User / Admin | List builds owned by the authenticated user (`?page=1&limit=10`) |
| `GET` | `/api/v1/builds` | **Admin only** | List all builds across all users (`?page=1&limit=10`); returns `403` for normal users |
| `GET` | `/api/v1/builds/:id` | Owner / Admin | Get a single build; returns `404` if missing or owned by another user |
| `PATCH` | `/api/v1/builds/:id` | Owner / Admin | Update a build; returns `404` if missing or owned by another user |
| `DELETE` | `/api/v1/builds/:id` | Owner / Admin | Delete a build; returns `404` if missing or owned by another user |

### Admin Access Policy

- Normal users (`role: "user"`) can only view, update, and delete builds they own. Accessing another user's build returns `404` to avoid leaking resource existence.
- Admin users (`role: "admin"`) can access the admin-only `GET /api/v1/builds` endpoint to inspect all builds and can access any build by ID. Normal users calling `GET /api/v1/builds` receive `403 FORBIDDEN`.

---

## Testing with Postman

1. **Health Check**: `GET http://localhost:5000/api/v1/health`
2. **Register**: `POST http://localhost:5000/api/v1/auth/register`

   ```json
   {
     "name": "Aarav Sharma",
     "email": "aarav@example.com",
     "password": "Password123!"
   }
   ```

3. **Login**: `POST http://localhost:5000/api/v1/auth/login`

   ```json
   {
     "email": "aarav@example.com",
     "password": "Password123!"
   }
   ```

   Copy `data.token` from the response and set `Authorization: Bearer <token>` in Postman for protected routes.

4. **Create Build**: `POST http://localhost:5000/api/v1/builds`

   ```json
   {
     "name": "Bloom Boutique",
     "currency": "INR",
     "theme": {
       "primaryColor": "#6366F1",
       "logo": ""
     },
     "modules": ["products", "payments"],
     "options": {
       "products": {
         "categories": true
       },
       "payments": {
         "provider": "razorpay"
       }
     }
   }
   ```

5. **List My Builds**: `GET http://localhost:5000/api/v1/builds/mine?page=1&limit=10`
6. **Update Build**: `PATCH http://localhost:5000/api/v1/builds/<buildId>`

   ```json
   {
     "name": "Bloom Boutique v2",
     "modules": ["products", "payments", "orders"]
   }
   ```

7. **Delete Build**: `DELETE http://localhost:5000/api/v1/builds/<buildId>`

---

## Known Limitations

- **Stateless JWT Logout**: Tokens are not server-side revoked on logout; true revocation would require a Redis/MongoDB token blocklist or short-lived access tokens with refresh token rotation.
- **No Generator / Dependency Resolution**: Module dependency resolution and code generation are intentionally excluded and owned by other team members.
- **No Email Verification / Password Reset**: Out of scope for the current milestone.
