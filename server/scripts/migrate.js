// Run the safe data migration by hand:  npm run migrate
// (The server also runs it automatically every time it starts.)
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";

connectDB()
  .then(() => mongoose.disconnect())
  .catch((err) => {
    console.error("Migration failed:", err.message);
    process.exit(1);
  });
