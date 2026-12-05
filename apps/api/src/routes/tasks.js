import { Router } from "express";
import { query, transaction } from "../db.js";
import { auth, owner } from "../middleware/auth.js";
import { taskPermissions } from "../utils/permissions.js";
import { taskCreateSchema, taskUpdateSchema } from "../validation.js";

const r = Router();
r.use(auth);

r.get("/", async (req, res, next) => {
  try {
    const result = await query(
      "SELECT t.*, p.name AS project_name, u.full_name AS assignee_name " +
      "FROM tasks t JOIN projects p ON p.id = t.project_id LEFT JOIN users u ON u.id = t.assignee_id " +
      "WHERE p.owner_id = $1 OR t.assignee_id = $1 " +
      "ORDER BY (t.status = 'done'), t.due_date NULLS LAST, t.updated_at DESC",
      [req.user.id]
    );
    return res.json({ tasks: result.rows });
  } catch (error) {
    return next(error);
  }
});

r.post("/", owner, async (req, res, next) => {
  try {
    const data = taskCreateSchema.parse(req.body);
    const project = await query("SELECT id FROM projects WHERE id=$1 AND owner_id=$2", [data.projectId, req.user.id]);
    if (!project.rowCount) return res.status(404).json({ error: "Project not found" });

    if (data.assigneeId !== undefined && data.assigneeId !== null) {
      const member = await query(
        "SELECT 1 FROM project_members WHERE project_id=$1 AND user_id=$2",
        [data.projectId, data.assigneeId]
      );
      if (!member.rowCount) {
        return res.status(400).json({ error: "Add the person to the project before assigning tasks" });
      }
    }

    const task = await transaction(async client => {
      const result = await client.query(
        "INSERT INTO tasks(project_id,title,description,priority,due_date,assignee_id,created_by) " +
        "VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *",
        [data.projectId, data.title, data.description, data.priority, data.dueDate || null, data.assigneeId ?? null, req.user.id]
      );
      const created = result.rows[0];
      await client.query(
        "INSERT INTO activity_logs(actor_id,project_id,task_id,action,details) VALUES($1,$2,$3,'task.created',$4)",
        [req.user.id, data.projectId, created.id, JSON.stringify({ title: data.title })]
      );
      return created;
    });
    return res.status(201).json({ task });
  } catch (error) {
    return next(error);
  }
});

r.patch("/:id", async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: "Invalid task id" });
    const data = taskUpdateSchema.parse(req.body);
    const lookup = await query(
      "SELECT t.*, p.owner_id FROM tasks t JOIN projects p ON p.id=t.project_id WHERE t.id=$1",
      [id]
    );
    if (!lookup.rowCount) return res.status(404).json({ error: "Task not found" });

    const current = lookup.rows[0];
    const access = taskPermissions(req.user, current);
    if (!access.canChangeStatus) {
      return res.status(403).json({ error: "You can only update tasks assigned to you" });
    }
    if (!access.canManageDetails && Object.keys(data).some(field => field !== "status")) {
      return res.status(403).json({ error: "Staff can only change task status" });
    }

    if (access.isProjectOwner && data.assigneeId !== undefined && data.assigneeId !== null) {
      const member = await query(
        "SELECT 1 FROM project_members WHERE project_id=$1 AND user_id=$2",
        [current.project_id, data.assigneeId]
      );
      if (!member.rowCount) return res.status(400).json({ error: "Assignee is not a project member" });
    }

    const task = await transaction(async client => {
      const result = await client.query(
        "UPDATE tasks SET title=COALESCE($1,title), description=COALESCE($2,description), " +
        "status=COALESCE($3,status), priority=COALESCE($4,priority), " +
        "due_date=CASE WHEN $5::boolean THEN $6::date ELSE due_date END, " +
        "assignee_id=CASE WHEN $7::boolean THEN $8::bigint ELSE assignee_id END, " +
        "completed_at=CASE WHEN $3::text='done' AND status<>'done' THEN NOW() " +
        "WHEN $3::text IS NOT NULL AND $3::text<>'done' THEN NULL ELSE completed_at END, " +
        "updated_at=NOW() WHERE id=$9 RETURNING *",
        [data.title ?? null, data.description ?? null, data.status ?? null, data.priority ?? null,
          data.dueDate !== undefined, data.dueDate ?? null, data.assigneeId !== undefined,
          data.assigneeId ?? null, id]
      );
      const updated = result.rows[0];
      await client.query(
        "INSERT INTO activity_logs(actor_id,project_id,task_id,action,details) VALUES($1,$2,$3,'task.updated',$4)",
        [req.user.id, current.project_id, id, JSON.stringify({
          taskTitle: current.title,
          previousStatus: current.status,
          status: updated.status,
          fields: Object.keys(data)
        })]
      );
      return updated;
    });

    return res.json({ task });
  } catch (error) {
    return next(error);
  }
});

r.delete("/:id", owner, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: "Invalid task id" });
    const lookup = await query(
      "SELECT t.id,t.title,t.project_id,t.status FROM tasks t JOIN projects p ON p.id=t.project_id " +
      "WHERE t.id=$1 AND p.owner_id=$2",
      [id, req.user.id]
    );
    if (!lookup.rowCount) return res.status(404).json({ error: "Task not found" });

    await transaction(async client => {
      const task = lookup.rows[0];
      await client.query(
        "INSERT INTO activity_logs(actor_id,project_id,task_id,action,details) VALUES($1,$2,$3,'task.deleted',$4)",
        [req.user.id, task.project_id, task.id, JSON.stringify({ taskTitle: task.title, previousStatus: task.status })]
      );
      await client.query("DELETE FROM tasks WHERE id=$1", [id]);
    });
    return res.json({ success: true });
  } catch (error) {
    return next(error);
  }
});

export default r;
