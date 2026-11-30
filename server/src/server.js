import "dotenv/config";
import express from "express";
import cors from "cors";
import { createServer } from "node:http";
import { Server } from "socket.io";
import pg from "pg";
import { randomUUID } from "node:crypto";

const { Pool } = pg;
const app = express();
const httpServer = createServer(app);
const allowedOrigin = process.env.CLIENT_ORIGIN || "http://localhost:5173";
app.use(cors({ origin: allowedOrigin }));
app.use(express.json({ limit: "100kb" }));
const io = new Server(httpServer, { cors: { origin: allowedOrigin } });

const menu = [
  { id: 1, name: "Brochette", description: "Grilled meat skewers", price: 2500, category: "Main" },
  { id: 2, name: "Chips", description: "Crispy potato fries", price: 1500, category: "Side" },
  { id: 3, name: "Fresh juice", description: "Seasonal fruit juice", price: 1200, category: "Drink" }
];
const statuses = ["new", "preparing", "ready", "delivered", "completed"];
const memoryOrders = [];
const pool = process.env.DATABASE_URL ? new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === "false" ? false : { rejectUnauthorized: false }
}) : null;

async function initializeDatabase() {
  if (!pool) {
    console.warn("DATABASE_URL not set: using temporary in-memory order storage.");
    return;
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

app.get("/api/health", async (_req, res) => {
  try { if (pool) await pool.query("SELECT 1"); res.json({ status: "ok", database: pool ? "connected" : "memory-only" }); }
  catch { res.status(503).json({ status: "error", database: "unavailable" }); }
});
app.get("/api/menu", (_req, res) => res.json(menu));
app.get("/api/orders", async (_req, res) => {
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
app.patch("/api/orders/:id/status", async (req, res) => {
  const { status } = req.body || {};
  if (!statuses.includes(status)) return res.status(400).json({ message: "Invalid order status." });
  try {
    const existing = await findOrder(req.params.id);
    if (!existing) return res.status(404).json({ message: "Order not found." });
    if (pool) {
      const { rows } = await pool.query("UPDATE orders SET status=$1, updated_at=NOW() WHERE id=$2 RETURNING *", [status,req.params.id]);
      const updated = rowToOrder(rows[0]); io.emit("order:updated",updated); return res.json(updated);
    }
    existing.status=status; existing.updatedAt=new Date().toISOString();
    io.emit("order:updated",existing); return res.json(existing);
  } catch { return res.status(500).json({ message: "Could not update order status." }); }
});
io.on("connection", socket => socket.emit("system:connected", { message: "Live restaurant updates connected." }));

const port = Number(process.env.PORT || 5000);
initializeDatabase().then(() => httpServer.listen(port,"0.0.0.0",()=>console.log(`Wakanda API listening on ${port}`)))
  .catch(error => { console.error("Database initialization failed:",error.message); process.exit(1); });
