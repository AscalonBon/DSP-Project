import express from "express";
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
app.get("/api/health", (req, res) => res.json({ status: "healthy" }));

app.use("/api/auth", authRoutes);
app.get("/api/me", requireAuth, async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) return res.status(404).json({ message: "User not found" });
  res.json({ id: user.id, name: user.name, email: user.email, role: user.role, onboarded: Boolean(user.consent?.acceptedAt) });
});

app.use("/api/me", meRoutes);
app.use("/api/analyses", analysisRoutes); 
app.use((req, res) => res.status(404).json({ message: "Route not found" }));
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ message: err.message || "Server error" });
});

export default app;