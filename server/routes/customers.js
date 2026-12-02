// Customers list - staff only (contains phone numbers and addresses).
import { Router } from "express";
import Customer from "../models/Customer.js";
import { requireStaff } from "../middleware/auth.js";
import { asyncHandler } from "../utils/httpError.js";

const router = Router();

router.get(
  "/",
  requireStaff,
  asyncHandler(async (req, res) => {
    res.json(await Customer.find().sort({ name: 1 }).lean());
  })
);

export default router;
