import test from "node:test";
import assert from "node:assert/strict";
import {
  credentialsSchema,
  registrationSchema,
  projectCreateSchema,
  projectUpdateSchema,
  taskCreateSchema,
  taskUpdateSchema,
  teamMemberSchema
} from "../src/validation.js";

test("credentials trim and normalize email addresses", () => {
  const parsed = credentialsSchema.parse({ email: "  USER@Example.com ", password: "a-strong-password" });
  assert.equal(parsed.email, "user@example.com");
});

test("registration accepts a 72-byte bcrypt password", () => {
  const parsed = registrationSchema.parse({
    fullName: "Orbit Owner",
    email: "owner@example.com",
    password: "a".repeat(72)
  });
  assert.equal(parsed.password.length, 72);
});

test("registration rejects passwords longer than bcrypt's UTF-8 input limit", () => {
  assert.throws(() => registrationSchema.parse({
    fullName: "Orbit Owner",
    email: "owner@example.com",
    password: "a".repeat(73)
  }));
  assert.throws(() => registrationSchema.parse({
    fullName: "Orbit Owner",
    email: "owner@example.com",
    password: "😀".repeat(19)
  }));
});

test("registration requires a useful name and valid email", () => {
  assert.throws(() => registrationSchema.parse({
    fullName: "A",
    email: "not-an-email",
    password: "strong-password"
  }));
});

test("project creation trims names and supplies defaults", () => {
  const parsed = projectCreateSchema.parse({ name: "  Orbit launch  " });
  assert.equal(parsed.name, "Orbit launch");
  assert.equal(parsed.status, "active");
  assert.equal(parsed.description, "");
});

test("project creation rejects invalid status and impossible dates", () => {
  assert.throws(() => projectCreateSchema.parse({ name: "Launch", status: "deleted" }));
  assert.throws(() => projectCreateSchema.parse({ name: "Launch", dueDate: "2026-02-31" }));
});

test("project update requires at least one valid field", () => {
  assert.equal(projectUpdateSchema.safeParse({}).success, false);
  assert.equal(projectUpdateSchema.parse({ status: "on_hold" }).status, "on_hold");
});

test("task creation coerces numeric identifiers and applies defaults", () => {
  const parsed = taskCreateSchema.parse({ projectId: "7", title: "Prepare release", assigneeId: null });
  assert.equal(parsed.projectId, 7);
  assert.equal(parsed.priority, "medium");
});

test("task creation rejects unsupported priorities and malformed dates", () => {
  assert.equal(taskCreateSchema.safeParse({ projectId: 1, title: "Review", priority: "critical" }).success, false);
  assert.equal(taskCreateSchema.safeParse({ projectId: 1, title: "Review", dueDate: "tomorrow" }).success, false);
});

test("staff task updates can be status-only but cannot be empty", () => {
  assert.equal(taskUpdateSchema.parse({ status: "done" }).status, "done");
  assert.equal(taskUpdateSchema.safeParse({}).success, false);
  assert.equal(taskUpdateSchema.safeParse({ status: "finished" }).success, false);
});

test("team member emails are normalized before lookup", () => {
  assert.equal(teamMemberSchema.parse({ email: "  STAFF@Example.com " }).email, "staff@example.com");
});
