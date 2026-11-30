import "dotenv/config";
import express from "express";
import cors from "cors";
import { createServer } from "node:http";
import { Server } from "socket.io";
import pg from "pg";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import helmet from "helmet";
import rateLimit from "express-rate-limit";

const { Pool } = pg;
const app = express();
const httpServer = createServer(app);
const allowedOrigin = process.env.CLIENT_ORIGIN || "http://localhost:5173";
app.disable("x-powered-by");
app.use(helmet());
app.use(cors({ origin: allowedOrigin }));
app.use(express.json({ limit: "100kb" }));
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: "draft-7", legacyHeaders: false, message: { message: "Too many login attempts. Try again later." } });
app.use("/api/auth/login", authLimiter);
app.use("/api/auth/staff", authLimiter);
const io = new Server(httpServer, { cors: { origin: allowedOrigin } });

const menu = [
  { id: 1, name: "Brochette", description: "Grilled meat skewers", price: 2500, category: "Main" },
  { id: 2, name: "Chips", description: "Crispy potato fries", price: 1500, category: "Side" },
  { id: 3, name: "Fresh juice", description: "Seasonal fruit juice", price: 1200, category: "Drink" }
];
const statuses = ["new", "preparing", "ready", "delivered", "completed"];
const staffRoles = ["admin", "chef", "server"];
const jwtSecret = process.env.JWT_SECRET;
const memoryOrders = [];
const memoryUsers = [];
const pool = process.env.DATABASE_URL ? new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === "false" ? false : { rejectUnauthorized: false }
}) : null;

