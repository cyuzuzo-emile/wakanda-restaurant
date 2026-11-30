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
