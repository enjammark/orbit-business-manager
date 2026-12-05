import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { config } from "./config.js";
import { pool, query } from "./db.js";
import { auth } from "./middleware/auth.js";
import { notFound, errors } from "./middleware/errors.js";
import authRoutes from "./routes/auth.js";
import projectRoutes from "./routes/projects.js";
import taskRoutes from "./routes/tasks.js";
import teamRoutes from "./routes/team.js";
import reportRoutes from "./routes/reports.js";
import activityRoutes from "./routes/activity.js";

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", config.trustProxy ? 1 : false);
app.use(helmet());
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || config.corsOrigins.includes("*") || config.corsOrigins.includes(origin)) {
      return callback(null, true);
    }
    const error = new Error("Origin not allowed");
    error.code = "ORIGIN_NOT_ALLOWED";
    return callback(error);
  }
}));
app.use(express.json({ limit: "1mb" }));
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false
}));

app.get("/api/health", async (_req, res) => {
  try {
    await query("SELECT 1");
    return res.json({
      app: "orbit-api",
      status: "ok",
      database: "connected",
      timestamp: new Date().toISOString()
    });
  } catch {
    return res.status(503).json({
      app: "orbit-api",
      status: "degraded",
      database: "unavailable"
    });
  }
});

app.use("/api/auth", authRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/team", teamRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/activity", activityRoutes);
app.get("/api/profile", auth, (req, res) => res.json({ user: req.user }));
app.use(notFound);
app.use(errors);

const server = app.listen(config.port, "0.0.0.0", () => {
  console.log("Orbit API listening on " + config.port);
});

async function stop() {
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}
process.on("SIGTERM", stop);
process.on("SIGINT", stop);

export default app;
