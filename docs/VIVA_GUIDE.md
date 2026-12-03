# Viva Quick-Reference Guide (PS 17)

## Key Design Decisions You Can Explain

1. **Why Kahn's Topological Sort with Alphabetical Tie-Breaking?**
   - Dependencies (`auth`, `products` before `cart`, `cart` before `orders`, `orders` before `payments`) must be mounted and seeded in order. Sorting ready nodes alphabetically ensures any permutation of `modules[]` produces the exact same file order and code.
2. **Why 3-Color DFS in `validateCatalogue`?**
   - Tracks `UNVISITED (0)`, `VISITING (1)`, and `VISITED (2)` nodes so back-edges immediately surface the exact cycle path (e.g., `a -> b -> c -> a`) before any template renders.
3. **How Optional Files Disappear (`Category.js`, `category.routes.js`)?**
   - EJS renders the file with `{ store, options, modules, has }`. When `rendered.trim() === ''`, `render.js` skips writing the file and omits it from `previewTemplates` too.
4. **How Cross-Cutting Wiring Avoids AST Fragility?**
   - Base templates expose comment markers (`// @imports`, `// @mount-routes`, `// @providers`, `{/* @routes */}`). `merge.js` replaces each marker line with all resolved module lines (preserving indentation) and deletes unused markers.
5. **How Prices, Stock, and Roles Stay Tamper-Proof?**
   - Generated stores compute line prices via `Product.priceFor(variant)` on the server, decrement stock atomically (`$gte: qty` + rollback on failure), and force `role: 'USER'` on public registration.
6. **How Zip Streaming Avoids Memory Exhaustion & Temp-Dir Leaks?**
   - `ZipArchive` pipes directly into the Express response (`res`) and registers cleanup handlers on `res.finish`, `res.close` (client abort), and `archive.error`.
