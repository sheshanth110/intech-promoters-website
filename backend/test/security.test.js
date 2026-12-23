import assert from "node:assert/strict";
import { test } from "node:test";
import { cookieOptions, signToken, verifyToken } from "../config/security.js";

test("session tokens are signed and resolve to the supplied account", () => {
  process.env.JWT_SECRET = "test-secret-with-more-than-thirty-two-characters";
  const token = signToken("user-id");
  assert.equal(verifyToken(token).sub, "user-id");
});

test("production sessions use secure HTTP-only cross-origin cookies", () => {
  process.env.NODE_ENV = "production";
  const options = cookieOptions();
  assert.equal(options.httpOnly, true);
  assert.equal(options.secure, true);
  assert.equal(options.sameSite, "none");
  assert.equal(options.path, "/");
  process.env.NODE_ENV = "test";
});
