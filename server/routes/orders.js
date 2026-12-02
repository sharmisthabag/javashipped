// Orders: customers place, track (by mobile) and cancel; staff list all orders and move the status.
import { Router } from "express";
import mongoose from "mongoose";
import Drink from "../models/Drink.js";
import Customer from "../models/Customer.js";
import Order, { STATUSES, SIZES, NEXT_STATUS } from "../models/Order.js";
import { requireStaff } from "../middleware/auth.js";
import { HttpError, asyncHandler } from "../utils/httpError.js";
import { withOptionalTransaction } from "../utils/transaction.js";
import { generateOrderId } from "../utils/orderId.js";

const router = Router();
const MOBILE = /^\d{10}$/;
const text = (value) => (typeof value === "string" ? value.trim() : "");
const isDuplicate = (err, field) => err?.code === 11000 && (!field || Object.keys(err.keyPattern || {}).includes(field));

// Full order, for the person who placed it and for staff.
function toOrder(o) {
  return {
    _id: o._id,
    orderId: o.orderId,
    customer: o.customer,
    customerName: o.customerName,
    mobile: o.mobile,
    address: o.address,
    drink: o.drink,
    drinkName: o.drinkName,
    size: o.size,
    quantity: o.quantity,
    price: o.price,
    totalAmount: o.totalAmount,
    status: o.status,
    orderDate: o.orderDate,
  };
}

// What the public tracking page gets: no address or internal ids.
function toTrackedOrder(o) {
  const { _id, customer, drink, mobile, address, ...rest } = toOrder(o);
  return rest;
}

// :id may be the order number (JS-XXXXXXXX) or the MongoDB _id.
function orderFilter(id) {
  if (!/^[A-Za-z0-9-]{1,40}$/.test(id)) throw new HttpError(400, "Invalid order id");
  return /^[a-f0-9]{24}$/i.test(id) && mongoose.isValidObjectId(id) ? { _id: id } : { orderId: id };
}

function parseOrder(body) {
  const name = text(body.name);
  const mobile = text(body.mobile);
  const address = text(body.address);
  const drinkId = text(body.drinkId);
  const size = text(body.size);
  const rawQty = body.quantity;
  const quantity =
    typeof rawQty === "number" ? rawQty : typeof rawQty === "string" && /^\d+$/.test(rawQty.trim()) ? Number(rawQty) : NaN;

  const errors = {};
  if (!name) errors.name = "Please fill all fields";
  if (!address) errors.address = "Please fill all fields";
  if (!drinkId) errors.drinkId = "Please fill all fields";
  if (!mobile) errors.mobile = "Please fill all fields";
  else if (!MOBILE.test(mobile)) errors.mobile = "Mobile number must be 10 digits";
  if (!Number.isSafeInteger(quantity) || quantity < 1) errors.quantity = "Invalid quantity";
  if (!size) errors.size = "Please fill all fields";
  else if (!SIZES.includes(size)) errors.size = "Invalid size";
  if (drinkId && !mongoose.isValidObjectId(drinkId)) errors.drinkId = "Invalid drink id";
  if (name.length > 80) errors.name = "Name is too long";
  if (address.length > 300) errors.address = "Address is too long";

  if (Object.keys(errors).length) {
    const missing = Object.values(errors).includes("Please fill all fields");
    throw new HttpError(400, missing ? "Please fill all fields" : Object.values(errors)[0], errors);
  }
  return { name, mobile, address, drinkId, size, quantity };
}

// One attempt at placing an order. With a session everything is one transaction;
// without one, the stock change is undone by hand if a later step fails.
async function placeOrder(input, session) {
  const opts = session ? { session } : {};
  const { name, mobile, address, drinkId, size, quantity } = input;

  // Stock check + reduce stock in ONE atomic operation: it only matches when enough stock is left.
  const drink = await Drink.findOneAndUpdate(
    { _id: drinkId, stock: { $gte: quantity } },
    { $inc: { stock: -quantity } },
    { new: true, ...opts }
  ).lean();
  if (!drink) {
    const exists = await Drink.exists({ _id: drinkId }).session(session);
    throw exists ? new HttpError(409, "Out of stock") : new HttpError(404, "Drink not found");
  }

  try {
    if (!Number.isFinite(drink.price) || drink.price < 0) throw new HttpError(500, "This drink has no valid price");

    // Save / update the customer (matched by mobile number).
    const upsert = () =>
      Customer.findOneAndUpdate(
        { mobile },
        { $set: { name, mobile, address } },
        { upsert: true, new: true, runValidators: true, ...opts }
      ).lean();
    let customer;
    try {
      customer = await upsert();
    } catch (err) {
      // Two first orders from the same new mobile at the same moment: the second one retries.
      if (session || !isDuplicate(err, "mobile")) throw err;
      customer = await upsert();
    }

    const [order] = await Order.create(
      [
        {
          orderId: generateOrderId(),
          customer: customer._id,
          drink: drink._id,
          customerName: name,
          mobile,
          address,
          drinkName: drink.name,
          size,
          quantity,
          price: drink.price,
          totalAmount: drink.price * quantity, // always calculated on the server
          status: "Received",
          orderDate: new Date(),
        },
      ],
      opts
    );
    return order.toObject();
  } catch (err) {
    // No transaction: put the stock back so it never drops without an order existing.
    if (!session) await Drink.updateOne({ _id: drink._id }, { $inc: { stock: quantity } });
    throw err;
  }
}

