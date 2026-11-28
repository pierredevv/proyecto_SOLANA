import assert from "node:assert/strict";
import { test } from "node:test";

import { BorshAccountsCoder, BN, type Idl } from "@coral-xyz/anchor";
import { PASANAKU_IDL } from "@pasanaku/shared";
import { PublicKey } from "@solana/web3.js";

import { groupStatusParamsSchema } from "../controllers/agentController.js";
import { frequencyName, pendingWalletsForRound, statusName } from "../services/groupStateService.js";

const PROGRAM_ID = "6QyEiW1DNJTdySV1XKoJPcc4QAYb1UkktCH9coPR6Qi5";
const WALLET_A = "6QyEiW1DNJTdySV1XKoJPcc4QAYb1UkktCH9coPR6Qi5";
const WALLET_B = "So11111111111111111111111111111111111111112";
const WALLET_C = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";

const coder = new BorshAccountsCoder(PASANAKU_IDL as unknown as Idl);

test("statusName maps raw Anchor enum variants without inventing state", () => {
  // BorshAccountsCoder uses the raw IDL, so variants are PascalCase.
  assert.equal(statusName({ PayoutReady: {} }), "PayoutReady");
  assert.equal(statusName({ Cancelled: {} }), "Cancelled");
  assert.equal(statusName("Active"), "Active");
  assert.equal(statusName(undefined), "Unknown");
});

test("frequencyName uses the shared constants", () => {
  assert.equal(frequencyName(0), "Monthly");
  assert.equal(frequencyName(1), "Weekly");
  assert.equal(frequencyName(99), null);
});

test("pendingWalletsForRound reports only unpaid wallets of the current round", () => {
  const required = [WALLET_A, WALLET_B, WALLET_C];
  const members = [
    { wallet: WALLET_A, lastContributedRound: 2 },
    { wallet: WALLET_B, lastContributedRound: 1 },
    { wallet: WALLET_C, lastContributedRound: 2 },
  ];
  assert.deepEqual(pendingWalletsForRound(required, members, 2), [WALLET_B]);
  assert.deepEqual(pendingWalletsForRound(required, members, 1), [WALLET_A, WALLET_C]);
  assert.deepEqual(pendingWalletsForRound(required, members, 0), []);
});

test("groupStatusParamsSchema accepts positive safe integers only", () => {
  assert.equal(groupStatusParamsSchema.safeParse({ groupId: "42" }).success, true);
  assert.equal(groupStatusParamsSchema.safeParse({ groupId: "0" }).success, false);
  assert.equal(groupStatusParamsSchema.safeParse({ groupId: "abc" }).success, false);
  assert.equal(
    groupStatusParamsSchema.safeParse({ groupId: "9007199254740992" }).success,
    false,
  );
});

test("generated IDL decodes real Group bytes into snake_case fields", async () => {
  const pk = new PublicKey(PROGRAM_ID);
  const account = {
    id: new BN(7),
    creator: pk,
    mint: pk,
    decimals: 6,
    name: "Demo",
    description: "Prueba",
    contribution_amount: new BN(20),
    max_members: 3,
    member_count: 2,
    current_round: 1,
    status: { Active: {} },
    frequency: 0,
    created_at: new BN(1),
    group_bump: 1,
    vault_bump: 2,
    order_mode: 0,
    payout_order: [new PublicKey(WALLET_A), new PublicKey(WALLET_B), ...Array(8).fill(pk)],
    total_prefunded: new BN(0),
  };
  const bytes = await coder.encode("Group", account);
  const decoded = coder.decode("Group", bytes);

  assert.equal(decoded.current_round, 1);
  assert.equal(decoded.member_count, 2);
  assert.equal(decoded.contribution_amount.toString(), "20");
  assert.equal(decoded.payout_order[0].toBase58(), WALLET_A);
  assert.equal(statusName(decoded.status), "Active");
});

test("generated IDL decodes Member, Round and PreContribution bytes", async () => {
  const pk = new PublicKey(PROGRAM_ID);
  const memberBytes = await coder.encode("Member", {
    group: pk,
    wallet: new PublicKey(WALLET_B),
    position: 2,
    total_contributed: new BN(40),
    total_received: new BN(0),
    last_contributed_round: 1,
    bump: 3,
  });
  const roundBytes = await coder.encode("Round", {
    group: pk,
    round_number: 1,
    beneficiary: new PublicKey(WALLET_A),
    contributions_count: 2,
    distributed: false,
    bump: 4,
  });
  const prefundBytes = await coder.encode("PreContribution", {
    group: pk,
    member: new PublicKey(WALLET_C),
    amount: new BN(20),
    consumed: false,
    refunded: false,
    bump: 5,
  });

  const member = coder.decode("Member", memberBytes);
  const round = coder.decode("Round", roundBytes);
  const pre = coder.decode("PreContribution", prefundBytes);

  assert.equal(member.wallet.toBase58(), WALLET_B);
  assert.equal(member.last_contributed_round, 1);
  assert.equal(member.total_contributed.toString(), "40");
  assert.equal(round.round_number, 1);
  assert.equal(round.beneficiary.toBase58(), WALLET_A);
  assert.equal(round.contributions_count, 2);
  assert.equal(pre.member.toBase58(), WALLET_C);
  assert.equal(pre.amount.toString(), "20");
  assert.equal(pre.refunded, false);
});
