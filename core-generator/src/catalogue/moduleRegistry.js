"use strict";

/**
 * THE single source of truth for module metadata.
 * Member 2 supplies templates; the metadata that describes them lives here
 * (see templates/base/template-contract.md).
 *
 * Conventions used by the generator:
 *  - options: first value of each list is the default.
 *  - backendRoutes[]    : { mountPath, routeFile, variableName }
 *  - frontendRoutes[]   : { path, component, file }
 *  - navigationItems[]  : { id, label, path, order?, requiresAuth?, adminOnly? }
 *  - dependencies[]     : { name, version, dev? }   (merged into package.json)
 *  - conflictsWith[]    : (optional) module IDs that cannot be combined with this one
 *  - conflictingOptions : (optional) [{ when: {opt: value}, forbids: {opt: [values]}, message? }]
 */
const { assertValidModuleDefinition } = require("./moduleSchema");
const { ValidationError, ERROR_CODES } = require("../utils/errors");
const { deepFreeze, clone, hasOwn } = require("../utils/helpers");

const MODULE_DEFINITIONS = [
  {
    id: "auth",
    name: "Authentication",
    description: "User registration, login and token based sessions",
    version: "1.0.0",
    dependsOn: [],
    options: { strategy: ["jwt"] },
    envKeys: ["JWT_SECRET", "JWT_EXPIRES_IN"],
    templatePath: "modules/auth",
    backendRoutes: [{ mountPath: "/api/auth", routeFile: "server/routes/auth.routes.js", variableName: "authRoutes" }],
    frontendRoutes: [{ path: "/login", component: "Login", file: "client/src/pages/Login.jsx" }],
    navigationItems: [{ id: "auth-login", label: "Login", path: "/login", order: 100 }],
    dependencies: [
      { name: "bcryptjs", version: "^2.4.3" },
      { name: "jsonwebtoken", version: "^9.0.2" },
    ],
  },
  {
    id: "products",
    name: "Products",
    description: "Product catalogue with listing and detail pages",
    version: "1.0.0",
    dependsOn: [],
    options: {},
    envKeys: [],
    templatePath: "modules/products",
    backendRoutes: [{ mountPath: "/api/products", routeFile: "server/routes/products.routes.js", variableName: "productRoutes" }],
    frontendRoutes: [{ path: "/products", component: "ProductList", file: "client/src/pages/ProductList.jsx" }],
    navigationItems: [{ id: "products-list", label: "Products", path: "/products", order: 10 }],
    dependencies: [],
  },
  {
    id: "cart",
    name: "Cart",
    description: "Shopping cart for signed-in customers",
    version: "1.0.0",
    dependsOn: ["auth", "products"],
    options: {},
    envKeys: [],
    templatePath: "modules/cart",
    backendRoutes: [{ mountPath: "/api/cart", routeFile: "server/routes/cart.routes.js", variableName: "cartRoutes" }],
    frontendRoutes: [{ path: "/cart", component: "CartPage", file: "client/src/pages/CartPage.jsx" }],
    navigationItems: [{ id: "cart-view", label: "Cart", path: "/cart", order: 20, requiresAuth: true }],
    dependencies: [],
  },
  {
    id: "orders",
    name: "Orders",
    description: "Order placement and order history",
    version: "1.0.0",
    dependsOn: ["auth", "cart"],
    options: {},
    envKeys: [],
    templatePath: "modules/orders",
    backendRoutes: [{ mountPath: "/api/orders", routeFile: "server/routes/orders.routes.js", variableName: "orderRoutes" }],
    frontendRoutes: [{ path: "/orders", component: "OrderList", file: "client/src/pages/OrderList.jsx" }],
    navigationItems: [{ id: "orders-list", label: "My Orders", path: "/orders", order: 30, requiresAuth: true }],
    dependencies: [],
  },
  {
    id: "payments",
    name: "Payments",
    description: "Payment processing functionality",
    version: "1.0.0",
    dependsOn: ["auth", "orders"],
    options: { provider: ["razorpay"], mode: ["test", "live"] },
    envKeys: ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET"],
    templatePath: "modules/payments",
    backendRoutes: [{ mountPath: "/api/payments", routeFile: "server/routes/payments.routes.js", variableName: "paymentRoutes" }],
    frontendRoutes: [{ path: "/checkout", component: "Checkout", file: "client/src/pages/Checkout.jsx" }],
    navigationItems: [],
    dependencies: [{ name: "razorpay", version: "^2.9.2" }],
  },
  {
    id: "admin",
    name: "Admin Dashboard",
    description: "Dashboard for store owners to manage the shop",
    version: "1.0.0",
    dependsOn: ["auth"],
    options: {},
    envKeys: [],
    templatePath: "modules/admin",
    backendRoutes: [{ mountPath: "/api/admin", routeFile: "server/routes/admin.routes.js", variableName: "adminRoutes" }],
    frontendRoutes: [{ path: "/admin", component: "AdminDashboard", file: "client/src/pages/AdminDashboard.jsx" }],
    navigationItems: [{ id: "admin-dashboard", label: "Admin", path: "/admin", order: 90, adminOnly: true }],
    dependencies: [],
  },
  {
    id: "reviews",
    name: "Reviews",
    description: "Customer ratings and reviews for products",
    version: "1.0.0",
    dependsOn: ["auth", "products"],
    options: { moderation: ["auto", "manual"] },
    envKeys: [],
    templatePath: "modules/reviews",
    backendRoutes: [{ mountPath: "/api/reviews", routeFile: "server/routes/reviews.routes.js", variableName: "reviewRoutes" }],
    frontendRoutes: [{ path: "/reviews", component: "ReviewList", file: "client/src/pages/ReviewList.jsx" }],
    navigationItems: [],
    dependencies: [],
  },
  {
    id: "wishlist",
    name: "Wishlist",
    description: "Save products to buy later",
    version: "1.0.0",
    dependsOn: ["auth", "products"],
    options: {},
    envKeys: [],
    templatePath: "modules/wishlist",
    backendRoutes: [{ mountPath: "/api/wishlist", routeFile: "server/routes/wishlist.routes.js", variableName: "wishlistRoutes" }],
    frontendRoutes: [{ path: "/wishlist", component: "WishlistPage", file: "client/src/pages/WishlistPage.jsx" }],
    navigationItems: [{ id: "wishlist-view", label: "Wishlist", path: "/wishlist", order: 40, requiresAuth: true }],
    dependencies: [],
  },
];

// ---- Build the frozen registry (fails fast if a definition is broken) ----
const REGISTRY = Object.create(null);
for (const def of MODULE_DEFINITIONS) {
  assertValidModuleDefinition(def);
  if (hasOwn(REGISTRY, def.id)) {
    throw new ValidationError(`Duplicate module definition: ${def.id}`, { moduleId: def.id }, ERROR_CODES.DUPLICATE_MODULE);
  }
  REGISTRY[def.id] = def;
}
deepFreeze(REGISTRY);

/** All module definitions as a fresh array (safe to modify). */
function getModules() {
  return Object.keys(REGISTRY).map((id) => clone(REGISTRY[id]));
}

/** One module definition (copy) or null when the ID is unknown. */
function getModule(id) {
  return typeof id === "string" && hasOwn(REGISTRY, id) ? clone(REGISTRY[id]) : null;
}

function hasModule(id) {
  return typeof id === "string" && hasOwn(REGISTRY, id);
}

function getModuleIds() {
  return Object.keys(REGISTRY);
}

/** The frozen { id: definition } map. Read-only; used internally by the generator. */
function getRegistry() {
  return REGISTRY;
}

module.exports = { getModules, getModule, hasModule, getModuleIds, getRegistry };
