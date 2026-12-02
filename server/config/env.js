// Reads all settings from environment variables (.env file locally, platform settings when deployed).
import "dotenv/config";
import crypto from "node:crypto";

const isProduction = process.env.NODE_ENV === "production";

let jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret) {
  if (isProduction) {
    throw new Error("JWT_SECRET is not set. Add it to the environment variables.");
  }
  // Development convenience only: staff are logged out whenever the server restarts.
  jwtSecret = crypto.randomBytes(48).toString("hex");
  console.warn("JWT_SECRET is not set - using a temporary secret. Copy .env.example to .env to fix this.");
}

export const config = {
  isProduction,
  // MONGO_URL is the old variable name, still accepted so existing setups keep working.
  mongoUri: process.env.MONGODB_URI || process.env.MONGO_URL || "mongodb://localhost:27017/coffeeDB",
  dbName: "coffeeDB",
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "8h",
  port: Number(process.env.PORT) || 5000,
  clientOrigins: (process.env.CLIENT_ORIGIN || "http://localhost:5173")
    .split(",")
    .map((o) => o.trim().replace(/\/+$/, ""))
    .filter(Boolean),
  staffRegistrationCode: process.env.STAFF_REGISTRATION_CODE || "",
};
