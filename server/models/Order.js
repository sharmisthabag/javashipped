import mongoose from "mongoose";

export const STATUSES = ["Received", "Being Prepared", "Delivered"];
export const SIZES = ["Small", "Medium", "Large"];
// The only allowed move from each status.
export const NEXT_STATUS = { Received: "Being Prepared", "Being Prepared": "Delivered" };

const orderSchema = new mongoose.Schema(
  {
    orderId: { type: String, required: true, unique: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: "Customer", required: true },
    drink: { type: mongoose.Schema.Types.ObjectId, ref: "Drink", required: true },
    // Snapshots, so an order still reads correctly if the drink or customer changes later.
    customerName: { type: String, required: true, trim: true },
    mobile: { type: String, required: true, match: [/^\d{10}$/, "Mobile number must be 10 digits"], index: true },
    address: { type: String, required: true, trim: true },
    drinkName: { type: String, required: true },
    size: { type: String, required: true, enum: { values: SIZES, message: "Invalid size" } },
    quantity: {
      type: Number,
      required: true,
      min: [1, "Invalid quantity"],
      validate: { validator: Number.isInteger, message: "Invalid quantity" },
    },
    price: { type: Number, required: true, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    status: { type: String, required: true, enum: STATUSES, default: "Received" },
    orderDate: { type: Date, required: true, default: Date.now, index: true },
  },
  { collection: "orders", versionKey: false, autoIndex: false }
);

export default mongoose.model("Order", orderSchema);