// ---- Staff: every order (Kitchen page) ----
router.get(
  "/",
  requireStaff,
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.status !== undefined) {
      if (!STATUSES.includes(req.query.status)) throw new HttpError(400, "Invalid status");
      filter.status = req.query.status;
    }
    const orders = await Order.find(filter).sort({ orderDate: -1, _id: -1 }).lean();
    res.json(orders.map(toOrder));
  })
);

// ---- Public: all orders of one customer ----
router.get(
  "/customer/:mobile",
  asyncHandler(async (req, res) => {
    const { mobile } = req.params;
    if (!MOBILE.test(mobile)) throw new HttpError(400, "Mobile number must be 10 digits");
    const orders = await Order.find({ mobile }).sort({ orderDate: -1, _id: -1 }).lean();
    res.json(orders.map(toTrackedOrder));
  })
);

// ---- Public: place an order ----
router.post(
  "/",
  asyncHandler(async (req, res) => {
    const input = parseOrder(req.body ?? {});
    let order;
    for (let attempt = 1; ; attempt++) {
      try {
        order = await withOptionalTransaction((session) => placeOrder(input, session));
        break;
      } catch (err) {
        // Extremely unlikely order-number clash: try again with a new number.
        if (isDuplicate(err, "orderId") && attempt < 5) continue;
        throw err;
      }
    }
    res.status(201).json(toOrder(order));
  })
);

// ---- Staff: move the status strictly Received -> Being Prepared -> Delivered ----
router.patch(
  "/:id/status",
  requireStaff,
  asyncHandler(async (req, res) => {
    const filter = orderFilter(req.params.id);
    const status = req.body?.status;
    if (!STATUSES.includes(status)) throw new HttpError(400, "Invalid status");

    const order = await Order.findOne(filter).lean();
    if (!order) throw new HttpError(404, "Order not found");

    const allowed = NEXT_STATUS[order.status];
    if (status !== allowed) {
      throw new HttpError(
        409,
        allowed
          ? `Invalid status change: an order that is "${order.status}" can only move to "${allowed}"`
          : `Invalid status change: this order is already "${order.status}"`
      );
    }

    // Only succeeds if the order is still in the status we just read.
    const updated = await Order.findOneAndUpdate(
      { _id: order._id, status: order.status },
      { $set: { status } },
      { new: true }
    ).lean();
    if (!updated) throw new HttpError(409, "This order was just changed by someone else. Please refresh.");

    res.json({ message: `Status updated to ${status}`, order: toOrder(updated) });
  })
);

// ---- Public: cancel = delete the order (only while Received) and restore the stock ----
router.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const filter = orderFilter(req.params.id);

    const cancelled = await withOptionalTransaction(async (session) => {
      const opts = session ? { session } : {};
      // Atomic: only one request can ever delete the order, so stock is restored exactly once.
      const order = await Order.findOneAndDelete({ ...filter, status: "Received" }, opts).lean();
      if (!order) return null;
      const drinkId = order.drink || order.drinkId; // drinkId = pre-migration field name
      if (drinkId) await Drink.updateOne({ _id: drinkId }, { $inc: { stock: order.quantity } }, opts);
      return order;
    });

    if (!cancelled) {
      const exists = await Order.exists(filter);
      throw exists
        ? new HttpError(409, "Order can only be cancelled while status is Received")
        : new HttpError(404, "Order not found");
    }
    res.json({ message: `Order ${cancelled.orderId} cancelled. Stock restored.` });
  })
);

export default router;
