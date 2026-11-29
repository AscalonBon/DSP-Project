import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import rateLimit from "express-rate-limit";
import User from "../models/User.js";
import { signAccess, signRefresh, hashToken } from "../utils/tokens.js";

const router = Router();
const isProd = process.env.NODE_ENV === "production";

router.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 30 }));

const registerSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(8).max(72),
});
const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });

const cookieOptions = {
  httpOnly: true,
  secure: isProd,
  sameSite: isProd ? "none" : "lax", // "none" needed when frontend and API are on different Vercel domains
  path: "/api/auth",
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

async function issueTokens(user, res) {
  const refreshToken = signRefresh(user);
  await User.updateOne({ _id: user._id }, { refreshTokenHash: hashToken(refreshToken) });
  res.cookie("refreshToken", refreshToken, cookieOptions);
  return signAccess(user);
}

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role });

router.post("/register", async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid name, email or password (min 8 characters)." });
  const { name, email, password } = parsed.data;

  if (await User.exists({ email: email.toLowerCase() }))
    return res.status(409).json({ message: "Email is already registered." });

  const user = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 12) });
  const accessToken = await issueTokens(user, res);
  res.status(201).json({ accessToken, user: publicUser(user) });
});

router.post("/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: "Invalid email or password." });

  const user = await User.findOne({ email: parsed.data.email.toLowerCase() }).select("+passwordHash");
  const ok = user && (await bcrypt.compare(parsed.data.password, user.passwordHash));
  if (!ok) return res.status(401).json({ message: "Invalid email or password." });

  const accessToken = await issueTokens(user, res);
  res.json({ accessToken, user: publicUser(user) });
});

router.post("/refresh", async (req, res) => {
  const token = req.cookies?.refreshToken;
  if (!token) return res.status(401).json({ message: "No refresh token" });
  try {
    const payload = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
    const user = await User.findById(payload.sub).select("+refreshTokenHash");
    if (!user || user.refreshTokenHash !== hashToken(token))
      return res.status(401).json({ message: "Refresh token revoked" });
    const accessToken = await issueTokens(user, res); // rotates the refresh token
    res.json({ accessToken, user: publicUser(user) });
  } catch {
    res.status(401).json({ message: "Invalid refresh token" });
  }
});

router.post("/logout", async (req, res) => {
  const token = req.cookies?.refreshToken;
  if (token) await User.updateOne({ refreshTokenHash: hashToken(token) }, { $unset: { refreshTokenHash: 1 } });
  res.clearCookie("refreshToken", { ...cookieOptions, maxAge: undefined });
  res.json({ message: "Logged out" });
});

export default router;