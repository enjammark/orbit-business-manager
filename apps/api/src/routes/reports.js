import { Router } from "express";
import { query } from "../db.js";
import { auth } from "../middleware/auth.js";

const r = Router();
r.use(auth);

r.get("/overview", async (req, res, next) => {
  try {
    const id = req.user.id;
    const isOwner = req.user.role === "owner";

    const projectSummary = isOwner
      ? query(
          `SELECT
             COUNT(*)::int AS total,
             COUNT(*) FILTER (WHERE status = 'active')::int AS active,
             COUNT(*) FILTER (WHERE status = 'completed')::int AS completed
           FROM projects
           WHERE owner_id = $1`,
          [id]
        )
      : query(
          `SELECT
             COUNT(DISTINCT p.id)::int AS total,
             COUNT(DISTINCT p.id) FILTER (WHERE p.status = 'active')::int AS active,
             COUNT(DISTINCT p.id) FILTER (WHERE p.status = 'completed')::int AS completed
           FROM projects p
           JOIN project_members pm ON pm.project_id = p.id
           WHERE pm.user_id = $1`,
          [id]
        );

    // Qualify task columns because projects also has status and updated_at columns.
    const taskSummary = isOwner
      ? query(
          `SELECT
             COUNT(*)::int AS total,
             COUNT(*) FILTER (WHERE t.status = 'done')::int AS completed,
             COUNT(*) FILTER (WHERE t.status <> 'done' AND t.due_date < CURRENT_DATE)::int AS overdue,
             COUNT(*) FILTER (WHERE t.status <> 'done')::int AS open
           FROM tasks t
           JOIN projects p ON p.id = t.project_id
           WHERE p.owner_id = $1`,
          [id]
        )
      : query(
          `SELECT
             COUNT(*)::int AS total,
             COUNT(*) FILTER (WHERE status = 'done')::int AS completed,
             COUNT(*) FILTER (WHERE status <> 'done' AND due_date < CURRENT_DATE)::int AS overdue,
             COUNT(*) FILTER (WHERE status <> 'done')::int AS open
           FROM tasks
           WHERE assignee_id = $1`,
          [id]
        );

    const teamSummary = isOwner
      ? query(
          `SELECT COUNT(DISTINCT u.id)::int AS total
           FROM users u
           JOIN project_members m ON m.user_id = u.id
           JOIN projects p ON p.id = m.project_id
           WHERE p.owner_id = $1 AND u.id <> $1`,
          [id]
        )
      : Promise.resolve({ rows: [{ total: 0 }] });

    const weeklySummary = isOwner
      ? query(
          `SELECT
             TO_CHAR(date_trunc('week', t.updated_at), 'Mon DD') AS week,
             COUNT(*)::int AS completed
           FROM tasks t
           JOIN projects p ON p.id = t.project_id
           WHERE p.owner_id = $1
             AND t.status = 'done'
             AND t.updated_at >= NOW() - INTERVAL '8 weeks'
           GROUP BY date_trunc('week', t.updated_at)
           ORDER BY date_trunc('week', t.updated_at)`,
          [id]
        )
      : query(
          `SELECT
             TO_CHAR(date_trunc('week', updated_at), 'Mon DD') AS week,
             COUNT(*)::int AS completed
           FROM tasks
           WHERE assignee_id = $1
             AND status = 'done'
             AND updated_at >= NOW() - INTERVAL '8 weeks'
           GROUP BY date_trunc('week', updated_at)
           ORDER BY date_trunc('week', updated_at)`,
          [id]
        );

    const prioritySummary = isOwner
      ? query(
          `SELECT t.priority, COUNT(*)::int AS count
           FROM tasks t
           JOIN projects p ON p.id = t.project_id
           WHERE p.owner_id = $1 AND t.status <> 'done'
           GROUP BY t.priority`,
          [id]
        )
      : query(
          `SELECT priority, COUNT(*)::int AS count
           FROM tasks
           WHERE assignee_id = $1 AND status <> 'done'
           GROUP BY priority`,
          [id]
        );

    const [projects, tasks, team, weekly, priorities] = await Promise.all([
      projectSummary,
      taskSummary,
      teamSummary,
      weeklySummary,
      prioritySummary
    ]);

    const taskTotals = tasks.rows[0];
    res.json({
      overview: {
        projects: projects.rows[0],
        tasks: taskTotals,
        team: team.rows[0],
        completionRate: taskTotals.total
          ? Math.round((taskTotals.completed * 100) / taskTotals.total)
          : 0,
        weekly: weekly.rows,
        priorities: priorities.rows
      }
    });
  } catch (error) {
    next(error);
  }
});

export default r;
