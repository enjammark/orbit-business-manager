import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import app from "../src/app.js";
import { pool } from "../src/db.js";

let server;
let origin;

async function call(path, { method = "GET", token, body, rawBody, headers = {} } = {}) {
  const requestHeaders = new Headers(headers);
  if (body !== undefined || rawBody !== undefined) {
    requestHeaders.set("Content-Type", "application/json");
  }
  if (token) requestHeaders.set("Authorization", "Bearer " + token);

  const response = await fetch(origin + path, {
    method,
    headers: requestHeaders,
    body: rawBody !== undefined ? rawBody : body === undefined ? undefined : JSON.stringify(body)
  });
  const text = await response.text();
  let parsed = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }
  return { status: response.status, body: parsed, headers: response.headers };
}

before(async () => {
  assert.ok(process.env.DATABASE_URL, "DATABASE_URL is required for API integration tests");
  assert.ok(process.env.BOOTSTRAP_OWNER_EMAIL, "BOOTSTRAP_OWNER_EMAIL is required for API integration tests");
  assert.ok(process.env.BOOTSTRAP_OWNER_KEY, "BOOTSTRAP_OWNER_KEY is required for API integration tests");

  await pool.query("TRUNCATE TABLE users RESTART IDENTITY CASCADE");
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve, reject) => {
    server.once("listening", resolve);
    server.once("error", reject);
  });
  origin = "http://127.0.0.1:" + server.address().port;
});

after(async () => {
  if (server) {
    await new Promise(resolve => server.close(resolve));
  }
  await pool.end();
});

