import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";

import { createApp } from "../app.js";
import { env } from "../config/env.js";

const WALLET = "6QyEiW1DNJTdySV1XKoJPcc4QAYb1UkktCH9coPR6Qi5";
const supabaseConfigured = Boolean(env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY);

// Server-only credentials must never appear in HTTP responses or console logs.
const SECRET_VALUES = [
  env.GROQ_API_KEY,
  env.FIRECRAWL_API_KEY,
  env.SUPABASE_SERVICE_ROLE_KEY,
  env.SUPABASE_ANON_KEY,
].filter((value): value is string => typeof value === "string" && value.length > 0);

let server: Server;
let baseUrl: string;

function assertNoSecrets(text: string, where: string): void {
  for (const secret of SECRET_VALUES) {
    assert.ok(!text.includes(secret), `Secret leaked in ${where}`);
  }
}

function errorCode(body: Record<string, unknown>): unknown {
  const error = body.error as { code?: unknown } | undefined;
  return error?.code;
}

async function captureLogs<T>(fn: () => Promise<T>): Promise<{ result: T; lines: string[] }> {
  const lines: string[] = [];
  const originalLog = console.log;
  const originalError = console.error;
  console.log = (...args: unknown[]) => {
    lines.push(args.map(String).join(" "));
  };
  console.error = (...args: unknown[]) => {
    lines.push(args.map(String).join(" "));
  };
  try {
    return { result: await fn(), lines };
  } finally {
    console.log = originalLog;
    console.error = originalError;
  }
}

async function request(path: string, init?: RequestInit) {
  const response = await fetch(`${baseUrl}${path}`, init);
  const text = await response.text();
  return { status: response.status, text, json: () => JSON.parse(text) as Record<string, unknown> };
}

before(async () => {
  server = createApp().listen(0);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

test("GET /api/health responde 200 sin secretos", async () => {
  const { result, lines } = await captureLogs(() => request("/api/health"));
  const { status, text, json } = result;

  assert.equal(status, 200);
  assert.equal(json().ok, true);
  assert.equal(json().service, "@pasanaku/api");
  assertNoSecrets(text, "health response");
  assertNoSecrets(lines.join("\n"), "health logs");
  assert.match(lines.join("\n"), /GET \/api\/health 200 \d+ms/);
});

test("GET /api/groups/:id/history valida el id y consulta Supabase cuando está configurado", async () => {
  const invalid = await captureLogs(() => request("/api/groups/not-a-key/history"));
  assert.equal(invalid.result.status, 400);
  assert.equal(errorCode(invalid.result.json()), "VALIDATION_ERROR");
  assertNoSecrets(invalid.result.text, "history validation response");
  assertNoSecrets(invalid.lines.join("\n"), "history validation logs");

  const numeric = await captureLogs(() => request("/api/groups/777/history"));
  if (supabaseConfigured) {
    assert.ok([200, 404].includes(numeric.result.status));
  } else {
    assert.equal(numeric.result.status, 503);
    assert.equal(errorCode(numeric.result.json()), "SUPABASE_NOT_CONFIGURED");
  }
  assertNoSecrets(numeric.result.text, "history response");
  assertNoSecrets(numeric.lines.join("\n"), "history logs");
});

test("GET /api/invitations?wallet= valida el wallet y lista invitaciones cuando está configurado", async () => {
  const missing = await captureLogs(() => request("/api/invitations"));
  assert.equal(missing.result.status, 400);
  assert.equal(errorCode(missing.result.json()), "VALIDATION_ERROR");
  assertNoSecrets(missing.result.text, "invitations validation response");
  assertNoSecrets(missing.lines.join("\n"), "invitations validation logs");

  const listed = await captureLogs(() => request(`/api/invitations?wallet=${WALLET}`));
  if (supabaseConfigured) {
    assert.equal(listed.result.status, 200);
  } else {
    assert.equal(listed.result.status, 503);
    assert.equal(errorCode(listed.result.json()), "SUPABASE_NOT_CONFIGURED");
  }
  assertNoSecrets(listed.result.text, "invitations response");
  assertNoSecrets(listed.lines.join("\n"), "invitations logs");
});

test("PUT /api/users/:wallet guarda el perfil o reporta Supabase ausente", async () => {
  const { result, lines } = await captureLogs(() =>
    request(`/api/users/${WALLET}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ display_name: "Smoke", locale: "es" }),
    }),
  );

  if (supabaseConfigured) {
    assert.equal(result.status, 200);
  } else {
    assert.equal(result.status, 503);
    assert.equal(errorCode(result.json()), "SUPABASE_NOT_CONFIGURED");
  }
  assertNoSecrets(result.text, "users response");
  assertNoSecrets(lines.join("\n"), "users logs");
  assert.match(lines.join("\n"), new RegExp(`PUT /api/users/${WALLET} \\d+ \\d+ms`));
});
