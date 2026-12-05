import { Router } from "express";
import { query } from "../db.js";
import { auth } from "../middleware/auth.js";

const r = Router();
r.use(auth);

r.get("/", async (req, res, next) => {
  try {
    const rawLimit = typeof req.query.limit === "string" ? Number(req.query.limit) : 20;
    const limit = Number.isSafeInteger(rawLimit) ? Math.min(50, Math.max(1, rawLimit)) : 20;
    const result = await query(
      "SELECT a.id,a.action,a.details,a.created_at,COALESCE(actor.full_name,'Former user') AS actor_name," +
      "p.name AS project_name,t.title AS task_title " +
      "FROM activity_logs a LEFT JOIN users actor ON actor.id=a.actor_id " +
      "LEFT JOIN projects p ON p.id=a.project_id LEFT JOIN tasks t ON t.id=a.task_id " +
      "WHERE p.owner_id=$1 OR EXISTS " +
      "(SELECT 1 FROM project_members m WHERE m.project_id=p.id AND m.user_id=$1) " +
      "ORDER BY a.created_at DESC,a.id DESC LIMIT $2",
      [req.user.id, limit]
    );
    return res.json({ activities: result.rows });
  } catch (error) {
    return next(error);
  }
});

export default r;
