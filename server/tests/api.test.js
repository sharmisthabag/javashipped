// API tests. They start a private, temporary MongoDB (mongodb-memory-server), so they
// never touch your real coffeeDB data.
//   npm test               -> standalone MongoDB (same as the local Docker container)
//   npm run test:replset   -> replica set, so the transaction code path is exercised (same as Atlas)
process.env.JWT_SECRET = "test-secret-not-used-anywhere-else";
process.env.CLIENT_ORIGIN = "http://localhost:5173";
process.env.STAFF_REGISTRATION_CODE = "";

import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import request from "supertest";
import { MongoMemoryServer, MongoMemoryReplSet } from "mongodb-memory-server";

const { createApp } = await import("../app.js");
const { prepareDatabase } = await import("../config/db.js");
const { detectTransactions } = await import("../utils/transaction.js");

const useReplSet = process.env.TEST_REPLSET === "1";
let mongo;
let api;
let token;
let legacy;
const auth = () => ({ Authorization: `Bearer ${token}` });
const raw = (name) => mongoose.connection.db.collection(name);
const stockOf = async (id) => (await raw("drinks").findOne({ _id: new mongoose.Types.ObjectId(String(id)) })).stock;
const validOrder = (drinkId, extra = {}) => ({
  name: "Asha Rao", mobile: "9876543210", address: "12 MG Road", drinkId: String(drinkId), size: "Medium", quantity: 2, ...extra,
});

before(async () => {
  mongo = useReplSet ? await MongoMemoryReplSet.create({ replSet: { count: 1 } }) : await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri(), { dbName: "coffeeDB" });

  // Documents exactly as the OLD native-driver backend wrote them.
  const drinks = await raw("drinks").insertMany([
    { name: "Latte", category: "Hot", description: "Smooth", price: 150, image: "/images/latte.jpg", stock: 20 },
    { name: "Americano", category: "Hot", description: "Bold", price: 120, image: "/images/americano.jpg", stock: 2 },
    { name: "Mocha", description: "No category field", price: 170, image: "/images/mocha.jpg", stock: 12 },
  ]);
  const customer = await raw("customers").insertOne({ name: "Old Customer", mobile: "9000000001", address: "1 Old Street" });
  const oldOrder = (orderId, createdAt, status) => ({
    orderId, customerId: customer.insertedId, customerName: "Old Customer", mobile: "9000000001", address: "1 Old Street",
    drinkId: drinks.insertedIds[0], drinkName: "Latte", size: "Small", quantity: 1, price: 150, totalAmount: 150, status, createdAt,
  });
  await raw("orders").insertMany([
    oldOrder("JS-111111", new Date("2026-01-01T10:00:00Z"), "Delivered"),
    oldOrder("JS-222222", new Date("2026-01-02T10:00:00Z"), "Received"),
    oldOrder("JS-222222", new Date("2026-01-03T10:00:00Z"), "Received"), // old ID scheme collision
  ]);
  legacy = { latte: drinks.insertedIds[0], americano: drinks.insertedIds[1], mocha: drinks.insertedIds[2], customer: customer.insertedId };

  await prepareDatabase({ log: () => {} });
  api = request(createApp());
});

after(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});

// ---------- 1. existing data ----------
test("existing drinks, customers and orders stay accessible after the migration", async () => {
  assert.equal(await raw("drinks").countDocuments(), 3);
  assert.equal(await raw("customers").countDocuments(), 1);
  assert.equal(await raw("orders").countDocuments(), 3);

  const drinks = await api.get("/api/drinks").expect(200);
  assert.deepEqual(drinks.body.map((d) => d.name), ["Latte", "Americano", "Mocha"]);

  const tracked = await api.get("/api/orders/customer/9000000001").expect(200);
  assert.equal(tracked.body.length, 3);
  assert.equal(new Date(tracked.body.at(-1).orderDate).toISOString(), "2026-01-01T10:00:00.000Z");

  // Old fields were kept, new fields were added.
  const doc = await raw("orders").findOne({ orderId: "JS-111111" });
  assert.ok(doc.customerId.equals(legacy.customer) && doc.customer.equals(legacy.customer));
  assert.ok(doc.drinkId.equals(legacy.latte) && doc.drink.equals(legacy.latte));
  assert.equal(doc.createdAt.getTime(), doc.orderDate.getTime());

  // The colliding order number: earliest keeps it, the later one got a new unique number.
  assert.equal(await raw("orders").countDocuments({ orderId: "JS-222222" }), 1);
  const reissued = await raw("orders").findOne({ legacyOrderId: "JS-222222" });
  assert.match(reissued.orderId, /^JS-[2-9A-Z]{8}$/);
});

