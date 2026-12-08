import { Router } from "express";
import { execFile } from "node:child_process";
import multer from "multer";
import mongoose from "mongoose";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import User from "../models/User.js";
import Analysis from "../models/Analysis.js";
import { requireAuth } from "../middleware/auth.js";
import { recommendationsFor } from "../utils/recommendations.js";
import Feedback from "../models/Feedback.js";

const router = Router();
router.use(requireAuth);
const execFileAsync = promisify(execFile);
const demoProcessorPath = fileURLToPath(new URL("../../../../proc-api/proc.py", import.meta.url));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype))
      return cb(new multer.MulterError("LIMIT_UNEXPECTED_FILE", file.fieldname));
    cb(null, true);
  },
});

function bucket() {
  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: "analysis-images" });
}

async function storeImage(analysisId, userId, buffer, mimeType) {
  return new Promise((resolve, reject) => {
    const stream = bucket().openUploadStream(`${analysisId}.jpg`, {
      metadata: { analysisId: String(analysisId), userId: String(userId), mimeType },
      contentType: mimeType,
    });
    stream.on("error", reject);
    stream.on("finish", () => resolve(stream.id));
    stream.end(buffer);
  });
}

async function deleteImage(imageRef) {
  if (!imageRef) return;
  await bucket().delete(imageRef).catch((error) => {
    if (error?.code !== "ENOENT") throw error;
  });
}

async function runDemoProcessor() {
  let payload;
  if (process.env.DEMO_PROCESSOR_URL) {
    if (!process.env.DEMO_PROCESSOR_API_KEY)
      throw new Error("Demo processor credentials are not configured.");
    const response = await fetch(
      `${process.env.DEMO_PROCESSOR_URL.replace(/\/$/, "")}/predict`,
      {
        method: "POST",
        headers: { "X-Demo-Processor-Key": process.env.DEMO_PROCESSOR_API_KEY },
      }
    );
    payload = await response.json().catch(() => ({}));
    if (!response.ok)
      throw new Error(payload.detail || "The demo processor request failed.");
  } else {
    if (process.env.VERCEL)
      throw new Error("DEMO_PROCESSOR_URL and DEMO_PROCESSOR_API_KEY must be configured on Vercel.");
    const python = process.env.PYTHON_EXECUTABLE || "python";
    const { stdout } = await execFileAsync(python, [demoProcessorPath], {
      timeout: 5000,
      maxBuffer: 16 * 1024,
    });
    payload = JSON.parse(stdout);
  }

  if (
    payload.modelVersion !== "demo-random-v1" ||
    payload.label !== "unable_to_assess" ||
    typeof payload.demoTopic !== "string" ||
    typeof payload.demoResponse !== "string"
  ) {
    throw new Error("The demo processor returned an invalid response.");
  }
  return payload;
}

async function requestAIService(file) {
  if (!process.env.AI_SERVICE_URL || !process.env.AI_SERVICE_API_KEY)
    throw new Error("AI service is not configured.");

  const form = new FormData();
  form.append("image", new Blob([file.buffer], { type: file.mimetype }), "skin.jpg");
  const response = await fetch(`${process.env.AI_SERVICE_URL.replace(/\/$/, "")}/predict`, {
    method: "POST",
    headers: { "X-AI-Service-Key": process.env.AI_SERVICE_API_KEY },
    body: form,
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(payload.detail || "The AI analysis could not be completed.");
  return payload;
}

async function findOwnedAnalysis(req, res) {
  const analysis = await Analysis.findOne({ _id: req.params.id, userId: req.user.id });
  if (!analysis) {
    res.status(404).json({ message: "Analysis not found." });
    return null;
  }
  return analysis;
}

router.post("/", async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user?.consent?.imageProcessing)
    return res.status(403).json({ message: "Please complete onboarding and accept image-processing consent first." });

  const analysis = await Analysis.create({ userId: req.user.id });
  res.status(201).json({ id: analysis.id, status: analysis.status, createdAt: analysis.createdAt });
});

