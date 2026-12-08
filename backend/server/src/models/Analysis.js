import mongoose from "mongoose";

const analysisSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    status: { type: String, enum: ["pending", "processing", "completed", "failed"], default: "pending" },
    imageRef: { type: mongoose.Schema.Types.ObjectId, default: null },
    modelVersion: String,
    result: {
      label: String,
      confidence: Number,
      uncertain: Boolean,
      redFlag: { type: Boolean, default: false },
      qualityWarnings: [String],
      topPredictions: [{ label: String, confidence: Number }],
      disclaimer: String,
      demoTopic: String,
      demoResponse: String,
    },
    recommendations: {
      contentVersion: { type: String, default: "groq-education-v1" },
      summary: String,
      routine: [String],
      care: [String],
      safetyNotes: [String],
    },
    error: String,
  },
  { timestamps: true }
);

export default mongoose.models.Analysis || mongoose.model("Analysis", analysisSchema);