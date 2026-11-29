import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { connectDB } from "./config/db.js";

const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL?.split(",") || "*" }));
app.use(express.json({ limit: "1mb" }));
app.use(morgan("dev"));

app.use(async (req, res, next) => {
  try { await connectDB(); next(); } catch (e) { next(e); }
});

app.get("/", (req, res) => res.json({ name: "DermaCare API", status: "ok" }));
app.get("/api/health", (req, res) => res.json({ status: "healthy" }));

app.use((req, res) => res.status(404).json({ message: "Route not found" }));
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ message: err.message || "Server error" });
});

export default app;