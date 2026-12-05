import test from "node:test";
import assert from "node:assert/strict";
import { taskPermissions } from "../src/utils/permissions.js";

const task = { owner_id: "10", assignee_id: "22" };

test("the project owner can manage every task field", () => {
  const permissions = taskPermissions({ id: 10, role: "owner" }, task);
  assert.equal(permissions.canRead, true);
  assert.equal(permissions.canChangeStatus, true);
  assert.equal(permissions.canManageDetails, true);
});

test("an assigned staff member can change status but not task details", () => {
  const permissions = taskPermissions({ id: 22, role: "staff" }, task);
  assert.equal(permissions.canRead, true);
  assert.equal(permissions.canChangeStatus, true);
  assert.equal(permissions.canManageDetails, false);
});

test("an unassigned staff member cannot read or change the task", () => {
  const permissions = taskPermissions({ id: 23, role: "staff" }, task);
  assert.equal(permissions.canRead, false);
  assert.equal(permissions.canChangeStatus, false);
  assert.equal(permissions.canManageDetails, false);
});

test("an owner of another project cannot manage this task", () => {
  const permissions = taskPermissions({ id: 99, role: "owner" }, task);
  assert.equal(permissions.canRead, false);
  assert.equal(permissions.canManageDetails, false);
});

test("a staff account cannot gain owner permissions from its identifier", () => {
  const permissions = taskPermissions({ id: 10, role: "staff" }, task);
  assert.equal(permissions.canManageDetails, false);
});

test("invalid principals receive no task permissions", () => {
  assert.equal(taskPermissions(null, task).canRead, false);
  assert.equal(taskPermissions({ id: "not-a-number", role: "owner" }, task).canRead, false);
});