router.post("/:id/image", (req, res, next) => {
  upload.single("image")(req, res, (error) => {
    if (error instanceof multer.MulterError)
      return res.status(error.code === "LIMIT_FILE_SIZE" ? 413 : 400).json({
        message: error.code === "LIMIT_FILE_SIZE" ? "Image exceeds the 15 MB limit." : "Invalid image upload.",
      });
    if (error) return next(error);
    next();
  });
}, async (req, res, next) => {
  try {
    const analysis = await findOwnedAnalysis(req, res);
    if (!analysis) return;
    if (!req.file) return res.status(400).json({ message: "An image file is required." });
    if (analysis.status !== "pending" && analysis.status !== "failed")
      return res.status(409).json({ message: "This analysis already has an image." });

    if (analysis.status === "failed" && analysis.imageRef)
      await deleteImage(analysis.imageRef);

    analysis.status = "processing";
    analysis.error = undefined;
    await analysis.save();

    const imageRef = await storeImage(analysis._id, req.user.id, req.file.buffer, req.file.mimetype);
    analysis.imageRef = imageRef;
    await analysis.save();

    const mode = process.env.ANALYSIS_MODE ?? "demo";
    let payload;
    if (mode === "demo") {
      payload = await runDemoProcessor();
    } else if (mode === "groq") {
      payload = await requestAIService(req.file);
    } else {
      throw new Error("ANALYSIS_MODE must be either demo or groq.");
    }

    const allowed = new Set([
      "small_bumps", "red_or_irritated_area", "dry_or_scaly_area", "pigmented_spot",
      "light_or_dark_patch", "other_visible_skin_change", "unable_to_assess",
    ]);
    if (!allowed.has(payload.label)) throw new Error("The AI service returned an invalid result.");

    analysis.status = "completed";
    analysis.modelVersion = payload.modelVersion;
    analysis.result = {
      label: payload.label,
      confidence: payload.confidence ?? undefined,
      uncertain: payload.uncertain !== false,
      redFlag: false,
      qualityWarnings: payload.qualityWarnings ?? [],
      topPredictions: payload.topPredictions ?? [],
      disclaimer: payload.disclaimer,
      demoTopic: mode === "demo" ? payload.demoTopic : undefined,
      demoResponse: mode === "demo" ? payload.demoResponse : undefined,
    };
    analysis.recommendations = mode === "demo"
      ? {
          contentVersion: "demo-random-v1",
          summary: "Demo mode does not generate personalized recommendations.",
          routine: [],
          care: [],
          safetyNotes: [],
        }
      : recommendationsFor(payload.label);
    await analysis.save();

    res.json({ id: analysis.id, status: analysis.status });
  } catch (error) {
    const analysisId = req.params.id;
    await Analysis.updateOne(
      { _id: analysisId, userId: req.user.id },
      { $set: { status: "failed", error: error.message || "The analysis could not be completed." } }
    ).catch(() => {});
    next(error);
  }
});

router.get("/", async (req, res) => {
  const analyses = await Analysis.find({ userId: req.user.id }).sort({ createdAt: -1 });
  res.json({ items: analyses });
});

router.get("/:id", async (req, res) => {
  const analysis = await findOwnedAnalysis(req, res);
  if (analysis) res.json(analysis);
});

router.get("/:id/image", async (req, res) => {
  const analysis = await findOwnedAnalysis(req, res);
  if (!analysis?.imageRef) return res.status(404).json({ message: "Image not found." });
  res.set("Cache-Control", "private, no-store");
  const download = bucket().openDownloadStream(analysis.imageRef);
  download.on("error", () => res.status(404).json({ message: "Image not found." }));
  download.pipe(res);
});

router.delete("/:id", async (req, res) => {
  const analysis = await findOwnedAnalysis(req, res);
  if (!analysis) return;
  await deleteImage(analysis.imageRef);
  await Feedback.deleteMany({ analysisId: analysis._id });
  await Analysis.deleteOne({ _id: analysis._id });
  res.json({ message: "Analysis deleted." });
});

export default router;