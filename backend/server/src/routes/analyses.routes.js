import { Router } from "express";
import User from "../models/User.js";
import Analysis from "../models/Analysis.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth);

router.post("/", async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user?.consent?.imageProcessing)
    return res.status(403).json({ message: "Please complete onboarding and accept image-processing consent first." });

  const analysis = await Analysis.create({ userId: req.user.id });
  res.status(201).json({ id: analysis.id, status: analysis.status, createdAt: analysis.createdAt });
});

export default router;