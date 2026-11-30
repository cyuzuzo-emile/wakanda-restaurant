import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";

const port = 20000 + Math.floor(Math.random() * 20000);
const base = `http://127.0.0.1:${port}`;
const env = {
  ...process.env,
  NODE_ENV: "test",
  PORT: String(port),
  CLIENT_ORIGIN: "http://localhost:5173",
  JWT_SECRET: "test-only-secret-do-not-use-in-production",
  ADMIN_EMAIL: "admin@wakanda.test",
  ADMIN_PASSWORD: "test-admin-password-123",
  DATABASE_URL: ""
};
let child;

test("API smoke test: health, menu, orders, auth and role workflow", async (t) => {
  child = spawn(process.execPath, ["src/server.js"], {
    cwd: new URL("..", import.meta.url),
    env,
    stdio: ["ignore", "pipe", "pipe"]
  });
  let logs = "";
  child.stdout.on("data", chunk => { logs += chunk.toString(); });
  child.stderr.on("data", chunk => { logs += chunk.toString(); });
  t.after(() => {
    if (child && !child.killed) child.kill("SIGTERM");
  });

  let ready = false;
  for (let i = 0; i < 60; i++) {
    if (child.exitCode !== null) throw new Error(`API exited early:\n${logs}`);
    try {
      const response = await fetch(`${base}/api/health`);
      if (response.ok) { ready = true; break; }
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 150));
  }
  assert.equal(ready, true, `API did not start:\n${logs}`);

  const health = await (await fetch(`${base}/api/health`)).json();
  assert.equal(health.status, "ok");

  const menuResponse = await fetch(`${base}/api/menu`);
  const menu = await menuResponse.json();
  assert.equal(menuResponse.status, 200);
  assert.ok(menu.length >= 1);

  const badOrder = await fetch(`${base}/api/orders`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ customerName: "", items: [] })
  });
  assert.equal(badOrder.status, 400);

  const orderResponse = await fetch(`${base}/api/orders`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ customerName: "Test Customer", table: "Table 2", items: [{ id: menu[0].id }] })
  });
  const order = await orderResponse.json();
  assert.equal(orderResponse.status, 201);
  assert.equal(order.status, "new");
  assert.equal(order.total, menu[0].price);

  const loginResponse = await fetch(`${base}/api/auth/login`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD })
  });
  const login = await loginResponse.json();
  assert.equal(loginResponse.status, 200);
  assert.ok(login.token);

  const ordersResponse = await fetch(`${base}/api/orders`, {
    headers: { Authorization: `Bearer ${login.token}` }
  });
  const orders = await ordersResponse.json();
  assert.equal(ordersResponse.status, 200);
  assert.ok(orders.some(item => item.id === order.id));

  const createChef = await fetch(`${base}/api/auth/staff`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${login.token}` },
    body: JSON.stringify({ email: "chef@wakanda.test", password: "test-chef-password-123", role: "chef" })
  });
  assert.equal(createChef.status, 201);

  const chefLoginResponse = await fetch(`${base}/api/auth/login`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "chef@wakanda.test", password: "test-chef-password-123" })
  });
  const chefLogin = await chefLoginResponse.json();
  assert.equal(chefLoginResponse.status, 200);

  const chefReady = await fetch(`${base}/api/orders/${order.id}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${chefLogin.token}` },
    body: JSON.stringify({ status: "preparing" })
  });
  assert.equal(chefReady.status, 200);

  const invalidTransition = await fetch(`${base}/api/orders/${order.id}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${chefLogin.token}` },
    body: JSON.stringify({ status: "completed" })
  });
  assert.equal(invalidTransition.status, 409);
});