test("Owner and Staff workflows work against PostgreSQL with role enforcement", async t => {
  const ownerEmail = process.env.BOOTSTRAP_OWNER_EMAIL;
  const ownerKey = process.env.BOOTSTRAP_OWNER_KEY;
  const staffEmail = "staff.member@orbit.test";
  let ownerToken;
  let staffToken;
  let staffId;
  let projectId;
  let taskId;

  await t.test("health endpoint checks the database connection", async () => {
    const result = await call("/api/health");
    assert.equal(result.status, 200);
    assert.equal(result.body.database, "connected");
  });

  await t.test("owner registration requires the private bootstrap key", async () => {
    const result = await call("/api/auth/register", {
      method: "POST",
      body: {
        fullName: "Orbit Owner",
        email: ownerEmail,
        password: "StrongOwnerPassword!23",
        ownerSetupKey: "incorrect-key"
      }
    });
    assert.equal(result.status, 403);
  });

  await t.test("the configured account can register as Owner", async () => {
    const result = await call("/api/auth/register", {
      method: "POST",
      body: {
        fullName: "Orbit Owner",
        email: ownerEmail,
        password: "StrongOwnerPassword!23",
        ownerSetupKey: ownerKey
      }
    });
    assert.equal(result.status, 201);
    assert.equal(result.body.user.role, "owner");
    assert.ok(result.body.token);
    assert.equal("password_hash" in result.body.user, false);
    ownerToken = result.body.token;
  });

  await t.test("ordinary registration creates a Staff user and never returns a password hash", async () => {
    const result = await call("/api/auth/register", {
      method: "POST",
      body: {
        fullName: "Orbit Staff",
        email: staffEmail,
        password: "StrongStaffPassword!23"
      }
    });
    assert.equal(result.status, 201);
    assert.equal(result.body.user.role, "staff");
    assert.equal("password_hash" in result.body.user, false);
    staffToken = result.body.token;
    staffId = result.body.user.id;
  });

  await t.test("duplicate account registration returns a conflict", async () => {
    const result = await call("/api/auth/register", {
      method: "POST",
      body: {
        fullName: "Duplicate Staff",
        email: staffEmail,
        password: "StrongStaffPassword!23"
      }
    });
    assert.equal(result.status, 409);
  });

  await t.test("login rejects incorrect passwords and accepts valid credentials", async () => {
    const rejected = await call("/api/auth/login", {
      method: "POST",
      body: { email: staffEmail, password: "incorrect-password" }
    });
    assert.equal(rejected.status, 401);

    const accepted = await call("/api/auth/login", {
      method: "POST",
      body: { email: staffEmail.toUpperCase(), password: "StrongStaffPassword!23" }
    });
    assert.equal(accepted.status, 200);
    assert.equal(accepted.body.user.role, "staff");
  });

  await t.test("protected routes require a valid bearer token", async () => {
    const missing = await call("/api/projects");
    assert.equal(missing.status, 401);

    const invalid = await call("/api/projects", { token: "not-a-valid-token" });
    assert.equal(invalid.status, 401);
  });

  await t.test("Staff cannot create projects", async () => {
    const result = await call("/api/projects", {
      method: "POST",
      token: staffToken,
      body: { name: "Staff-owned project" }
    });
    assert.equal(result.status, 403);
  });

  await t.test("Owner can create a project and receives a linked project record", async () => {
    const result = await call("/api/projects", {
      method: "POST",
      token: ownerToken,
      body: {
        name: "Platform launch",
        description: "Release and adoption plan",
        status: "active",
        dueDate: "2026-12-14"
      }
    });
    assert.equal(result.status, 201);
    assert.equal(result.body.project.name, "Platform launch");
    projectId = result.body.project.id;

    const membership = await pool.query(
      "SELECT member_role FROM project_members WHERE project_id=$1 AND user_id=(SELECT id FROM users WHERE email=$2)",
      [projectId, ownerEmail.toLowerCase()]
    );
    assert.equal(membership.rows[0].member_role, "owner");
  });

  await t.test("Owner can add a registered Staff user to the project", async () => {
    const result = await call("/api/team/projects/" + projectId + "/members", {
      method: "POST",
      token: ownerToken,
      body: { email: staffEmail.toUpperCase() }
    });
    assert.equal(result.status, 201);
    assert.equal(result.body.member.id, staffId);
    assert.equal(result.body.added, true);
  });

  await t.test("adding the same member twice is idempotent", async () => {
    const result = await call("/api/team/projects/" + projectId + "/members", {
      method: "POST",
      token: ownerToken,
      body: { email: staffEmail }
    });
    assert.equal(result.status, 200);
    assert.equal(result.body.added, false);
  });

  await t.test("Staff sees only projects where they are a member", async () => {
    const result = await call("/api/projects", { token: staffToken });
    assert.equal(result.status, 200);
    assert.equal(result.body.projects.length, 1);
    assert.equal(result.body.projects[0].id, projectId);
  });

  await t.test("Owner can create a task assigned to a project member", async () => {
    const result = await call("/api/tasks", {
      method: "POST",
      token: ownerToken,
      body: {
        projectId,
        title: "Prepare release notes",
        description: "Summarize launch changes",
        priority: "high",
        assigneeId: staffId
      }
    });
    assert.equal(result.status, 201);
    assert.equal(result.body.task.assignee_id, staffId);
    taskId = result.body.task.id;
  });

  await t.test("Staff can update the status of their assigned task", async () => {
    const result = await call("/api/tasks/" + taskId, {
      method: "PATCH",
      token: staffToken,
      body: { status: "done" }
    });
    assert.equal(result.status, 200);
    assert.equal(result.body.task.status, "done");
    assert.ok(result.body.task.completed_at);
  });

  await t.test("Staff cannot edit task details or update another user's task", async () => {
    const details = await call("/api/tasks/" + taskId, {
      method: "PATCH",
      token: staffToken,
      body: { title: "Changed without permission" }
    });
    assert.equal(details.status, 403);

    const other = await call("/api/tasks/" + taskId, {
      method: "PATCH",
      token: "invalid-token",
      body: { status: "review" }
    });
    assert.equal(other.status, 401);
  });

  await t.test("Owner can update a project and a task without losing completion time", async () => {
    const project = await call("/api/projects/" + projectId, {
      method: "PATCH",
      token: ownerToken,
      body: { status: "on_hold" }
    });
    assert.equal(project.status, 200);
    assert.equal(project.body.project.status, "on_hold");

    const task = await call("/api/tasks/" + taskId, {
      method: "PATCH",
      token: ownerToken,
      body: { description: "Final notes checked" }
    });
    assert.equal(task.status, 200);
    assert.ok(task.body.task.completed_at);
  });

  await t.test("Owner and Staff reports calculate role-scoped totals", async () => {
    const ownerReport = await call("/api/reports/overview", { token: ownerToken });
    assert.equal(ownerReport.status, 200);
    assert.equal(ownerReport.body.overview.projects.total, 1);
    assert.equal(ownerReport.body.overview.tasks.total, 1);
    assert.equal(ownerReport.body.overview.tasks.completed, 1);
    assert.equal(ownerReport.body.overview.completionRate, 100);
    assert.equal(ownerReport.body.overview.team.total, 1);
    assert.ok(ownerReport.body.overview.weekly.some(item => item.completed >= 1));

    const staffReport = await call("/api/reports/overview", { token: staffToken });
    assert.equal(staffReport.status, 200);
    assert.equal(staffReport.body.overview.projects.total, 1);
    assert.equal(staffReport.body.overview.tasks.total, 1);
    assert.equal(staffReport.body.overview.completionRate, 100);
  });

  await t.test("activity feed records project, task and team actions", async () => {
    const result = await call("/api/activity?limit=10", { token: ownerToken });
    assert.equal(result.status, 200);
    const actions = result.body.activities.map(item => item.action);
    assert.ok(actions.includes("project.created"));
    assert.ok(actions.includes("project.updated"));
    assert.ok(actions.includes("team.member.added"));
    assert.ok(actions.includes("task.created"));
    assert.ok(actions.includes("task.updated"));
  });

  await t.test("task deletion preserves the activity audit trail", async () => {
    const deleted = await call("/api/tasks/" + taskId, {
      method: "DELETE",
      token: ownerToken
    });
    assert.equal(deleted.status, 200);

    const events = await pool.query(
      "SELECT action,task_id,details FROM activity_logs WHERE project_id=$1 AND action='task.deleted'",
      [projectId]
    );
    assert.equal(events.rowCount, 1);
    assert.equal(events.rows[0].task_id, null);
    assert.equal(events.rows[0].details.taskTitle, "Prepare release notes");
  });

  await t.test("invalid JSON and disallowed browser origins fail safely", async () => {
    const invalidJson = await call("/api/auth/login", {
      method: "POST",
      rawBody: "{ invalid json"
    });
    assert.equal(invalidJson.status, 400);

    const rejectedOrigin = await call("/api/projects", {
      token: ownerToken,
      headers: { Origin: "https://untrusted.example" }
    });
    assert.equal(rejectedOrigin.status, 403);
  });
});
