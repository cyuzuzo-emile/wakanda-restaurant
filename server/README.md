# Wakanda Restaurant API

Node.js + Express + PostgreSQL API with JWT authentication and Socket.IO live order updates.

## Requirements

- Node.js 20 or newer
- PostgreSQL 14 or newer (recommended for persistent data)
- npm

## Run locally

1. Open a terminal in the `server` directory.
2. Install dependencies:

   ```bash
   npm install
   ```

3. Copy `.env.example` to `.env` and set the values:

   ```env
   PORT=5000
   CLIENT_ORIGIN=http://localhost:5173
   DATABASE_URL=postgresql://USER:PASSWORD@localhost:5432/wakanda_restaurant
   DATABASE_SSL=false
   JWT_SECRET=replace-with-a-long-random-secret
   ADMIN_EMAIL=admin@example.com
   ADMIN_PASSWORD=use-a-unique-password-of-at-least-10-characters
   ```

4. Create the PostgreSQL database named `wakanda_restaurant`.
5. Start the API:

   ```bash
   npm run dev
   ```

The API creates its tables and bootstraps the first admin account on startup. Keep the real `.env` file private and never commit it.

## Main endpoints

| Method | Endpoint | Access |
|---|---|---|
| GET | `/api/health` | Public |
| GET | `/api/menu` | Public |
| POST | `/api/orders` | Public customer order |
| POST | `/api/auth/login` | Public, rate limited |
| POST | `/api/auth/staff` | Admin |
| POST | `/api/auth/change-password` | Signed-in staff |
| GET | `/api/orders` | Admin, chef, server |
| PATCH | `/api/orders/:id/status` | Signed-in staff, role-limited |
| POST / DELETE | `/api/menu`, `/api/menu/:id` | Admin |
| GET / POST | `/api/admin/inventory` | Admin, PostgreSQL required |
| PATCH | `/api/admin/inventory/:id` | Admin, PostgreSQL required |
| GET | `/api/admin/staff` | Admin |
| PATCH | `/api/admin/staff/:id/active` | Admin |
| GET | `/api/admin/reports` | Admin, PostgreSQL required |
| POST | `/api/orders/:id/payments` | Admin, server; records a payment entry only |

## Order workflow

`new → preparing → ready → delivered → completed`

- Chef can move orders to `preparing` and `ready`.
- Server can move orders to `delivered` and `completed`.
- Admin can supervise order status.
- Staff clients receive `order:new` and `order:updated` Socket.IO events.

## Production / Render environment

Set these variables on the API service:

- `NODE_ENV=production`
- `DATABASE_URL` — Render PostgreSQL internal connection string
- `DATABASE_SSL=true`
- `JWT_SECRET` — a unique, long random secret
- `ADMIN_EMAIL` and `ADMIN_PASSWORD` — first admin bootstrap account
- `CLIENT_ORIGIN` — exact frontend HTTPS origin; multiple origins can be comma-separated

Production startup intentionally exits if the database or required secrets are missing. The in-memory mode is for local development only and loses data when the process restarts.

Health check: `GET /api/health`. A healthy production response should include `{"status":"ok","database":"connected"}`.

## Important scope

The payment endpoint records a payment method, amount and reference in PostgreSQL. It does not connect to a bank, card processor, or Mobile Money provider and must not be described as a real payment gateway.
