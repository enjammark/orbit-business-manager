import { Router } from "express";
import { query, transaction } from "../db.js";
import { auth, owner } from "../middleware/auth.js";
import { progressPercent } from "../utils/progress.js";
import { projectCreateSchema, projectUpdateSchema } from "../validation.js";

const r = Router();
r.use(auth);

r.get("/", async (req, res, next) => {
  try {
    const result = await query(
      "SELECT p.*, u.full_name AS owner_name, COUNT(t.id)::int AS task_count, COUNT(t.id) FILTER (WHERE t.status = 'done')::int AS completed_tasks " +
      "FROM projects p JOIN users u ON u.id = p.owner_id LEFT JOIN tasks t ON t.project_id = p.id " +
      "WHERE p.owner_id = $1 OR EXISTS (SELECT 1 FROM project_members m WHERE m.project_id = p.id AND m.user_id = $1) " +
      "GROUP BY p.id, u.full_name ORDER BY p.updated_at DESC",
      [req.user.id]
    );
    return res.json({
      projects: result.rows.map(project => ({
        ...project,
        progress: progressPercent(project.completed_tasks, project.task_count)
      }))
    });
  } catch (error) {
    return next(error);
  }
});

r.post("/", owner, async (req, res, next) => {
  try {
    const data = projectCreateSchema.parse(req.body);
    const project = await transaction(async client => {
      const result = await client.query(
        "INSERT INTO projects(name,description,status,due_date,owner_id) VALUES($1,$2,$3,$4,$5) RETURNING *",
        [data.name, data.description, data.status, data.dueDate || null, req.user.id]
      );
      const created = result.rows[0];
      await client.query(
        "INSERT INTO project_members(project_id,user_id,member_role) VALUES($1,$2,'owner') ON CONFLICT DO NOTHING",
        [created.id, req.user.id]
      );
      await client.query(
        "INSERT INTO activity_logs(actor_id,project_id,action,details) VALUES($1,$2,'project.created',$3)",
        [req.user.id, created.id, JSON.stringify({ name: data.name })]
      );
      return created;
    });
    return res.status(201).json({ project });
  } catch (error) {
    return next(error);
  }
});

r.patch("/:id", owner, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: "Invalid project id" });
    const data = projectUpdateSchema.parse(req.body);

    const project = await transaction(async client => {
      const result = await client.query(
        "UPDATE projects SET name=COALESCE($1,name), description=COALESCE($2,description), " +
        "status=COALESCE($3,status), due_date=CASE WHEN $4::boolean THEN $5::date ELSE due_date END, updated_at=NOW() " +
        "WHERE id=$6 AND owner_id=$7 RETURNING *",
        [data.name ?? null, data.description ?? null, data.status ?? null, data.dueDate !== undefined, data.dueDate ?? null, id, req.user.id]
      );
      if (result.rowCount) {
        await client.query(
          "INSERT INTO activity_logs(actor_id,project_id,action,details) VALUES($1,$2,'project.updated',$3)",
          [req.user.id, id, JSON.stringify({ fields: Object.keys(data), status: result.rows[0].status })]
        );
      }
      return result.rows[0] || null;
    });

    if (!project) return res.status(404).json({ error: "Project not found" });
    return res.json({ project });
  } catch (error) {
    return next(error);
  }
});

r.delete("/:id", owner, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: "Invalid project id" });
    const result = await query(
      "DELETE FROM projects WHERE id=$1 AND owner_id=$2 RETURNING id",
      [id, req.user.id]
    );
    if (!result.rowCount) return res.status(404).json({ error: "Project not found" });
    return res.json({ success: true });
  } catch (error) {
    return next(error);
  }
});

export default r;
