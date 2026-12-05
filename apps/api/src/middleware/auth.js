import jwt from "jsonwebtoken";
import { config } from "../config.js";

export function auth(req, res, next) {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Authentication required" });
  }

  try {
    const payload = jwt.verify(header.slice(7), config.jwtSecret, { algorithms: ["HS256"] });
    const id = Number(payload.sub);
    if (!Number.isSafeInteger(id) || id < 1 || !["owner", "staff"].includes(payload.role)) {
      return res.status(401).json({ error: "Session is invalid. Sign in again." });
    }
    req.user = { id, email: payload.email, role: payload.role, name: payload.name };
    return next();
  } catch {
    return res.status(401).json({ error: "Session expired. Sign in again." });
  }
}

export function owner(req, res, next) {
  if (req.user?.role !== "owner") {
    return res.status(403).json({ error: "Owner permission required" });
  }
  return next();
}
