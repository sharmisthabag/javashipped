import mongoose from "mongoose";

const customerSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, "Name is required"], trim: true, maxlength: 80 },
    mobile: {
      type: String,
      required: [true, "Mobile number is required"],
      unique: true,
      match: [/^\d{10}$/, "Mobile number must be 10 digits"],
    },
    address: { type: String, required: [true, "Address is required"], trim: true, maxlength: 300 },
  },
  { collection: "customers", versionKey: false, autoIndex: false }
);

export default mongoose.model("Customer", customerSchema);
