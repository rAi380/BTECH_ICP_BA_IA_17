# Security & Integrity Checklist

## Builder Platform (`server/src/`)
- **Helmet & CORS**: Configured via `helmet()` and `CLIENT_URL` origin whitelist.
- **Rate Limiting**: `express-rate-limit` applied on `/api/v1/auth/register` and `/api/v1/auth/login`.
- **Passwords & JWT**: Bcrypt password hashing (`passwordHash` `select: false`) and Bearer JWT verification (`protect`, `authorize('ADMIN')`).
- **Path Traversal Guard**: `safeTargetPath` ensures every template output path and merge target resolves strictly inside the temp working directory.
- **Zero `eval`**: Generated code is never executed on the builder server.
- **Temp Dir Cleanup**: `renderTemplates`, `generate`, and `streamZipToResponse` delete temp directories on error, finish, or client abort.

## Generated Stores (`server/src/templates/`)
- **Server-Side Pricing**: Cart totals and order line items compute prices via `Product.priceFor(variant)` from MongoDB, ignoring client-supplied prices.
- **Atomic Stock Reservation**: `createOrder` decrements stock with `stock: { $gte: qty }` and rolls back reserved stock if any later line fails.
- **Safe Regex Search**: `escapeRegex` sanitizes user search strings before constructing `$regex` queries.
- **Central Error Handling**: `ZodError`, `CastError`, duplicate keys (`11000`), and JWT errors return structured JSON without leaking stack traces.