test("the migration is safe to run again", async () => {
  const summary = await prepareDatabase({ log: () => {} });
  assert.deepEqual(summary, { customer: 0, drink: 0, orderDate: 0, reissuedOrderIds: 0 });
  assert.equal(await raw("orders").countDocuments(), 3);
});

// ---------- 13-16. staff auth ----------
test("staff registration validates input and stores a bcrypt hash", async () => {
  await api.post("/api/auth/register").send({ name: "", email: "bad", password: "short" }).expect(400);
  const short = await api.post("/api/auth/register").send({ name: "Kit", email: "kit@javashipped.test", password: "short" }).expect(400);
  assert.equal(short.body.message, "Password must be at least 8 characters");

  const res = await api.post("/api/auth/register").send({ name: "Kit Chen", email: "Kit@JavaShipped.test", password: "brew-strong-1" }).expect(201);
  assert.deepEqual(Object.keys(res.body.staff).sort(), ["email", "id", "name"]);
  assert.equal(res.body.staff.email, "kit@javashipped.test");
  assert.ok(!JSON.stringify(res.body).includes("password"));

  const stored = await raw("staff").findOne({ email: "kit@javashipped.test" });
  assert.match(stored.passwordHash, /^\$2[aby]\$10\$/);
  assert.ok(!JSON.stringify(stored).includes("brew-strong-1"));

  await api.post("/api/auth/register").send({ name: "Kit", email: "kit@javashipped.test", password: "brew-strong-1" }).expect(409);
});

test("login returns a JWT; wrong details give 'Invalid credentials'", async () => {
  const wrong = await api.post("/api/auth/login").send({ email: "kit@javashipped.test", password: "wrong-password" }).expect(401);
  assert.equal(wrong.body.message, "Invalid credentials");
  const unknown = await api.post("/api/auth/login").send({ email: "nobody@javashipped.test", password: "brew-strong-1" }).expect(401);
  assert.equal(unknown.body.message, "Invalid credentials");
  await api.post("/api/auth/login").send({}).expect(400);

  const res = await api.post("/api/auth/login").send({ email: "kit@javashipped.test", password: "brew-strong-1" }).expect(200);
  assert.equal(res.body.token.split(".").length, 3);
  assert.ok(!JSON.stringify(res.body).includes("passwordHash"));
  token = res.body.token;

  const me = await api.get("/api/auth/me").set(auth()).expect(200);
  assert.equal(me.body.staff.name, "Kit Chen");
});

test("staff APIs reject missing, malformed and forged tokens", async () => {
  const calls = [
    () => api.get("/api/orders"),
    () => api.get("/api/customers"),
    () => api.get("/api/auth/me"),
    () => api.patch("/api/orders/JS-111111/status").send({ status: "Being Prepared" }),
    () => api.post("/api/drinks").send({ name: "X", price: 1 }),
    () => api.put(`/api/drinks/${legacy.latte}`).send({ price: 1 }),
    () => api.delete(`/api/drinks/${legacy.latte}`),
  ];
  for (const call of calls) {
    const none = await call().expect(401);
    assert.equal(typeof none.body.message, "string");
    await call().set("Authorization", "Bearer not-a-token").expect(401);
    await call().set("Authorization", `Bearer ${token.slice(0, -3)}abc`).expect(401);
  }
  assert.equal((await raw("drinks").findOne({ _id: legacy.latte })).price, 150);
});

// ---------- 2. drinks CRUD ----------
test("drink create, read, update and delete work for staff, with validation", async () => {
  for (const bad of [{ name: "Bad", price: -5 }, { name: "Bad", price: "abc" }, { price: 10 }, { name: "Bad", price: 10, stock: -1 }, { name: "Bad", price: 10, stock: 1.5 }]) {
    await api.post("/api/drinks").set(auth()).send(bad).expect(400);
  }
  const created = await api.post("/api/drinks").set(auth()).send({ name: "Flat White", description: "Velvety", price: 155, stock: 8 }).expect(201);
  const id = created.body._id;

  await api.get(`/api/drinks/${id}`).expect(200);
  await api.put(`/api/drinks/${id}`).set(auth()).send({ price: -1 }).expect(400);
  await api.put(`/api/drinks/${id}`).set(auth()).send({ stock: -3 }).expect(400);
  const updated = await api.put(`/api/drinks/${id}`).set(auth()).send({ price: 165 }).expect(200);
  assert.equal(updated.body.drink.price, 165);
  assert.equal(updated.body.drink.stock, 8);

  await api.put("/api/drinks/not-an-id").set(auth()).send({ price: 1 }).expect(400);
  await api.get("/api/drinks/not-an-id").expect(400);
  await api.put("/api/drinks/64b000000000000000000000").set(auth()).send({ price: 1 }).expect(404);

  await api.delete(`/api/drinks/${id}`).set(auth()).expect(200);
  await api.delete(`/api/drinks/${id}`).set(auth()).expect(404);
  assert.equal((await api.get("/api/drinks")).body.length, 3);
});

