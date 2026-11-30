# Wakanda Restaurant Management System

A React + Express + Socket.IO restaurant order workflow prototype.

## Current workflow
- Customer submits menu items and table/pickup details.
- Chef changes an order to Preparing or Ready.
- Server changes an order to Delivered or Completed.
- Live Socket.IO events update open dashboards.

## Backend setup
1. Open a terminal in `server`.
2. Run `npm install`.
3. Copy `.env.example` to `.env` and set `DATABASE_URL` to your PostgreSQL connection string.
4. Run `npm run dev`.

The API creates its `orders` table automatically when it starts with a valid `DATABASE_URL`. Without a database URL it uses temporary in-memory storage; orders are lost when the server restarts.

## Frontend setup
1. Open a terminal in `client`.
2. Run `npm install`.
3. Copy `.env.example` to `.env`; set `VITE_API_URL` to the backend address if it is not running at `http://localhost:5000`.
4. Run `npm run dev`.

## Important limitations
This is still a prototype. The Chef/Server/Admin view switch is not authentication or access control. Do not expose it publicly with real customer data until authenticated roles, authorization, validation, and production configuration are implemented.


## Staff authentication setup
- Configure `JWT_SECRET` with a long, random secret in the backend environment; never commit it.
- Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in the backend environment before starting with PostgreSQL. On startup, the backend creates the first admin account if that email is not already present.
- Sign in with `POST /api/auth/login` using JSON `{ "email": "...", "password": "..." }`. Use the returned bearer token for staff endpoints.
- Admin can create staff accounts with `POST /api/auth/staff` using an Authorization bearer token and JSON `{ "email": "...", "password": "at-least-10-characters", "role": "chef" }` (role can be `admin`, `chef`, or `server`).
- Staff order listing and status updates now require a token. Chef is limited to `preparing`/`ready`; server to `delivered`/`completed`; admin can set any listed status.
- The bootstrap admin is not created in memory-only mode. Use PostgreSQL for staff authentication and persistent user accounts.
