import assert from "node:assert/strict";
import { test } from "node:test";

import { NATIVE_MINT, TOKEN_PROGRAM_ID } from "@solana/spl-token";

import { explainProposal, formatUnits } from "./format.js";
import { assertPublicHttpUrl } from "../services/firecrawlClient.js";
import { parseMessage, parseSource } from "../services/agentService.js";
import { validateProposal } from "./validation.js";
import { buildUnsignedInitializeGroup } from "../services/unsignedTransaction.js";

const MINT = NATIVE_MINT.toBase58();
const WALLET = "6QyEiW1DNJTdySV1XKoJPcc4QAYb1UkktCH9coPR6Qi5";
const TOKEN_PROGRAM = TOKEN_PROGRAM_ID.toBase58();
const BLOCKHASH = "11111111111111111111111111111111";

const validInput = {
  name: "Ahorro UAGRM",
  description: "Demo de tres rondas",
  memberCount: 3,
  amount: 10,
  decimals: 6,
  frequency: "monthly",
  payoutPosition: 2,
  tokenLabel: "USDC Test (PASANAKU)",
  mint: MINT,
  groupId: 4242,
  rules: [],
  ambiguities: [],
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

test("validateProposal acepta una configuración válida y resuelve mint/groupId", () => {
  const result = validateProposal(validInput);
  assert.equal(result.ok, true);
  assert.ok(result.proposal);
  assert.equal(result.proposal.mint, MINT);
  assert.equal(result.proposal.groupId, 4242);
  assert.equal(result.proposal.contributionBaseUnits, 10_000_000n);
});

test("validateProposal rechaza reglas de negocio inválidas", () => {
  assert.equal(validateProposal({ ...validInput, memberCount: 1 }).ok, false);
  assert.equal(validateProposal({ ...validInput, payoutPosition: 4 }).ok, false);
  assert.equal(validateProposal({ ...validInput, amount: 10.1234567 }).ok, false);
  assert.equal(validateProposal({ ...validInput, frequency: "yearly" }).ok, false);
});

test("explainProposal calcula pozo y rondas desde valores validados", () => {
  const result = validateProposal(validInput);
  assert.ok(result.proposal);
  const explanation = explainProposal(result.proposal, "es", result.warnings);
  assert.equal(explanation.contribution, "10");
  assert.equal(explanation.poolPerRound, "30");
  assert.equal(explanation.rounds, 3);
  assert.equal(explanation.payoutPosition, 2);
  assert.equal(formatUnits(1_500_000n, 6), "1.5");
});

test("buildUnsignedInitializeGroup produce una transacción sin firmar", async () => {
  const result = validateProposal(validInput);
  assert.ok(result.proposal);
  const plan = await buildUnsignedInitializeGroup(result.proposal, WALLET, {
    blockhash: BLOCKHASH,
    tokenProgram: TOKEN_PROGRAM,
  });
  assert.equal(plan.requiresExplicitConfirmation, true);
  assert.ok(plan.transactionBase64.length > 40);
  assert.equal(plan.accounts[0]?.signer, true);
  assert.equal(plan.accounts[0]?.writable, true);
  assert.ok(plan.instructionDataHex.startsWith("bf4922e5e9d5bd"));
});

test("parseMessage usa la respuesta de Groq como propuesta y la revalida", async () => {
  const originalFetch = globalThis.fetch;
  let authorizationSeen = false;
  globalThis.fetch = async (_input: string | URL | Request, init?: RequestInit) => {
    const headers = init?.headers as Record<string, string> | undefined;
    authorizationSeen = Boolean(headers?.Authorization);
    return jsonResponse({ choices: [{ message: { content: JSON.stringify(validInput) } }] });
  };
  try {
    const result = await parseMessage("Crea un grupo de 3 personas, 10 tokens mensuales, posición 2", "es");
    assert.equal(result.proposal.memberCount, 3);
    assert.equal(result.explanation.poolPerRound, "30");
    assert.equal(authorizationSeen, true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("parseSource devuelve metadata real del scrape y JSON validado", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input: string | URL | Request) => {
    const url = String(input);
    if (url.includes("/scrape")) {
      return jsonResponse({
        success: true,
        data: {
          markdown: "# Acuerdo de ahorro\nTres personas aportan 10 tokens cada mes.",
          metadata: { title: "Acuerdo de ahorro" },
        },
      });
    }
    return jsonResponse({ choices: [{ message: { content: JSON.stringify(validInput) } }] });
  };
  try {
    const result = await parseSource("https://example.org/acuerdo", "es");
    assert.equal(result.source.title, "Acuerdo de ahorro");
    assert.ok(result.source.excerpt.startsWith("# Acuerdo de ahorro"));
    assert.equal(result.proposal.payoutPosition, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("assertPublicHttpUrl bloquea direcciones locales y privadas", () => {
  assert.throws(() => assertPublicHttpUrl("http://localhost/scrape"));
  assert.throws(() => assertPublicHttpUrl("http://127.0.0.1/scrape"));
  assert.throws(() => assertPublicHttpUrl("http://192.168.1.10/scrape"));
  assert.throws(() => assertPublicHttpUrl("file:///etc/passwd"));
  assert.equal(assertPublicHttpUrl("https://example.org/acuerdo").hostname, "example.org");
});
