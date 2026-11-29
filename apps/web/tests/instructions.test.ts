import assert from 'node:assert/strict';
import { test } from 'node:test';

import { AnchorProvider, Program, type Idl } from '@coral-xyz/anchor';
import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  TOKEN_2022_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  getAssociatedTokenAddressSync,
} from '@solana/spl-token';
import { Keypair, PublicKey, type AccountInfo, type Connection } from '@solana/web3.js';
import BN from 'bn.js';

import { PASANAKU_IDL, findGroupPda, type GroupAccount } from '../../../packages/shared/src/index.ts';
import type { TxContext } from '../src/services/solana/program.ts';
import {
  buildCancelGroup,
  buildDeposit,
  buildInitializeGroup,
  buildJoinGroup,
  buildPreContribute,
  buildRefundContribution,
  buildReleasePayout,
  buildStartGroup,
} from '../src/services/solana/instructions.ts';

const PROGRAM_ID = new PublicKey('6QyEiW1DNJTdySV1XKoJPcc4QAYb1UkktCH9coPR6Qi5');

/**
 * Offline connection: only the mint account exists (owned by `mintOwner`).
 * Every other lookup (ATAs, PDAs) returns null, i.e. "account does not exist".
 */
function fakeConnection(mint: PublicKey, mintOwner: PublicKey): Connection {
  const mintInfo: AccountInfo<Buffer> = {
    owner: mintOwner,
    lamports: 1,
    executable: false,
    data: Buffer.alloc(0),
    rentEpoch: 0,
  };
  return {
    rpcEndpoint: 'http://offline.invalid',
    commitment: 'confirmed',
    getAccountInfo: async (key: PublicKey) => (key.equals(mint) ? mintInfo : null),
  } as unknown as Connection;
}

function makeContext(mint: PublicKey, mintOwner: PublicKey = TOKEN_PROGRAM_ID): TxContext {
  const authority = Keypair.generate().publicKey;
  const connection = fakeConnection(mint, mintOwner);
  const wallet = {
    publicKey: authority,
    signTransaction: async <T>(tx: T) => tx,
    signAllTransactions: async <T>(txs: T[]) => txs,
  };
  const provider = new AnchorProvider(connection, wallet, { commitment: 'confirmed' });
  const idl = { ...(PASANAKU_IDL as unknown as Idl), address: PROGRAM_ID.toBase58() } as Idl;
  return { program: new Program<Idl>(idl, provider), connection, authority };
}

function initParams(groupId: string, mint: PublicKey) {
  return {
    groupId: new BN(groupId),
    mint,
    name: 'UAGRM',
    description: 'Fase 0',
    maxMembers: 3,
    contributionAmount: new BN(10_000_000),
    frequency: 0,
  };
}

/** Account index of `group` in initialize_group: [creator, mint, group, ...]. */
const INIT_GROUP_ACCOUNT_INDEX = 2;

async function initializedGroupKey(groupId: string): Promise<PublicKey> {
  const mint = Keypair.generate().publicKey;
  const [ix] = await buildInitializeGroup(makeContext(mint), initParams(groupId, mint));
  assert.ok(ix, 'initialize_group instruction was built');
  assert.ok(ix.programId.equals(PROGRAM_ID));
  return ix.keys[INIT_GROUP_ACCOUNT_INDEX].pubkey;
}

test('initialize_group acepta un group_id de 58 bits como el que genera CreateGroup', async () => {
  const groupId = '179590582035412345';
  assert.ok(new BN(groupId).bitLength() > 53);
  const group = await initializedGroupKey(groupId);
  assert.ok(group.equals(findGroupPda(PROGRAM_ID, BigInt(groupId))[0]));
});

test('initialize_group deriva el PDA correcto con el máximo u64', async () => {
  const groupId = '18446744073709551615';
  const group = await initializedGroupKey(groupId);
  assert.ok(group.equals(findGroupPda(PROGRAM_ID, BigInt(groupId))[0]));
});

test('initialize_group con un id pequeño sigue derivando el mismo PDA que antes', async () => {
  const group = await initializedGroupKey('1');
  assert.ok(group.equals(findGroupPda(PROGRAM_ID, 1)[0]));
});

