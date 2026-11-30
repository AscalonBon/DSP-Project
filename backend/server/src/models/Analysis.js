import mongoose from "mongoose";

const analysisSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    status: { type: String, enum: ["pending", "processing", "completed", "failed"], default: "pending" },
    imageRef: { type: mongoose.Schema.Types.ObjectId, default: null }, // set when the image is uploaded (Sprint 2)
    modelVersion: String,
    result: {
      label: String,
      confidence: Number,
      uncertain: Boolean,
      topPredictions: [{ label: String, confidence: Number }],
    },
    error: String,
  },
  { timestamps: true }
);

export default mongoose.models.Analysis || mongoose.model("Analysis", analysisSchema);