async function initializeDatabase() {
  if (!pool) {
    console.warn("DATABASE_URL not set: using temporary in-memory order storage.");
    return;
  }
  await pool.query(`CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, email VARCHAR(254) UNIQUE NOT NULL, password_hash TEXT NOT NULL, role VARCHAR(20) NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    const email = process.env.ADMIN_EMAIL.trim().toLowerCase();
    const existing = await pool.query("SELECT id FROM users WHERE email=$1", [email]);
    if (!existing.rows[0]) {
      await pool.query("INSERT INTO users (id,email,password_hash,role) VALUES ($1,$2,$3,'admin')", [randomUUID(), email, await bcrypt.hash(process.env.ADMIN_PASSWORD, 12)]);
    }
  }
  await pool.query(`CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    customer_name VARCHAR(80) NOT NULL,
    table_label VARCHAR(40) NOT NULL,
    items JSONB NOT NULL,
    total INTEGER NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'new',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ
  )`);
}
function rowToOrder(row) {
  return { id: row.id, customerName: row.customer_name, table: row.table_label, items: row.items,
    total: row.total, status: row.status, createdAt: row.created_at,
    ...(row.updated_at ? { updatedAt: row.updated_at } : {}) };
}
async function allOrders() {
  if (!pool) return memoryOrders;
  const { rows } = await pool.query("SELECT * FROM orders ORDER BY created_at DESC");
  return rows.map(rowToOrder);
}
async function findOrder(id) {
  if (!pool) return memoryOrders.find(order => order.id === id);
  const { rows } = await pool.query("SELECT * FROM orders WHERE id = $1", [id]);
  return rows[0] ? rowToOrder(rows[0]) : undefined;
}
async function saveOrder(order) {
  if (!pool) { memoryOrders.unshift(order); return order; }
  const { rows } = await pool.query(
    "INSERT INTO orders (id,customer_name,table_label,items,total,status,created_at) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *",
    [order.id,order.customerName,order.table,JSON.stringify(order.items),order.total,order.status,order.createdAt]
  );
  return rowToOrder(rows[0]);
}

function authenticate(req, res, next) {
  if (!jwtSecret) return res.status(503).json({ message: "JWT_SECRET is not configured." });
  const header = req.headers.authorization || "";
  try { req.user = jwt.verify(header.startsWith("Bearer ") ? header.slice(7) : "", jwtSecret); return next(); }
  catch { return res.status(401).json({ message: "Please sign in." }); }
}
function permit(...roles) { return (req, res, next) => roles.includes(req.user?.role) ? next() : res.status(403).json({ message: "Permission denied." }); }

app.post("/api/auth/login", async (req, res) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  if (!email || !password) return res.status(400).json({ message: "Email and password are required." });
  if (!jwtSecret) return res.status(503).json({ message: "JWT_SECRET is not configured." });
  try {
    let user;
    if (pool) { const result = await pool.query("SELECT id,email,password_hash,role FROM users WHERE email=$1", [email]); user = result.rows[0]; }
    else user = memoryUsers.find(item => item.email === email);
    if (!user || !(await bcrypt.compare(password, user.password_hash))) return res.status(401).json({ message: "Email or password is incorrect." });
    const token = jwt.sign({ sub: user.id, email: user.email, role: user.role }, jwtSecret, { expiresIn: "8h" });
    return res.json({ token, user: { id: user.id, email: user.email, role: user.role } });
  } catch { return res.status(500).json({ message: "Login failed." }); }
});

app.post("/api/auth/staff", authenticate, permit("admin"), async (req, res) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  const role = String(req.body?.role || "");
  if (!email || password.length < 10 || !staffRoles.includes(role)) return res.status(400).json({ message: "Use a valid email, password of at least 10 characters, and role admin, chef, or server." });
  try {
    const user = { id: randomUUID(), email, password_hash: await bcrypt.hash(password, 12), role };
    if (pool) await pool.query("INSERT INTO users (id,email,password_hash,role) VALUES ($1,$2,$3,$4)", [user.id,user.email,user.password_hash,user.role]);
    else { if (memoryUsers.some(item => item.email === email)) return res.status(409).json({ message: "Email already exists." }); memoryUsers.push(user); }
    return res.status(201).json({ id: user.id, email: user.email, role: user.role });
  } catch (error) { if (error.code === "23505") return res.status(409).json({ message: "Email already exists." }); return res.status(500).json({ message: "Could not create staff account." }); }
});

app.get("/api/health", async (_req, res) => {
  try { if (pool) await pool.query("SELECT 1"); res.json({ status: "ok", database: pool ? "connected" : "memory-only" }); }
  catch { res.status(503).json({ status: "error", database: "unavailable" }); }
});
app.get("/api/menu", (_req, res) => res.json(menu));
app.get("/api/orders", authenticate, permit("admin", "chef", "server"), async (_req, res) => {
  try { res.json(await allOrders()); } catch { res.status(500).json({ message: "Could not load orders." }); }
});
app.post("/api/orders", async (req, res) => {
  const { customerName, items, table } = req.body || {};
  if (!String(customerName || "").trim() || !Array.isArray(items) || items.length === 0)
    return res.status(400).json({ message: "Customer name and at least one menu item are required." });
  const safeItems = items.map(item => menu.find(entry => entry.id === Number(item.id)) || null);
  if (safeItems.some(item => !item)) return res.status(400).json({ message: "One or more menu items are invalid." });
  const order = {
    id: `WK-${randomUUID().slice(0,8).toUpperCase()}`,
    customerName: String(customerName).trim().slice(0,80),
    table: String(table || "Takeaway").trim().slice(0,40) || "Takeaway",
    items: safeItems, total: safeItems.reduce((sum,item)=>sum+item.price,0),
    status: "new", createdAt: new Date().toISOString()
  };
  try { const saved = await saveOrder(order); io.emit("order:new", saved); res.status(201).json(saved); }
  catch { res.status(500).json({ message: "Order could not be saved." }); }
});
app.patch("/api/orders/:id/status", authenticate, async (req, res) => {
  const { status } = req.body || {};
  if (typeof status !== "string") return res.status(400).json({ message: "A valid status is required." });
  if (req.user.role === "chef" && !["preparing", "ready"].includes(status)) return res.status(403).json({ message: "Chef may set Preparing or Ready only." });
  if (req.user.role === "server" && !["delivered", "completed"].includes(status)) return res.status(403).json({ message: "Server may set Delivered or Completed only." });
  if (!staffRoles.includes(req.user.role)) return res.status(403).json({ message: "Permission denied." });
  if (!statuses.includes(status)) return res.status(400).json({ message: "Invalid order status." });
  try {
    const existing = await findOrder(req.params.id);
    if (!existing) return res.status(404).json({ message: "Order not found." });
    const allowedTransitions = { new: ["preparing"], preparing: ["ready"], ready: ["delivered"], delivered: ["completed"], completed: [] };
    if (!allowedTransitions[existing.status]?.includes(status) && status !== existing.status) return res.status(409).json({ message: "Invalid order status transition." });
    if (pool) {
      const { rows } = await pool.query("UPDATE orders SET status=$1, updated_at=NOW() WHERE id=$2 RETURNING *", [status,req.params.id]);
      const updated = rowToOrder(rows[0]); io.emit("order:updated",updated); return res.json(updated);
    }
    existing.status=status; existing.updatedAt=new Date().toISOString();
    io.emit("order:updated",existing); return res.json(existing);
  } catch { return res.status(500).json({ message: "Could not update order status." }); }
});
io.use((socket, next) => {
  if (!jwtSecret) return next(new Error("Authentication is not configured."));
  try {
    socket.data.user = jwt.verify(socket.handshake.auth?.token || "", jwtSecret);
    if (!staffRoles.includes(socket.data.user.role)) return next(new Error("Staff access required."));
    return next();
  } catch { return next(new Error("Please sign in for live staff updates.")); }
});
io.on("connection", socket => socket.emit("system:connected", { message: "Live restaurant updates connected." }));

app.use((req, res) => res.status(404).json({ message: "API route not found." }));
app.use((error, _req, res, _next) => {
  if (error instanceof SyntaxError && "body" in error) return res.status(400).json({ message: "Invalid JSON request body." });
  console.error("Unhandled API error:", error.message);
  return res.status(500).json({ message: "An unexpected server error occurred." });
});

const port = Number(process.env.PORT || 5000);
initializeDatabase().then(() => httpServer.listen(port,"0.0.0.0",()=>console.log(`Wakanda API listening on ${port}`)))
  .catch(error => { console.error("Database initialization failed:",error.message); process.exit(1); });
