// Builds the Express app (kept separate from index.js so tests can use it without a network port).
import express from "express";
import cors from "cors";
import { config } from "./config/env.js";
import authRoutes from "./routes/auth.js";
import drinkRoutes from "./routes/drinks.js";
import orderRoutes from "./routes/orders.js";
import customerRoutes from "./routes/customers.js";
import analyticsRoutes from "./routes/analytics.js";
import { notFound, errorHandler } from "./middleware/errorHandler.js";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");

  // Only the configured frontend origin(s) may call the API from a browser.
  app.use(cors({ origin: config.clientOrigins, methods: ["GET", "POST", "PUT", "PATCH", "DELETE"] }));
  app.use(express.json({ limit: "20kb" }));

  app.get("/api/health", (req, res) => res.json({ status: "ok" }));
  app.use("/api/auth", authRoutes);
  app.use("/api/drinks", drinkRoutes);
  app.use("/api/orders", orderRoutes);
  app.use("/api/customers", customerRoutes);
  app.use("/api/analytics", analyticsRoutes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
