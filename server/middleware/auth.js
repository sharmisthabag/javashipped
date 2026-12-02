// JWT verification middleware - protects the Kitchen (Admin) APIs.
import jwt from "jsonwebtoken";
import { config } from "../config/env.js";
import Staff from "../models/Staff.js";
import { HttpError, asyncHandler } from "../utils/httpError.js";

export function signToken(staff) {
  return jwt.sign({ sub: staff._id.toString(), name: staff.name }, config.jwtSecret, {
    algorithm: "HS256",
    expiresIn: config.jwtExpiresIn,
  });
}

export const requireStaff = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");
  if (scheme !== "Bearer" || !token) throw new HttpError(401, "Authentication required. Please log in.");

  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret, { algorithms: ["HS256"] });
  } catch {
    throw new HttpError(401, "Invalid or expired token. Please log in again.");
  }

  // The account must still exist.
  const staff = await Staff.findById(payload.sub);
  if (!staff) throw new HttpError(401, "Invalid or expired token. Please log in again.");

  req.staff = staff;
  next();
});
