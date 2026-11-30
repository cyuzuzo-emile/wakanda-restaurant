# Wakanda Restaurant Management System

A restaurant ordering and staff workflow application using React 18 + Vite, Express, PostgreSQL and Socket.IO.

## Implemented features
- Customer menu, cart and order submission. Prices are validated on the server against active menu items.
- Authenticated staff sign-in with JWT and bcrypt password hashing.
- Admin can create staff accounts, view the staff directory, and enable/disable accounts.
- Staff can change their own password.
- Role permissions for Admin, Chef and Server.
- Live staff order notifications through authenticated Socket.IO.
- Enforced order workflow: New -> Preparing -> Ready -> Delivered -> Completed.
- Admin menu management: add and deactivate menu items.
- PostgreSQL storage for staff, menu items, orders, inventory and payment records.
- Admin inventory list with quantity updates and low-stock threshold display.
- Daily order/revenue summary and popular menu items.
- Admin/server can record a payment method and amount against an order.
- Helmet security headers, request body size limit, CORS allow-list, login rate limiting and centralized API error responses.
- Render Blueprint and GitHub Actions build/syntax workflow.

## Local setup

### Backend
1. Open a terminal in `server`.
2. Run `npm install`.
3. Create a `.env` file with:
   - `NODE_ENV=development`
   - `PORT=5000`
   - `CLIENT_ORIGIN=http://localhost:5173`
   - `DATABASE_URL=postgresql://USER:PASSWORD@localhost:5432/wakanda_restaurant`
   - `DATABASE_SSL=false` for local PostgreSQL
   - `JWT_SECRET=` a long random secret
   - `ADMIN_EMAIL=` your initial admin email
   - `ADMIN_PASSWORD=` a strong initial password (at least 10 characters)
4. Run `npm run dev`.

The API initializes database tables at startup and creates the first Admin account if its email does not exist. Default menu items are inserted on an empty menu table.

### Frontend
1. Open another terminal in `client`.
2. Run `npm install`.
3. Create `.env` with `VITE_API_URL=http://localhost:5000`.
4. Run `npm run dev`.

Open the Vite URL shown in the terminal.

## Staff workflow
- Customers place orders without staff sign-in.
- Staff choose **Staff sign in** and use their own account.
- Admin creates staff accounts and can disable/enable them.
- Chef moves an order from New to Preparing and then Ready.
- Server moves an order from Ready to Delivered and then Completed.
- Admin manages the menu, inventory, staff and reports.

## API overview
- `GET /api/health` — health and database status.
- `GET /api/menu` — active menu items.
- `POST /api/orders` — create a customer order.
- `POST /api/auth/login` — staff login.
- `POST /api/auth/staff` — Admin creates a staff account.
- `POST /api/auth/change-password` — signed-in staff changes password.
- `GET /api/admin/staff`, `PATCH /api/admin/staff/:id/active` — Admin staff management.
- `POST /api/menu`, `DELETE /api/menu/:id` — Admin menu management.
- `GET /api/admin/inventory`, `POST /api/admin/inventory`, `PATCH /api/admin/inventory/:id` — Admin inventory.
- `GET /api/admin/reports` — Admin daily summary.
- `POST /api/orders/:id/payments` — record cash, mobile money or card payment details (this records a payment entry; it does not connect to a payment gateway).

## Deploy on Render
1. Create a PostgreSQL database in Render. Copy its internal connection string.
2. In Render, create a Blueprint from this GitHub repository and review `render.yaml`.
3. Set backend environment variables: `DATABASE_URL`, `DATABASE_SSL=true`, `JWT_SECRET` (random secret), `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `CLIENT_ORIGIN`.
4. Set the frontend `VITE_API_URL` to the backend public URL and redeploy the static site.
5. Set backend `CLIENT_ORIGIN` to the exact frontend public URL.
6. Visit `https://YOUR-BACKEND/api/health`; it must report `status: ok` and `database: connected`.
7. Test customer ordering, each staff role, menu changes, inventory and reports before using the system in the restaurant.

Never commit real credentials or `.env` files. Production startup intentionally fails if PostgreSQL, JWT secret or initial Admin credentials are missing.

## Important limitations before real restaurant use
- Payment recording is not a payment gateway integration; no money is collected automatically.
- Inventory quantities are managed manually and are not automatically deducted based on recipes.
- No receipt printer/PDF receipt, online payment provider, password reset email, audit log or automated end-to-end test suite yet.
- GitHub commits are not proof that Render deployment or the live app has passed testing. Confirm the GitHub Actions workflow and run the deployment checklist.
