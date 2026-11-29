import jwt from "jsonwebtoken";
import crypto from "crypto";

export const signAccess = (user) =>
  jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, { expiresIn: "15m" });

export const signRefresh = (user) =>
  jwt.sign({ sub: user.id }, process.env.JWT_REFRESH_SECRET, { expiresIn: "7d" });

export const hashToken = (t) => crypto.createHash("sha256").update(t).digest("hex");