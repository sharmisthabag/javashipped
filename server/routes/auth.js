// Staff registration and login.
import { Router } from "express";
import bcrypt from "bcrypt";
import Staff from "../models/Staff.js";
import { config } from "../config/env.js";
import { requireStaff, signToken } from "../middleware/auth.js";
import { HttpError, asyncHandler } from "../utils/httpError.js";

const router = Router();
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const text = (value) => (typeof value === "string" ? value.trim() : "");

router.post(
  "/register",
  asyncHandler(async (req, res) => {
    const body = req.body ?? {};
    const name = text(body.name);
    const email = text(body.email).toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";

    const errors = {};
    if (!name) errors.name = "Name is required";
    if (!EMAIL.test(email)) errors.email = "Please enter a valid email address";
    if (password.length < 8) errors.password = "Password must be at least 8 characters";
    else if (password.length > 72) errors.password = "Password must be at most 72 characters";
    if (Object.keys(errors).length) throw new HttpError(400, Object.values(errors)[0], errors);

    if (config.staffRegistrationCode && body.registrationCode !== config.staffRegistrationCode) {
      throw new HttpError(403, "Invalid staff registration code");
    }
    if (await Staff.exists({ email })) throw new HttpError(409, "A staff account with this email already exists");

    const passwordHash = await bcrypt.hash(password, 10);
    const staff = await Staff.create({ name, email, passwordHash });
    res.status(201).json({ message: "Staff account created", staff: staff.toPublic() });
  })
);

router.post(
  "/login",
  asyncHandler(async (req, res) => {
    const body = req.body ?? {};
    const email = text(body.email).toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";
    if (!email || !password) throw new HttpError(400, "Email and password are required");

    // Same message for "no such email" and "wrong password", so nothing is leaked.
    const staff = await Staff.findOne({ email }).select("+passwordHash");
    const matches = staff ? await bcrypt.compare(password, staff.passwordHash) : false;
    if (!matches) throw new HttpError(401, "Invalid credentials");

    res.json({ token: signToken(staff), staff: staff.toPublic() });
  })
);

// Who am I? Used by the frontend to check a saved token is still valid.
router.get("/me", requireStaff, (req, res) => {
  res.json({ staff: req.staff.toPublic() });
});

export default router;
