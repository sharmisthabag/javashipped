// JavaShipped Express backend - REST API for drinks, customers, orders, staff login and analytics.
import { config } from "./config/env.js";
import { connectDB } from "./config/db.js";
import { createApp } from "./app.js";

connectDB()
  .then(() => {
    createApp().listen(config.port, () => console.log(`API running on port ${config.port}`));
  })
  .catch((err) => {
    console.error("Could not connect to MongoDB. Is Docker running / is MONGODB_URI correct?", err.message);
    process.exit(1);
  });
