import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import rateLimit from "express-rate-limit";
import { timingSafeEqual } from "node:crypto";
import { query } from "../db.js";
import { config } from "../config.js";
import { auth } from "../middleware/auth.js";
import { credentialsSchema, registrationSchema } from "../validation.js";

const r = Router();
const safe = user => ({ id: user.id, email: user.email, fullName: user.full_name, role: user.role });
const token = user => jwt.sign(
  { email: user.email, role: user.role, name: user.full_name },
  config.jwtSecret,
  { algorithm: "HS256", subject: String(user.id), expiresIn: config.jwtExpiresIn }
);
const dummyPasswordHash = bcrypt.hashSync("not-a-real-orbit-password", 12);

const authAttemptLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { error: "Too many unsuccessful attempts. Try again in 15 minutes." }
});

function secretMatches(provided, expected) {
  const left = Buffer.from(provided || "", "utf8");
  const right = Buffer.from(expected || "", "utf8");
  return left.length === right.length && timingSafeEqual(left, right);
}

r.post("/register", authAttemptLimiter, async (req, res, next) => {
  try {
    const data = registrationSchema.parse(req.body);
    const isOwner = Boolean(config.ownerEmail) && data.email === config.ownerEmail;
    if (isOwner && (!config.ownerSetupKey || !secretMatches(data.ownerSetupKey, config.ownerSetupKey))) {
      return res.status(403).json({ error: "The owner setup key is required or incorrect" });
    }

    const passwordHash = await bcrypt.hash(data.password, 12);
    const role = isOwner ? "owner" : "staff";
    const result = await query(
      "INSERT INTO users(full_name,email,password_hash,role) VALUES($1,$2,$3,$4) RETURNING id,email,full_name,role",
      [data.fullName, data.email, passwordHash, role]
    );
    return res.status(201).json({ token: token(result.rows[0]), user: safe(result.rows[0]) });
  } catch (error) {
    return next(error);
  }
});

r.post("/login", authAttemptLimiter, async (req, res, next) => {
  try {
    const data = credentialsSchema.parse(req.body);
    const result = await query(
      "SELECT id,email,full_name,password_hash,role FROM users WHERE email=$1",
      [data.email]
    );
    const user = result.rows[0];
    const passwordMatches = await bcrypt.compare(data.password, user?.password_hash || dummyPasswordHash);
    if (!user || !passwordMatches) {
      return res.status(401).json({ error: "Email or password is incorrect" });
    }
    return res.json({ token: token(user), user: safe(user) });
  } catch (error) {
    return next(error);
  }
});

r.get("/me", auth, async (req, res, next) => {
  try {
    const result = await query(
      "SELECT id,email,full_name,role FROM users WHERE id=$1",
      [req.user.id]
    );
    if (!result.rowCount) return res.status(401).json({ error: "Account not found" });
    return res.json({ user: safe(result.rows[0]) });
  } catch (error) {
    return next(error);
  }
});

export default r;
