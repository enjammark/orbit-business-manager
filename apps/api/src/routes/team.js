import { Router } from "express";
import { query, transaction } from "../db.js";
import { auth, owner } from "../middleware/auth.js";
import { teamMemberSchema } from "../validation.js";

const r = Router();
r.use(auth, owner);

r.get("/", async (req, res, next) => {
  try {
    const result = await query(
      "SELECT u.id,u.full_name,u.email,u.role,COUNT(DISTINCT p.id)::int AS project_count," +
      "COUNT(DISTINCT t.id)::int AS task_count,COUNT(DISTINCT t.id) FILTER (WHERE t.status='done')::int AS completed_tasks " +
      "FROM users u LEFT JOIN project_members m ON m.user_id=u.id " +
      "LEFT JOIN projects p ON p.id=m.project_id AND p.owner_id=$1 " +
      "LEFT JOIN tasks t ON t.assignee_id=u.id AND t.project_id=p.id " +
      "WHERE u.id=$1 OR p.owner_id=$1 GROUP BY u.id ORDER BY u.full_name",
      [req.user.id]
    );
    return res.json({ members: result.rows });
  } catch (error) {
    return next(error);
  }
});

r.post("/projects/:projectId/members", async (req, res, next) => {
  try {
    const projectId = Number(req.params.projectId);
    if (!Number.isSafeInteger(projectId) || projectId < 1) return res.status(400).json({ error: "Invalid project id" });
    const data = teamMemberSchema.parse(req.body);
    const project = await query("SELECT id FROM projects WHERE id=$1 AND owner_id=$2", [projectId, req.user.id]);
    if (!project.rowCount) return res.status(404).json({ error: "Project not found" });

    const user = await query("SELECT id,email,full_name,role FROM users WHERE email=$1", [data.email]);
    if (!user.rowCount) return res.status(404).json({ error: "The user must register before being added" });

    const membership = await transaction(async client => {
      const inserted = await client.query(
        "INSERT INTO project_members(project_id,user_id,member_role) VALUES($1,$2,'staff') " +
        "ON CONFLICT DO NOTHING RETURNING project_id",
        [projectId, user.rows[0].id]
      );
      if (inserted.rowCount) {
        await client.query(
          "INSERT INTO activity_logs(actor_id,project_id,action,details) VALUES($1,$2,'team.member.added',$3)",
          [req.user.id, projectId, JSON.stringify({ email: data.email, fullName: user.rows[0].full_name })]
        );
      }
      return { user: user.rows[0], added: Boolean(inserted.rowCount) };
    });

    return res.status(membership.added ? 201 : 200).json({
      member: membership.user,
      added: membership.added
    });
  } catch (error) {
    return next(error);
  }
});

export default r;
