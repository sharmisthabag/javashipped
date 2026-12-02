import mongoose from "mongoose";

const staffSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, "Name is required"], trim: true, maxlength: 80 },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Please enter a valid email address"],
    },
    // bcrypt hash only - the plain password is never stored. Hidden from queries by default.
    passwordHash: { type: String, required: true, select: false },
    createdAt: { type: Date, default: Date.now },
  },
  { collection: "staff", versionKey: false, autoIndex: false }
);

// What the API is allowed to send back about a staff member (never the hash).
staffSchema.methods.toPublic = function () {
  return { id: this._id.toString(), name: this.name, email: this.email };
};

export default mongoose.model("Staff", staffSchema);
