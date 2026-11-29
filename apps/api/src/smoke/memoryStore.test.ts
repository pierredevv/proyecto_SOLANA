import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";

// Opt into the in-memory auxiliary store before the env module is evaluated.
// node:test runs each file in its own process, so this does not leak into apiSmoke.
process.env.PASANAKU_DB = "memory";
process.env.RPC ??= "https://api.devnet.solana.com";

const { createApp } = await import("../app.js");
const { parseEnv } = await import("../config/env.js");

const WALLET = "7FHbcgPwVBCFPE4JdpcWUWDBKUT9H3NQ9mjWA7yRY5xD";
const GROUP_PDA = "JAjFTQ1mHeHTt6wS5SBCWRzixLuUzTctXvjha8yrY3Cb";

let server: Server;
let baseUrl: string;

async function request(path: string, init?: RequestInit) {
  const response = await fetch(`${baseUrl}${path}`, init);
  const text = await response.text();
  return { status: response.status, json: () => JSON.parse(text) as Record<string, any> };
}

function jsonBody(method: string, body: unknown): RequestInit {
  return { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) };
}

before(async () => {
  server = createApp().listen(0);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

test("PASANAKU_DB=memory: perfiles se guardan y se leen sin Supabase", async () => {
  // Same contract as the Supabase backend: an unknown profile is a 404.
  const empty = await request(`/users/${WALLET}`);
  assert.equal(empty.status, 404);

  const saved = await request(`/users/${WALLET}`, jsonBody("PUT", { display_name: "Ana", locale: "es" }));
  assert.equal(saved.status, 200);
  assert.equal(saved.json().data.display_name, "Ana");

  const read = await request(`/users/${WALLET}`);
  assert.equal(read.status, 200);
  assert.deepEqual(
    { wallet: read.json().data.wallet, display_name: read.json().data.display_name, locale: read.json().data.locale },
    { wallet: WALLET, display_name: "Ana", locale: "es" },
  );
});

test("PASANAKU_DB=memory: invitaciones se crean, se buscan por código y se listan por wallet", async () => {
  const created = await request("/invitations", jsonBody("POST", { group_pda: GROUP_PDA, created_by: WALLET }));
  assert.equal(created.status, 201);
  const invitation = created.json().data;
  assert.equal(invitation.group_pda, GROUP_PDA);
  assert.equal(invitation.max_uses, 1);
  assert.equal(invitation.uses, 0);

  const byCode = await request(`/invitations/${invitation.code}`);
  assert.equal(byCode.status, 200);
  assert.equal(byCode.json().data.code, invitation.code);

  const listed = await request(`/invitations?wallet=${WALLET}`);
  assert.equal(listed.status, 200);
  assert.deepEqual(
    listed.json().data.map((row: { code: string }) => row.code),
    [invitation.code],
  );

  const missing = await request("/invitations/doesnotexist");
  assert.equal(missing.status, 404);
});

test("PASANAKU_DB=memory: índices de grupos y eventos responden vacíos en lugar de 503", async () => {
  const groups = await request("/groups");
  assert.equal(groups.status, 200);
  assert.deepEqual(groups.json().data, []);

  const events = await request(`/events?wallet=${WALLET}`);
  assert.equal(events.status, 200);
  assert.deepEqual(events.json().data, []);
});

test("PASANAKU_DB=memory se rechaza en producción", () => {
  assert.throws(
    () => parseEnv({ RPC: "https://api.devnet.solana.com", NODE_ENV: "production", PASANAKU_DB: "memory" }),
    /PASANAKU_DB=memory/,
  );
  assert.equal(parseEnv({ RPC: "https://api.devnet.solana.com" }).PASANAKU_DB, "supabase");
});