// ---------- 3-7. placing orders ----------
let placed;
test("a valid order is saved as Received, total is price x quantity, stock goes down", async () => {
  const res = await api.post("/api/orders").send(validOrder(legacy.latte, { totalAmount: 1, price: 1, status: "Delivered" })).expect(201);
  placed = res.body;
  assert.match(placed.orderId, /^JS-[2-9A-Z]{8}$/);
  assert.equal(placed.status, "Received");
  assert.equal(placed.price, 150);
  assert.equal(placed.totalAmount, 300);
  assert.equal(await stockOf(legacy.latte), 18);

  const doc = await raw("orders").findOne({ orderId: placed.orderId });
  assert.ok(doc.drink.equals(legacy.latte));
  assert.ok(doc.orderDate instanceof Date);
  const customer = await raw("customers").findOne({ mobile: "9876543210" });
  assert.ok(doc.customer.equals(customer._id));
  assert.equal(customer.address, "12 MG Road");
});

test("invalid mobile, quantity, size, drink id and missing fields are rejected without touching stock", async () => {
  const cases = [
    [{ mobile: "12345" }, 400, "Mobile number must be 10 digits"],
    [{ mobile: "98765432101" }, 400, "Mobile number must be 10 digits"],
    [{ mobile: "98765abcde" }, 400, "Mobile number must be 10 digits"],
    [{ quantity: 0 }, 400, "Invalid quantity"],
    [{ quantity: -2 }, 400, "Invalid quantity"],
    [{ quantity: 1.5 }, 400, "Invalid quantity"],
    [{ quantity: "two" }, 400, "Invalid quantity"],
    [{ size: "Huge" }, 400, "Invalid size"],
    [{ name: "  " }, 400, "Please fill all fields"],
    [{ address: "" }, 400, "Please fill all fields"],
    [{ drinkId: "not-an-id" }, 400, "Invalid drink id"],
    [{ drinkId: "64b000000000000000000000" }, 404, "Drink not found"],
  ];
  for (const [change, status, message] of cases) {
    const res = await api.post("/api/orders").send(validOrder(legacy.latte, change)).expect(status);
    assert.equal(res.body.message, message, JSON.stringify(change));
  }
  await api.post("/api/orders").set("Content-Type", "application/json").send("{bad json").expect(400);
  assert.equal(await stockOf(legacy.latte), 18);
  assert.equal(await raw("orders").countDocuments(), 4);
});

test("ordering more than the stock returns 'Out of stock' and changes nothing", async () => {
  const res = await api.post("/api/orders").send(validOrder(legacy.americano, { quantity: 3 })).expect(409);
  assert.equal(res.body.message, "Out of stock");
  assert.equal(await stockOf(legacy.americano), 2);
});

test("simultaneous orders can never oversell", async () => {
  const results = await Promise.all(
    Array.from({ length: 6 }, (_, i) => api.post("/api/orders").send(validOrder(legacy.americano, { quantity: 1, mobile: `900000010${i}` })))
  );
  assert.equal(results.filter((r) => r.status === 201).length, 2);
  assert.equal(results.filter((r) => r.status === 409 && r.body.message === "Out of stock").length, 4);
  assert.equal(await stockOf(legacy.americano), 0);
  assert.equal((await api.post("/api/orders").send(validOrder(legacy.americano, { quantity: 1 })).expect(409)).body.message, "Out of stock");
  const ids = results.filter((r) => r.status === 201).map((r) => r.body.orderId);
  assert.equal(new Set(ids).size, 2);
});

// ---------- 8. tracking ----------
test("order tracking only returns that mobile number's orders, without addresses", async () => {
  const mine = await api.get("/api/orders/customer/9876543210").expect(200);
  assert.deepEqual(mine.body.map((o) => o.orderId), [placed.orderId]);
  assert.ok(!("address" in mine.body[0]) && !("mobile" in mine.body[0]));
  assert.deepEqual((await api.get("/api/orders/customer/9111111111").expect(200)).body, []);
  await api.get("/api/orders/customer/12345").expect(400);
});

test("the full order list needs staff login", async () => {
  await api.get("/api/orders").expect(401);
  const all = await api.get("/api/orders").set(auth()).expect(200);
  assert.equal(all.body.length, await raw("orders").countDocuments());
  assert.equal(all.body.find((o) => o.orderId === placed.orderId).address, "12 MG Road");
  await api.get("/api/orders?status=Nope").set(auth()).expect(400);
});