function groupAccount(mint: PublicKey, beneficiary: PublicKey): GroupAccount {
  return {
    publicKey: findGroupPda(PROGRAM_ID, 42n)[0],
    mint,
    payoutOrder: [beneficiary, Keypair.generate().publicKey, Keypair.generate().publicKey],
    memberCount: 3,
  } as unknown as GroupAccount;
}

async function assertIdempotentPayoutAta(tokenProgram: PublicKey) {
  const mint = Keypair.generate().publicKey;
  const beneficiary = Keypair.generate().publicKey;
  const ctx = makeContext(mint, tokenProgram);
  const expectedAta = getAssociatedTokenAddressSync(
    mint,
    beneficiary,
    true,
    tokenProgram,
    ASSOCIATED_TOKEN_PROGRAM_ID,
  );

  const ixs = await buildReleasePayout(ctx, groupAccount(mint, beneficiary), 1);

  assert.equal(ixs.length, 2);
  const [ataIx, releaseIx] = ixs;
  assert.ok(ataIx.programId.equals(ASSOCIATED_TOKEN_PROGRAM_ID));
  assert.deepEqual([...ataIx.data], [1], 'ATA instruction must be CreateIdempotent');
  // CreateIdempotent accounts: [payer, ata, owner, mint, system, tokenProgram]
  assert.ok(ataIx.keys[0].pubkey.equals(ctx.authority));
  assert.ok(ataIx.keys[1].pubkey.equals(expectedAta));
  assert.ok(ataIx.keys[2].pubkey.equals(beneficiary));
  assert.ok(ataIx.keys[3].pubkey.equals(mint));
  assert.ok(ataIx.keys[5].pubkey.equals(tokenProgram));

  assert.ok(releaseIx.programId.equals(PROGRAM_ID));
  assert.ok(
    releaseIx.keys.some((key) => key.pubkey.equals(expectedAta) && key.isWritable),
    'release_payout pays into the same beneficiary ATA',
  );
}

test('release_payout crea el ATA del beneficiario con CreateIdempotent', async () => {
  await assertIdempotentPayoutAta(TOKEN_PROGRAM_ID);
});

test('release_payout con mint Token-2022 deriva el ATA con TOKEN_2022_PROGRAM_ID', async () => {
  await assertIdempotentPayoutAta(TOKEN_2022_PROGRAM_ID);
});

test('los demás builders arman su instrucción con la API real de Anchor (instruction())', async () => {
  const mint = Keypair.generate().publicKey;
  const ctx = makeContext(mint);
  const group = groupAccount(mint, Keypair.generate().publicKey);

  const built = {
    join: await buildJoinGroup(ctx, group, true),
    start: await buildStartGroup(ctx, group),
    cancel: await buildCancelGroup(ctx, group),
  };
  for (const [name, ixs] of Object.entries(built)) {
    assert.equal(ixs.length, 1, `${name} returns one instruction`);
    assert.ok(ixs[0].programId.equals(PROGRAM_ID), `${name} targets the PASANAKU program`);
  }
  // start_group passes (Member, PreContribution) pairs for every member as remaining accounts.
  assert.ok(built.start[0].keys.length >= 3 * 2);
});

test('deposit, pre_contribute y refund siguen creando el ATA faltante con Create (comportamiento previo)', async () => {
  const mint = Keypair.generate().publicKey;
  const ctx = makeContext(mint);
  const group = groupAccount(mint, Keypair.generate().publicKey);
  const ownAta = getAssociatedTokenAddressSync(mint, ctx.authority, true, TOKEN_PROGRAM_ID);

  const built = {
    deposit: await buildDeposit(ctx, group, 1),
    preContribute: await buildPreContribute(ctx, group),
    refund: await buildRefundContribution(ctx, group),
  };
  for (const [name, ixs] of Object.entries(built)) {
    assert.equal(ixs.length, 2, `${name} prepends the ATA creation`);
    assert.ok(ixs[0].programId.equals(ASSOCIATED_TOKEN_PROGRAM_ID));
    assert.deepEqual([...ixs[0].data], [], `${name} keeps the non-idempotent Create`);
    assert.ok(ixs[0].keys[1].pubkey.equals(ownAta));
    assert.ok(ixs[1].programId.equals(PROGRAM_ID));
  }
});
