export const MODULES_CATALOG = [
  {
    key: 'auth',
    name: 'Authentication',
    description: 'Customer and admin JWT authentication, registration, and protected routes.',
    accent: '#10b981',
    requiredDeps: [],
    optionalDeps: [],
    defaultOptions: { strategy: 'jwt' }
  },
  {
    key: 'products',
    name: 'Products',
    description: 'Product catalog, categories, variants, pricing, and inventory metadata.',
    accent: '#06b6d4',
    requiredDeps: [],
    optionalDeps: ['admin'],
    defaultOptions: { categories: true, search: true }
  },
  {
    key: 'cart',
    name: 'Cart',
    description: 'Persistent shopping cart with quantity updates and subtotal calculations.',
    accent: '#8b5cf6',
    requiredDeps: ['products'],
    optionalDeps: ['auth'],
    defaultOptions: { persistGuestCart: true }
  },
  {
    key: 'orders',
    name: 'Orders',
    description: 'Checkout workflow, order history, status tracking, and shipping details.',
    accent: '#3b82f6',
    requiredDeps: ['products', 'cart'],
    optionalDeps: ['auth'],
    defaultOptions: { orderTracking: true }
  },
  {
    key: 'payments',
    name: 'Payments',
    description: 'Test & gateway payment integration (Razorpay / Stripe) with order verification.',
    accent: '#ec4899',
    requiredDeps: ['orders'],
    optionalDeps: [],
    defaultOptions: { provider: 'razorpay', testMode: true }
  },
  {
    key: 'admin',
    name: 'Admin',
    description: 'Store management dashboard for products, orders, and customer oversight.',
    accent: '#f59e0b',
    requiredDeps: ['auth', 'products'],
    optionalDeps: ['orders'],
    defaultOptions: {}
  },
  {
    key: 'reviews',
    name: 'Reviews',
    description: 'Product ratings, written reviews, moderation, and review APIs.',
    accent: '#f43f5e',
    requiredDeps: ['products', 'auth'],
    optionalDeps: [],
    defaultOptions: {}
  }
];
