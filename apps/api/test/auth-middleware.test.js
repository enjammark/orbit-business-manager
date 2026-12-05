import test from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { auth, owner } from "../src/middleware/auth.js";
import { config } from "../src/config.js";

function response() {
  return {
    statusCode: 200,
    payload: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(value) {
      this.payload = value;
      return this;
    }
  };
}

test("authentication rejects missing and malformed bearer tokens", () => {
  const res = response();
  let called = false;
  auth({ headers: {} }, res, () => { called = true; });
  assert.equal(res.statusCode, 401);
  assert.equal(called, false);

  const invalid = response();
  auth({ headers: { authorization: "Bearer broken" } }, invalid, () => { called = true; });
  assert.equal(invalid.statusCode, 401);
  assert.equal(called, false);
});

test("authentication accepts a signed Owner token and attaches a safe principal", () => {
  const token = jwt.sign(
    { email: "owner@example.com", role: "owner", name: "Orbit Owner" },
    config.jwtSecret,
    { algorithm: "HS256", subject: "17" }
  );
  const req = { headers: { authorization: "Bearer " + token } };
  const res = response();
  let called = false;
  auth(req, res, () => { called = true; });
  assert.equal(called, true);
  assert.deepEqual(req.user, {
    id: 17,
    email: "owner@example.com",
    role: "owner",
    name: "Orbit Owner"
  });
});

test("authentication rejects unsupported JWT algorithms", () => {
  const token = jwt.sign(
    { email: "owner@example.com", role: "owner" },
    config.jwtSecret,
    { algorithm: "HS384", subject: "17" }
  );
  const res = response();
  auth({ headers: { authorization: "Bearer " + token } }, res, () => {});
  assert.equal(res.statusCode, 401);
});

test("Owner middleware rejects Staff and permits Owner", () => {
  const denied = response();
  owner({ user: { role: "staff" } }, denied, () => {});
  assert.equal(denied.statusCode, 403);

  const accepted = response();
  let called = false;
  owner({ user: { role: "owner" } }, accepted, () => { called = true; });
  assert.equal(called, true);
});
