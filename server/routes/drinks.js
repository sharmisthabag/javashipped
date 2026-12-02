// Drinks: anyone can read the menu, only logged-in staff can change it.
import { Router } from "express";
import mongoose from "mongoose";
import Drink from "../models/Drink.js";
import { requireStaff } from "../middleware/auth.js";
import { HttpError, asyncHandler } from "../utils/httpError.js";

const router = Router();

router.param("id", (req, res, next, id) => {
  if (!mongoose.isValidObjectId(id)) return next(new HttpError(400, "Invalid drink id"));
  next();
});

// Accepts real numbers or numeric text ("150"); anything else becomes NaN.
function toNumber(value) {
  if (typeof value === "number") return value;
  if (typeof value === "string" && value.trim() !== "") return Number(value);
  return NaN;
}

// Checks the drink fields. With partial = true (updates) only the fields sent are checked.
function parseDrink(body, { partial }) {
  const data = {};
  const errors = {};
  const has = (key) => body[key] !== undefined && body[key] !== null;

  if (has("name") || !partial) {
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) errors.name = "Name is required";
    else data.name = name;
  }
  if (has("price") || !partial) {
    const price = toNumber(body.price);
    if (!Number.isFinite(price) || price < 0) errors.price = "Price must be a number, 0 or more";
    else data.price = price;
  }
  if (has("stock")) {
    const stock = toNumber(body.stock);
    if (!Number.isInteger(stock) || stock < 0) errors.stock = "Stock must be a whole number, 0 or more";
    else data.stock = stock;
  } else if (!partial) {
    data.stock = 0;
  }
  for (const key of ["description", "image"]) {
    if (has(key)) {
      if (typeof body[key] !== "string") errors[key] = `${key} must be text`;
      else data[key] = body[key].trim();
    }
  }
  if (has("category")) {
    if (!["Hot", "Cold"].includes(body.category)) errors.category = "Category must be Hot or Cold";
    else data.category = body.category;
  }

  if (Object.keys(errors).length) throw new HttpError(400, Object.values(errors)[0], errors);
  if (partial && Object.keys(data).length === 0) throw new HttpError(400, "Nothing to update");
  return data;
}

router.get(
  "/",
  asyncHandler(async (req, res) => {
    res.json(await Drink.find().sort({ _id: 1 }).lean());
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const drink = await Drink.findById(req.params.id).lean();
    if (!drink) throw new HttpError(404, "Drink not found");
    res.json(drink);
  })
);

router.post(
  "/",
  requireStaff,
  asyncHandler(async (req, res) => {
    const drink = await Drink.create(parseDrink(req.body ?? {}, { partial: false }));
    res.status(201).json(drink);
  })
);

router.put(
  "/:id",
  requireStaff,
  asyncHandler(async (req, res) => {
    const update = parseDrink(req.body ?? {}, { partial: true });
    const drink = await Drink.findByIdAndUpdate(req.params.id, { $set: update }, { new: true, runValidators: true }).lean();
    if (!drink) throw new HttpError(404, "Drink not found");
    res.json({ message: "Drink updated", drink });
  })
);

router.delete(
  "/:id",
  requireStaff,
  asyncHandler(async (req, res) => {
    const drink = await Drink.findByIdAndDelete(req.params.id).lean();
    if (!drink) throw new HttpError(404, "Drink not found");
    res.json({ message: "Drink deleted" });
  })
);

export default router;
