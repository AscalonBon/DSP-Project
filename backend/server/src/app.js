import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import authRoutes from "./routes/auth.routes.js";
import User from "./models/User.js";
import meRoutes from "./routes/me.routes.js";
import analysisRoutes from "./routes/analyses.routes.js";
import { requireAuth } from "./middleware/auth.js";
import { connectDB } from "./config/db.js";
import Feedback from "./models/Feedback.js";
import Analysis from "./models/Analysis.js";
import { requireRole } from "./middleware/auth.js";

const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL?.split(",") ?? "http://localhost:5173", credentials: true }));
app.use(cookieParser());
app.use(express.json({ limit: "1mb" }));
app.use(morgan("dev"));

app.use(async (req, res, next) => {
  try { await connectDB(); next(); } catch (e) { next(e); }
});

app.get("/", (req, res) => res.json({ name: "DermaCare API", status: "ok" }));
app.get("/api/health", (req, res) => res.json({
  status: "healthy",
  analysisMode: process.env.ANALYSIS_MODE ?? "demo",
}));

app.use("/api/auth", authRoutes);
app.get("/api/me", requireAuth, async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) return res.status(404).json({ message: "User not found" });
  res.json({ id: user.id, name: user.name, email: user.email, role: user.role, onboarded: Boolean(user.consent?.acceptedAt) });
});

app.use("/api/me", meRoutes);
app.use("/api/analyses", analysisRoutes); 

app.post("/api/feedback", requireAuth, async (req, res) => {
  const allowedCategories = new Set(["helpful", "incorrect", "photo", "other"]);
  const { analysisId, rating, category, comment = "" } = req.body ?? {};
  if (!mongoose.isValidObjectId(analysisId))
    return res.status(400).json({ message: "Invalid analysis ID." });
  const analysis = await Analysis.findOne({ _id: analysisId, userId: req.user.id });
  if (!analysis) return res.status(404).json({ message: "Analysis not found." });
  if (!Number.isInteger(rating) || rating < 1 || rating > 5)
    return res.status(400).json({ message: "Rating must be from 1 to 5." });
  if (!allowedCategories.has(category))
    return res.status(400).json({ message: "Invalid feedback category." });
  if (typeof comment !== "string" || comment.length > 500)
    return res.status(400).json({ message: "Comment must be 500 characters or fewer." });
  const feedback = await Feedback.findOneAndUpdate(
    { analysisId: analysis._id, userId: req.user.id },
    { $set: { rating, category, comment: comment.trim() } },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
  );
  res.status(201).json({ id: feedback.id });
});

app.get("/api/admin/metrics", requireAuth, requireRole("admin"), async (_req, res) => {
  const [users, analyses, feedback] = await Promise.all([
    User.countDocuments(),
    Analysis.aggregate([
      { $group: {
        _id: null,
        total: { $sum: 1 },
        completed: { $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] } },
        failed: { $sum: { $cond: [{ $eq: ["$status", "failed"] }, 1, 0] } },
      } },
    ]),
    Feedback.aggregate([
      { $group: {
        _id: null,
        count: { $sum: 1 },
        avgRating: { $avg: "$rating" },
        incorrectReports: { $sum: { $cond: [{ $eq: ["$category", "incorrect"] }, 1, 0] } },
      } },
    ]),
  ]);
  const analysisMetrics = analyses[0] ?? { total: 0, completed: 0, failed: 0 };
  const feedbackMetrics = feedback[0] ?? { count: 0, avgRating: 0, incorrectReports: 0 };
  res.json({
    users,
    analyses: analysisMetrics.total,
    completedAnalyses: analysisMetrics.completed,
    failedAnalyses: analysisMetrics.failed,
    feedbackCount: feedbackMetrics.count,
    avgRating: Number(feedbackMetrics.avgRating.toFixed(2)),
    incorrectReports: feedbackMetrics.incorrectReports,
  });
});

app.get("/api/admin/analyses", requireAuth, requireRole("admin"), async (req, res) => {
  const analyses = await Analysis.find()
    .populate("userId", "name email")
    .sort({ createdAt: -1 })
    .limit(100);
  res.json({
    items: analyses.map((analysis) => ({
      ...analysis.toObject(),
      user: analysis.userId,
    })),
  });
});
app.use((req, res) => res.status(404).json({ message: "Route not found" }));
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ message: err.message || "Server error" });
});

export default app;