// ---------- 9-10. status sequence ----------
test("status moves only Received -> Being Prepared -> Delivered", async () => {
  const url = `/api/orders/${placed.orderId}/status`;
  const patch = (status) => api.patch(url).set(auth()).send({ status });

  await patch("Cooking").expect(400);
  await patch(undefined).expect(400);
  assert.match((await patch("Delivered").expect(409)).body.message, /can only move to "Being Prepared"/); // skip
  await patch("Received").expect(409); // same status
  assert.equal((await patch("Being Prepared").expect(200)).body.order.status, "Being Prepared");
  await patch("Received").expect(409); // backwards
  await patch("Being Prepared").expect(409); // repeat
  await patch("Delivered").expect(200);
  for (const s of ["Received", "Being Prepared", "Delivered"]) await patch(s).expect(409); // final
  await api.patch("/api/orders/JS-NOPE0000/status").set(auth()).send({ status: "Being Prepared" }).expect(404);
  await api.patch("/api/orders/bad$id/status").set(auth()).send({ status: "Being Prepared" }).expect(400);

  const tracked = await api.get("/api/orders/customer/9876543210").expect(200);
  assert.equal(tracked.body[0].status, "Delivered");
});

// ---------- 11-12. cancelling ----------
test("only Received orders can be cancelled, and stock is restored exactly once", async () => {
  const res = await api.delete(`/api/orders/${placed.orderId}`).expect(409); // Delivered
  assert.equal(res.body.message, "Order can only be cancelled while status is Received");
  assert.equal(await stockOf(legacy.latte), 18);

  const order = (await api.post("/api/orders").send(validOrder(legacy.latte, { quantity: 3, mobile: "9222222222" })).expect(201)).body;
  assert.equal(await stockOf(legacy.latte), 15);

  const attempts = await Promise.all(Array.from({ length: 5 }, () => api.delete(`/api/orders/${order.orderId}`)));
  assert.equal(attempts.filter((r) => r.status === 200).length, 1);
  assert.equal(attempts.filter((r) => r.status === 404).length, 4);
  assert.equal(await stockOf(legacy.latte), 18);
  assert.equal(await raw("orders").countDocuments({ orderId: order.orderId }), 0);

  const preparing = (await api.post("/api/orders").send(validOrder(legacy.latte, { quantity: 1, mobile: "9222222222" })).expect(201)).body;
  await api.patch(`/api/orders/${preparing.orderId}/status`).set(auth()).send({ status: "Being Prepared" }).expect(200);
  await api.delete(`/api/orders/${preparing.orderId}`).expect(409);
  assert.equal(await stockOf(legacy.latte), 17);

  await api.delete("/api/orders/JS-NOPE0000").expect(404);
  await api.delete("/api/orders/bad$id").expect(400);
});

test("an order placed before the migration can still be cancelled and restores stock", async () => {
  await api.delete("/api/orders/JS-222222").expect(200);
  assert.equal(await stockOf(legacy.latte), 18);
});

// ---------- 18. analytics ----------
test("analytics totals and per-drink numbers match the orders in the database", async () => {
  const orders = await raw("orders").find().toArray();
  const res = await api.get("/api/analytics").expect(200);
  assert.equal(res.body.totalOrders, orders.length);
  assert.equal(res.body.totalSales, orders.reduce((sum, o) => sum + o.totalAmount, 0));

  const expected = {};
  for (const o of orders) expected[o.drinkName] = (expected[o.drinkName] || 0) + 1;
  assert.deepEqual(Object.fromEntries(res.body.drinkStats.map((d) => [d.name, d.count])), expected);
  assert.deepEqual(expected, { Latte: 4, Americano: 2 });
  assert.equal(res.body.totalSales, 150 + 150 + 300 + 150 + 120 + 120);
  assert.equal(res.body.drinkStats[0].percentage, 66.7);
});

// ---------- errors ----------
test("unknown routes and CORS behave", async () => {
  const missing = await api.get("/api/nope").expect(404);
  assert.equal(typeof missing.body.message, "string");
  const ok = await api.get("/api/drinks").set("Origin", "http://localhost:5173");
  assert.equal(ok.headers["access-control-allow-origin"], "http://localhost:5173");
  const other = await api.get("/api/drinks").set("Origin", "https://evil.example");
  assert.equal(other.headers["access-control-allow-origin"], undefined);
});

test("the expected MongoDB mode was tested", async (t) => {
  const transactions = await detectTransactions();
  assert.equal(transactions, useReplSet);
  t.diagnostic(`transactions ${transactions ? "ON (replica set)" : "OFF (standalone)"}`);
});
