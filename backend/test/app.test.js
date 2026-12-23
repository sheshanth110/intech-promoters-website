import assert from "node:assert/strict";
import { once } from "node:events";
import { after, before, test } from "node:test";
import { createApp } from "../app.js";

let server;
let origin;

before(async () => {
  process.env.NODE_ENV = "development";
  process.env.FRONTEND_ORIGIN = "http://localhost:5173,https://frontend.vercel.app";
  server = createApp().listen(0, "127.0.0.1");
  await once(server, "listening");
  origin = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

test("health endpoint reports the active API and database state", async () => {
  const rootResponse = await fetch(origin);
  assert.equal(rootResponse.status, 200);
  assert.deepEqual(await rootResponse.json(), { service: "INTECH PROMOTERS API", health: "/health" });

  const response = await fetch(`${origin}/health`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "ok", database: "disconnected" });
});

test("API rejects requests without an authenticated session", async () => {
  const response = await fetch(`${origin}/api/finance`);
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: "Please sign in to continue." });
});

test("login validates input before accessing the database", async () => {
  const response = await fetch(`${origin}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "not-an-email", password: "pass" }),
  });
  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /email/i);
});

test("CORS permits configured and local development frontends only", async () => {
  const allowed = await fetch(`${origin}/api/auth/me`, { headers: { Origin: "http://localhost:5173" } });
  assert.equal(allowed.headers.get("access-control-allow-origin"), "http://localhost:5173");
  const vercel = await fetch(`${origin}/api/auth/me`, { headers: { Origin: "https://frontend.vercel.app" } });
  assert.equal(vercel.headers.get("access-control-allow-origin"), "https://frontend.vercel.app");
  const lan = await fetch(`${origin}/api/auth/me`, { headers: { Origin: "http://192.168.1.110:5173" } });
  assert.equal(lan.headers.get("access-control-allow-origin"), "http://192.168.1.110:5173");
  const denied = await fetch(`${origin}/api/auth/me`, { headers: { Origin: "https://untrusted.example" } });
  assert.equal(denied.status, 403);

  const previousNodeEnv = process.env.NODE_ENV;
  process.env.NODE_ENV = "production";
  try {
    const productionDenied = await fetch(`${origin}/api/auth/me`, { headers: { Origin: "http://192.168.1.110:5173" } });
    assert.equal(productionDenied.status, 403);
  } finally {
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
  }
});
