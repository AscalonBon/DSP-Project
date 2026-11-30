import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ["user", "admin"], default: "user" },
    consent: {
      version: String,
      imageProcessing: { type: Boolean, default: false },
      modelImprovement: { type: Boolean, default: false },
      acceptedAt: Date,
    },
    refreshTokenHash: { type: String, select: false },
  },
  { timestamps: true }
);

export default mongoose.models.User || mongoose.model("User", userSchema);