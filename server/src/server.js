import "dotenv/config";
import express from "express";
import cors from "cors";
import { createServer } from "node:http";
import { Server } from "socket.io";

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
const orders = [];
const statuses = ["new", "preparing", "ready", "delivered", "completed"];

app.get("/api/health", (_req, res) => res.json({ status: "ok", service: "Wakanda Restaurant API" }));
app.get("/api/menu", (_req, res) => res.json(menu));
app.get("/api/orders", (_req, res) => res.json(orders));

app.post("/api/orders", (req, res) => {
  const { customerName, items, table } = req.body || {};
  if (!String(customerName || "").trim() || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: "Customer name and at least one menu item are required." });
  }
  const safeItems = items.map(item => {
    const found = menu.find(menuItem => menuItem.id === Number(item.id));
    return found ? { ...found } : null;
  });
  if (safeItems.some(item => !item)) return res.status(400).json({ message: "One or more menu items are invalid." });
  const order = {
    id: `WK-${Date.now().toString(36).toUpperCase()}`,
    customerName: String(customerName).trim().slice(0, 80),
    table: String(table || "Takeaway").trim().slice(0, 40) || "Takeaway",
    items: safeItems,
    total: safeItems.reduce((sum, item) => sum + item.price, 0),
    status: "new",
    createdAt: new Date().toISOString()
  };
  orders.unshift(order);
  io.emit("order:new", order);
  res.status(201).json(order);
});

app.patch("/api/orders/:id/status", (req, res) => {
  const { status } = req.body || {};
  if (!statuses.includes(status)) return res.status(400).json({ message: "Invalid order status." });
  const order = orders.find(item => item.id === req.params.id);
  if (!order) return res.status(404).json({ message: "Order not found." });
  order.status = status;
  order.updatedAt = new Date().toISOString();
  io.emit("order:updated", order);
  res.json(order);
});

io.on("connection", socket => {
  socket.emit("system:connected", { message: "Live restaurant updates connected." });
});
const port = Number(process.env.PORT || 5000);
httpServer.listen(port, "0.0.0.0", () => console.log(`Wakanda API listening on ${port}`));
