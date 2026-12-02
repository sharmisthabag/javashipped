// Connects to MongoDB with Mongoose and prepares the coffeeDB database.
import mongoose from "mongoose";
import { config } from "./env.js";
import { runMigrations } from "../scripts/migrations.js";
import { detectTransactions } from "../utils/transaction.js";
import Drink from "../models/Drink.js";
import Customer from "../models/Customer.js";
import Order from "../models/Order.js";
import Staff from "../models/Staff.js";

// Runs after connecting: safe data migration, indexes, transaction support check.
export async function prepareDatabase({ log = console.log } = {}) {
  const summary = await runMigrations(mongoose.connection.db, { log });
  for (const model of [Drink, Customer, Order, Staff]) {
    try {
      await model.createIndexes();
    } catch (err) {
      console.error(`Could not create indexes for ${model.collection.name}: ${err.message}`);
    }
  }
  const transactions = await detectTransactions();
  log(`MongoDB transactions: ${transactions ? "available" : "not available (standalone server) - using atomic updates"}`);
  return summary;
}

export async function connectDB(uri = config.mongoUri) {
  mongoose.set("strictQuery", true);
  // dbName is always coffeeDB, even if the connection string has no database in it.
  await mongoose.connect(uri, { dbName: config.dbName });
  console.log(`Connected to MongoDB: ${mongoose.connection.name}`);
  await prepareDatabase();
}
