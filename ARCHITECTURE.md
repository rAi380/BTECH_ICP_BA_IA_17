# Frontend Architecture

## Runtime Flow

```text
Browser
  |
  | React Router
  v
AuthContext -> JWT in ps17_auth_token
  |
  | Authorization: Bearer <token>
  v
Vite Client -> /api/v1
  |
  +-- Public: /auth/register, /auth/login, /modules
  +-- Protected: /auth/me, /builds, /resolve, /generate
  +-- Admin: /admin/modules
  v
Express Server -> MongoDB
  |
  v
Generator -> templates -> temp directory -> ZIP stream
```

## Frontend Screens

- `/` — public landing page and module showcase
- `/login`, `/register` — builder account authentication
- `/dashboard` — recent builds and builder entry points
- `/builds` — paginated saved builds with view, edit, duplicate, and delete actions
- `/builder` — five-step store configuration wizard
- `/builder/:buildId` — load an existing build into the wizard
- `/modules` — live catalogue loaded from the backend
- `/profile` — authenticated account details
- `/settings` — theme and API endpoint settings
- `/admin` — catalogue and generation stats for `ADMIN` users

## Builder State

The wizard keeps its current configuration in local component state:

1. Store name, currency, primary/accent theme, and optional logo
2. Directly selected modules
3. Module-specific JSON options
4. Live preview resolved by `POST /api/v1/resolve`
5. Save/update through `/builds`
6. Generate/download through `POST /api/v1/generate`

The backend remains the source of truth for:

- user and role authorization
- module dependencies and resolution
- option validation
- build persistence
- template rendering and ZIP generation
