# Wakanda Restaurant Management System

Restaurant ordering and staff workflow app built with React + Vite, Express, PostgreSQL and Socket.IO.

## Features currently implemented
- Customer menu, cart, table/takeaway details and order submission.
- Live staff order updates over authenticated Socket.IO connections.
- Staff JWT login; Admin can create staff accounts.
- Role-restricted order access and status changes.
- Order workflow: New -> Preparing -> Ready -> Delivered -> Completed.
- PostgreSQL persistence for staff accounts, orders and menu items.
- Admin-only API endpoints to add and deactivate menu items.
- Helmet security headers, JSON body size limit, CORS allow-list, login rate limiting and API error responses.
- GitHub Actions validation workflow and Render Blueprint.

## Local development

### Backend
1. Open a terminal in `server`.
2. Run `npm install`.
3. Copy `.env.example` to `.env`.
4. Create a PostgreSQL database and set `DATABASE_URL`, `JWT_SECRET`, `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
5. Run `npm run dev`.

The API creates the `users`, `menu_items` and `orders` tables at startup. The first Admin is created from `ADMIN_EMAIL` and `ADMIN_PASSWORD` if that email does not exist. The default menu is inserted on first database setup.

### Frontend
1. Open a second terminal in `client`.
2. Run `npm install`.
3. Copy `.env.example` to `.env`.
4. Set `VITE_API_URL=http://localhost:5000`.
5. Run `npm run dev`.

## Staff workflow
- Sign in from **Staff sign in** using the Admin, Chef or Server credentials.
- Admin can create staff accounts through the protected API endpoint `POST /api/auth/staff`.
- Chef advances orders from New to Preparing and then Ready.
- Server advances orders from Ready to Delivered and then Completed.
- Admin can view orders and administer the staff accounts.

## Admin API menu management
- `GET /api/menu` lists active menu items publicly.
- `POST /api/menu` (Admin bearer token) adds an item with `name`, `description`, `price` and `category`.
- `DELETE /api/menu/:id` (Admin bearer token) deactivates an item without deleting historical order snapshots.

The current Admin web page exposes staff account creation. Menu administration is currently available through the protected API; a dedicated menu-management UI is not yet included.

## Deploy to Render
1. Push the repository to GitHub and create a new Blueprint on Render using this repository's `render.yaml`.
2. Create a managed PostgreSQL database on Render (or use another hosted PostgreSQL provider).
3. Set the backend `DATABASE_URL` to the database's **internal** connection string where supported.
4. Set backend `ADMIN_EMAIL` and a strong unique `ADMIN_PASSWORD`.
5. Render generates `JWT_SECRET` from the Blueprint.
6. After the static site is deployed, copy its public URL into backend `CLIENT_ORIGIN`.
7. Set the static site's `VITE_API_URL` to the backend URL, then redeploy the static site so Vite embeds the correct API URL.
8. Confirm `https://YOUR-BACKEND/api/health` reports database `connected`, then test customer order submission and each staff role.

Do not commit real credentials or `.env` files. Production startup intentionally fails if PostgreSQL, JWT secret, or initial Admin credentials are missing.

## Validation and known limitations
- GitHub Actions checks backend JavaScript syntax and builds the frontend on pushes and pull requests.
- Automated integration tests, payment processing, receipt printing, stock/inventory tracking, password reset/change, account deactivation, audit logs and dedicated menu-management UI are not implemented yet.
- A successful GitHub commit or CI workflow does not prove a live Render deployment is working. Deploy and test using real environment variables before using this system for restaurant operations.
