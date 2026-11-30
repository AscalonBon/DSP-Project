import mongoose from "mongoose";

const skinProfileSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    skinType: { type: String, enum: ["dry", "oily", "combination", "normal", "sensitive", "unsure"], default: "unsure" },
    concerns: { type: [String], default: [] },
    sensitivities: { type: String, default: "", maxlength: 200 },
  },
  { timestamps: true }
);

export default mongoose.models.SkinProfile || mongoose.model("SkinProfile", skinProfileSchema);