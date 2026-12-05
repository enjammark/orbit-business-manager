import test from "node:test";
import assert from "node:assert/strict";
import { completionRate } from "../src/utils/reporting.js";

test("completion rate is zero when a project has no tasks", () => {
  assert.equal(completionRate(0, 0), 0);
});

test("completion rate rounds to the nearest integer", () => {
  assert.equal(completionRate(2, 3), 67);
});

test("completion rate is capped at one hundred percent", () => {
  assert.equal(completionRate(9, 4), 100);
});

test("completion rate safely handles negative and non-finite values", () => {
  assert.equal(completionRate(-2, 5), 0);
  assert.equal(completionRate(2, Number.NaN), 0);
  assert.equal(completionRate(Number.POSITIVE_INFINITY, 5), 0);
});
