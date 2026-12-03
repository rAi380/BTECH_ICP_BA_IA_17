# API Walkthrough & `curl` Examples

## 1. Builder API (`http://localhost:5000/api/v1`)

### Sign in as Demo User
```bash
curl -X POST http://localhost:5000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@demo.com","password":"User@123"}'
```

### Dry-Run Dependency & File Tree Preview
```bash
curl -X POST http://localhost:5000/api/v1/resolve \
  -H "Content-Type: application/json" \
  -d '{"modules":["payments"],"options":{"payments":{"provider":"mock"}}}'
```

### Generate & Stream Store Zip
```bash
curl -X POST http://localhost:5000/api/v1/generate \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"name":"Bloom Boutique","store":{"currency":"INR","theme":{"primary":"#6366F1","accent":"#14B8A6"}},"modules":["payments"],"options":{"payments":{"provider":"mock"}}}' \
  --output bloom-boutique.zip
```

## 2. Generated Store Happy Path (`http://localhost:5000/api/v1`)
1. `POST /auth/register` -> receive JWT token
2. `GET /products` -> grab a product `_id`
3. `POST /cart/items` -> `{ "productId": "...", "qty": 1 }`
4. `POST /orders` -> atomic stock reserve, creates `Order`, clears `Cart`
5. `POST /payments/create` + `POST /payments/verify` -> sets `order.status = "PAID"`
