// SAFE seed:  npm run seed
// Adds the six sample drinks ONLY when the drinks collection is empty (e.g. a brand-new
// Atlas database). It never drops or deletes anything. (database/seed.js is the old
// script that resets the data - do not run that one on a database you want to keep.)
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import Drink from "../models/Drink.js";

const drinks = [
  { name: "Latte", category: "Hot", description: "Smooth espresso with steamed milk and light foam.", price: 150, image: "/images/latte.jpg", stock: 20 },
  { name: "Cappuccino", category: "Hot", description: "Equal parts espresso, steamed milk and thick foam.", price: 140, image: "/images/cappuccino.jpg", stock: 15 },
  { name: "Espresso", category: "Hot", description: "A strong, rich single shot of pure coffee.", price: 100, image: "/images/espresso.jpg", stock: 25 },
  { name: "Cold Coffee", category: "Cold", description: "Chilled coffee blended with milk and ice.", price: 160, image: "/images/cold-coffee.jpg", stock: 10 },
  { name: "Mocha", category: "Hot", description: "Espresso, chocolate and milk topped with cream.", price: 170, image: "/images/mocha.jpg", stock: 12 },
  { name: "Americano", category: "Hot", description: "Espresso diluted with hot water. Bold and simple.", price: 120, image: "/images/americano.jpg", stock: 2 },
];

try {
  await connectDB();
  const existing = await Drink.countDocuments();
  if (existing > 0) {
    console.log(`drinks already has ${existing} document(s) - nothing was changed.`);
  } else {
    await Drink.insertMany(drinks);
    console.log(`Inserted ${drinks.length} drinks.`);
  }
  await mongoose.disconnect();
} catch (err) {
  console.error("Seed failed:", err.message);
  process.exit(1);
}
