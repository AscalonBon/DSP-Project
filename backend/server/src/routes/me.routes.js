import { Router } from "express";
import { z } from "zod";
import User from "../models/User.js";
import SkinProfile from "../models/SkinProfile.js";
import Analysis from "../models/Analysis.js";
import Feedback from "../models/Feedback.js";
import mongoose from "mongoose";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth);

const CONSENT_VERSION = "2026-12-01"; // update when docs/privacy.md changes

const profileSchema = z.object({
  skinType: z.enum(["dry", "oily", "combination", "normal", "sensitive", "unsure"]).default("unsure"),
  concerns: z.array(z.string().trim().max(50)).max(10).default([]),
  sensitivities: z.string().trim().max(200).default(""),
  consent: z.object({
    imageProcessing: z.boolean(),
    modelImprovement: z.boolean().default(false),
  }),
});

router.get("/profile", async (req, res) => {
  const [profile, user] = await Promise.all([
    SkinProfile.findOne({ userId: req.user.id }),
    User.findById(req.user.id),
  ]);
  res.json({ profile, consent: user?.consent ?? null });
});

router.put("/profile", async (req, res) => {
  const parsed = profileSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid profile data." });
  const { consent, ...profileData } = parsed.data;

  const profile = await SkinProfile.findOneAndUpdate(
    { userId: req.user.id },
    { $set: profileData },
    { upsert: true, returnDocument: "after", runValidators: true }
  );
  const user = await User.findByIdAndUpdate(
    req.user.id,
    { consent: { version: CONSENT_VERSION, ...consent, acceptedAt: new Date() } },
    { returnDocument: "after" }
  );
  res.json({ profile, consent: user.consent });
});

router.delete("/", async (req, res) => {
  const analyses = await Analysis.find({ userId: req.user.id }, "imageRef");
  const bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: "analysis-images" });
  await Promise.all(analyses.map(async (analysis) => {
    if (!analysis.imageRef) return;
    await bucket.delete(analysis.imageRef).catch((error) => {
      if (error?.code !== "ENOENT") throw error;
    });
  }));
  await Feedback.deleteMany({ userId: req.user.id });
  await Analysis.deleteMany({ userId: req.user.id });
  await SkinProfile.deleteMany({ userId: req.user.id });
  await User.deleteOne({ _id: req.user.id });
  res.json({ message: "Account and data deleted." });
});

export default router;