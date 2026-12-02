import mongoose from "mongoose";

const drinkSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, "Name is required"], trim: true, maxlength: 80 },
    description: { type: String, trim: true, default: "", maxlength: 500 },
    category: { type: String, enum: { values: ["Hot", "Cold"], message: "Category must be Hot or Cold" } },
    price: { type: Number, required: [true, "Price is required"], min: [0, "Price cannot be negative"] },
    image: { type: String, trim: true, default: "" },
    stock: {
      type: Number,
      required: true,
      default: 0,
      min: [0, "Stock cannot be negative"],
      validate: { validator: Number.isInteger, message: "Stock must be a whole number" },
    },
  },
  { collection: "drinks", versionKey: false, autoIndex: false }
);

export default mongoose.model("Drink", drinkSchema);
