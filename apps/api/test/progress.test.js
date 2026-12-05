import test from "node:test";
import assert from "node:assert/strict";
import { progressPercent } from "../src/utils/progress.js";

test("empty project progress is zero", () => assert.equal(progressPercent(0, 0), 0));
test("progress rounds to nearest integer", () => assert.equal(progressPercent(2, 3), 67));
test("progress is capped at one hundred", () => assert.equal(progressPercent(8, 4), 100));
test("invalid numeric input is treated as zero", () => assert.equal(progressPercent("bad", 3), 0));
test("negative counts never create negative progress", () => assert.equal(progressPercent(-5, 10), 0));
test("non-finite counts never leak NaN into the UI", () => assert.equal(progressPercent(Infinity, 4), 0));
