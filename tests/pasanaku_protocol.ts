/**
 * PASANAKU Anchor integration tests.
 * Run with `anchor test` (starts a local validator). All assertions read real on-chain state.
 */
import assert from 'node:assert/strict';
import * as anchor from '@coral-xyz/anchor';
import { BN } from '@coral-xyz/anchor';
import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccount,
  createAssociatedTokenAccountInstruction,
  createMint,
  getAccount,
  getAssociatedTokenAddressSync,
  mintTo,
} from '@solana/spl-token';
import {
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
} from '@solana/web3.js';

import {
  findGroupPda,
  findMemberPda,
  findPreContributionPda,
  findRoundPda,
  findVaultAta,
  findVaultAuthorityPda,
} from '../packages/shared/src/pdas';

const provider = anchor.AnchorProvider.env();
anchor.setProvider(provider);
const program = anchor.workspace.PasanakuProtocol as anchor.Program;
const connection = provider.connection;
const payer = provider.wallet.publicKey;
// SPL helpers need the actual signer (Keypair), not Anchor's wallet wrapper.
const payerKeypair = (provider.wallet as anchor.Wallet).payer;
const programId = program.programId;

const CONTRIBUTION = new BN(10_000_000); // 10 tokens, 6 decimals
const MAX = 3;
const failures: string[] = [];
const passed: string[] = [];

async function test(name: string, fn: () => Promise<void>): Promise<void> {
  try {
    await fn();
    passed.push(name);
    console.log(`  ✓ ${name}`);
  } catch (error) {
    const detail = error instanceof Error ? error.message || error.stack || String(error) : String(error);
    failures.push(`${name}: ${detail}`);
    console.error(`  ✗ ${name}: ${detail}`);
  }
}

async function expectReject(promise: Promise<unknown>, reason: string): Promise<void> {
  let rejected = false;
  try {
    await promise;
  } catch {
    rejected = true;
  }
  assert.ok(rejected, `Expected rejection: ${reason}`);
}

function anchorErrorCode(error: unknown): string | undefined {
  const candidate = error as {
    error?: { errorCode?: { code?: string } };
    errorCode?: { code?: string };
  };
  return candidate.error?.errorCode?.code ?? candidate.errorCode?.code;
}

async function expectAnchorError(
  promise: Promise<unknown>,
  code: string,
  reason: string,
): Promise<void> {
  let error: unknown;
  try {
    await promise;
  } catch (caught) {
    error = caught;
  }
  assert.ok(error, `Expected rejection: ${reason}`);
  const actual = anchorErrorCode(error);
  const logs = (error as { logs?: string[] }).logs?.join(' | ') ?? '';
  assert.equal(
    actual,
    code,
    `Expected Anchor error ${code} but got ${actual ?? '<none>'}: ${reason}${logs ? ` | ${logs}` : ''}`,
  );
}

async function fund(wallet: PublicKey, sol = 2): Promise<void> {
  const signature = await connection.requestAirdrop(wallet, sol * LAMPORTS_PER_SOL);
  await connection.confirmTransaction(signature, 'confirmed');
}

async function tokenBalance(ata: PublicKey): Promise<bigint> {
  const account = await getAccount(connection, ata);
  return account.amount;
}

function groupAccounts(groupId: number, mint: PublicKey, creator: Keypair) {
  const [group] = findGroupPda(programId, groupId);
  const [vaultAuthority] = findVaultAuthorityPda(programId, group);
  const vault = findVaultAta(programId, group, mint);
  return { group, vaultAuthority, vault, creator: creator.publicKey };
}

async function initialize(
  groupId: number,
  creator: Keypair,
  mint: PublicKey,
  maxMembers = MAX,
  amount = CONTRIBUTION,
) {
  const accounts = groupAccounts(groupId, mint, creator);
  await program.methods
    .initializeGroup(
      new BN(groupId),
      'Pasanaku UAGRM',
      'Demo competitiva',
      maxMembers,
      amount,
      0,
    )
    .accounts({
      creator: accounts.creator,
      mint,
      group: accounts.group,
      vaultAuthority: accounts.vaultAuthority,
      vault: accounts.vault,
      associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
      tokenProgram: TOKEN_PROGRAM_ID,
      systemProgram: SystemProgram.programId,
    })
    .signers([creator])
    .rpc();
  return accounts;
}

async function join(groupId: number, group: PublicKey, wallet: Keypair) {
  const [member] = findMemberPda(programId, group, wallet.publicKey);
  await program.methods
    .joinGroup(true)
    .accounts({
      group,
      participant: wallet.publicKey,
      member,
      systemProgram: SystemProgram.programId,
    })
    .signers([wallet])
    .rpc();
  return member;
}

async function start(groupId: number, group: PublicKey, creator: Keypair, wallets: Keypair[]) {
  const [round] = findRoundPda(programId, group, 1);
  const remaining = wallets.flatMap((wallet) => [
    { pubkey: findMemberPda(programId, group, wallet.publicKey)[0], isSigner: false, isWritable: true },
    { pubkey: findPreContributionPda(programId, group, wallet.publicKey)[0], isSigner: false, isWritable: true },
  ]);
  await program.methods
    .startGroup()
    .accounts({ creator: creator.publicKey, group, round, systemProgram: SystemProgram.programId })
    .remainingAccounts(remaining)
    .signers([creator])
    .rpc();
  return round;
}

async function deposit(groupId: number, group: PublicKey, mint: PublicKey, wallet: Keypair, round: number) {
  const [member] = findMemberPda(programId, group, wallet.publicKey);
  const [roundPda] = findRoundPda(programId, group, round);
  const [vaultAuthority] = findVaultAuthorityPda(programId, group);
  const vault = findVaultAta(programId, group, mint);
  const userAta = getAssociatedTokenAddressSync(mint, wallet.publicKey, true);
  await program.methods
    .deposit(round)
    .accounts({
      participant: wallet.publicKey,
      group,
      member,
      round: roundPda,
      participantTokenAccount: userAta,
      vault,
      mint,
      vaultAuthority,
      tokenProgram: TOKEN_PROGRAM_ID,
    })
    .signers([wallet])
    .rpc();
}

async function release(
  group: PublicKey,
  mint: PublicKey,
  creator: Keypair,
  beneficiary: Keypair,
  round: number,
) {
  const [roundPda] = findRoundPda(programId, group, round);
  const [vaultAuthority] = findVaultAuthorityPda(programId, group);
  const vault = findVaultAta(programId, group, mint);
  const [beneficiaryMember] = findMemberPda(programId, group, beneficiary.publicKey);
  const beneficiaryAta = getAssociatedTokenAddressSync(mint, beneficiary.publicKey, true);
  const [nextRound] = findRoundPda(programId, group, round + 1);
  await program.methods
    .releasePayout(round)
    .accounts({
      caller: creator.publicKey,
      group,
      beneficiary: beneficiary.publicKey,
      beneficiaryMember,
      round: roundPda,
      beneficiaryTokenAccount: beneficiaryAta,
      vault,
      mint,
      vaultAuthority,
      nextRound,
      tokenProgram: TOKEN_PROGRAM_ID,
      systemProgram: SystemProgram.programId,
    })
    .signers([creator])
    .rpc();
}

async function main(): Promise<void> {
  console.log('\nPASANAKU — Anchor integration tests\n');

  const creator = Keypair.generate();
  const ana = Keypair.generate();
  const carlos = Keypair.generate();
  const maria = Keypair.generate();
  const outsider = Keypair.generate();
  const wallets = [ana, carlos, maria];
  await Promise.all(
    [creator, ana, carlos, maria, outsider].map((wallet) => fund(wallet.publicKey)),
  );

  const mint = await createMint(connection, payerKeypair, payer, null, 6);
  const otherMint = await createMint(connection, payerKeypair, payer, null, 6);
  for (const wallet of [creator, ana, carlos, maria]) {
    const ata = await createAssociatedTokenAccount(connection, payerKeypair, mint, wallet.publicKey);
    await mintTo(connection, payerKeypair, mint, ata, payer, 100_000_000);
  }
  const outsiderAta = await createAssociatedTokenAccount(
    connection,
    payerKeypair,
    mint,
    outsider.publicKey,
  );
  await mintTo(connection, payerKeypair, mint, outsiderAta, payer, 100_000_000);

  // ── creation ──────────────────────────────────────────────────────────
  const groupId = Math.floor(Math.random() * 1_000_000_000) + 1;
  let accounts!: ReturnType<typeof groupAccounts>;

  await test('creates a valid group with PDA vault', async () => {
    accounts = await initialize(groupId, creator, mint);
    const group = await program.account.group.fetch(accounts.group);
    assert.equal(group.maxMembers, MAX);
    assert.equal(group.contributionAmount.toNumber(), CONTRIBUTION.toNumber());
    assert.equal(group.creator.toBase58(), creator.publicKey.toBase58());
    const vaultAccount = await getAccount(connection, accounts.vault);
    assert.equal(vaultAccount.owner.toBase58(), accounts.vaultAuthority.toBase58());
    assert.equal(vaultAccount.amount, 0n);
  });

  await test('rejects invalid capacity and zero contribution', async () => {
    await expectReject(initialize(groupId + 100, creator, mint, 1), 'capacity below 2');
    await expectReject(
      initialize(groupId + 101, creator, mint, MAX, new BN(0)),
      'zero contribution',
    );
  });

  // ── membership ────────────────────────────────────────────────────────
  await test('registers participants in payout order and rejects duplicates', async () => {
    await join(groupId, accounts.group, ana);
    await join(groupId, accounts.group, carlos);
    await join(groupId, accounts.group, maria);
    await expectReject(join(groupId, accounts.group, ana), 'duplicate wallet');
    const group = await program.account.group.fetch(accounts.group);
    assert.equal(group.memberCount, 3);
    assert.equal(group.payoutOrder[0].toBase58(), ana.publicKey.toBase58());
    assert.equal(group.payoutOrder[1].toBase58(), carlos.publicKey.toBase58());
    assert.equal(group.payoutOrder[2].toBase58(), maria.publicKey.toBase58());
    assert.deepEqual(group.status, { ready: {} });
  });

  await test('rejects joining beyond capacity', async () => {
    const gid = groupId + 200;
    const small = await initialize(gid, creator, mint, 2);
    await join(gid, small.group, ana);
    await join(gid, small.group, carlos);
    await expectReject(join(gid, small.group, maria), 'capacity exceeded');
  });

  // ── start ─────────────────────────────────────────────────────────────
  await test('starts the group and locks the payout order', async () => {
    await start(groupId, accounts.group, creator, wallets);
    const group = await program.account.group.fetch(accounts.group);
    assert.equal(group.currentRound, 1);
    assert.deepEqual(group.status, { active: {} });
    const round = await program.account.round.fetch(findRoundPda(programId, accounts.group, 1)[0]);
    assert.equal(round.beneficiary.toBase58(), ana.publicKey.toBase58());
    assert.equal(round.contributionsCount, 0);
  });

  await test('rejects a swapped payout order at start', async () => {
    const gid = groupId + 400;
    const ordered = await initialize(gid, creator, mint, 2);
    await join(gid, ordered.group, ana);
    await join(gid, ordered.group, carlos);
    const [roundPda] = findRoundPda(programId, ordered.group, 1);
    const remaining = [carlos, ana].flatMap((wallet) => [
      {
        pubkey: findMemberPda(programId, ordered.group, wallet.publicKey)[0],
        isSigner: false,
        isWritable: true,
      },
      {
        pubkey: findPreContributionPda(programId, ordered.group, wallet.publicKey)[0],
        isSigner: false,
        isWritable: true,
      },
    ]);
    await expectAnchorError(
      program.methods
        .startGroup()
        .accounts({
          creator: creator.publicKey,
          group: ordered.group,
          round: roundPda,
          systemProgram: SystemProgram.programId,
        })
        .remainingAccounts(remaining)
        .signers([creator])
        .rpc(),
      'InvalidPayoutOrder',
      'swapped payout order at start',
    );
    const group = await program.account.group.fetch(ordered.group);
    assert.deepEqual(group.status, { ready: {} });
    assert.equal(group.currentRound, 0);
  });

  await test('rejects invalid pre-contributions', async () => {
    await expectAnchorError(
      program.methods
        .preContribute()
        .accounts({
          group: accounts.group,
          member: findMemberPda(programId, accounts.group, ana.publicKey)[0],
          contributor: ana.publicKey,
          preContribution: findPreContributionPda(programId, accounts.group, ana.publicKey)[0],
          contributorTokenAccount: getAssociatedTokenAddressSync(mint, ana.publicKey, true),
          vault: accounts.vault,
          mint,
          vaultAuthority: accounts.vaultAuthority,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .signers([ana])
        .rpc(),
      'InvalidGroupState',
      'pre-funding after the group started',
    );

    const gid = groupId + 500;
    const ready = await initialize(gid, creator, mint, 2);
    await join(gid, ready.group, ana);
    await join(gid, ready.group, carlos);
    const wrongContributorAta = await createAssociatedTokenAccount(
      connection,
      payerKeypair,
      otherMint,
      ana.publicKey,
    );
    // The vault authority is an off-curve PDA: derive the ATA with allowOwnerOffCurve
    // and create it with a raw instruction instead of the convenience helper.
    const wrongVault = getAssociatedTokenAddressSync(otherMint, ready.vaultAuthority, true);
    await provider.sendAndConfirm(
      new Transaction().add(
        createAssociatedTokenAccountInstruction(payer, wrongVault, ready.vaultAuthority, otherMint),
      ),
      [],
    );
    await expectAnchorError(
      program.methods
        .preContribute()
        .accounts({
          group: ready.group,
          member: findMemberPda(programId, ready.group, ana.publicKey)[0],
          contributor: ana.publicKey,
          preContribution: findPreContributionPda(programId, ready.group, ana.publicKey)[0],
          contributorTokenAccount: wrongContributorAta,
          vault: wrongVault,
          mint: otherMint,
          vaultAuthority: ready.vaultAuthority,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .signers([ana])
        .rpc(),
      'InvalidMint',
      'pre-funding with the wrong mint',
    );
  });

  await test('rejects unauthorized, wrong-mint and incorrect-balance deposits', async () => {
    const [member] = findMemberPda(programId, accounts.group, outsider.publicKey);
    const [roundPda] = findRoundPda(programId, accounts.group, 1);
    await expectReject(
      program.methods
        .deposit(1)
        .accounts({
          participant: outsider.publicKey,
          group: accounts.group,
          member,
          round: roundPda,
          participantTokenAccount: outsiderAta,
          vault: accounts.vault,
          mint,
          vaultAuthority: accounts.vaultAuthority,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .signers([outsider])
        .rpc(),
      'unregistered wallet',
    );

    const wrongVault = findVaultAta(programId, accounts.group, otherMint);
    await expectReject(
      program.methods
        .deposit(1)
        .accounts({
          participant: ana.publicKey,
          group: accounts.group,
          member: findMemberPda(programId, accounts.group, ana.publicKey)[0],
          round: roundPda,
          participantTokenAccount: getAssociatedTokenAddressSync(mint, ana.publicKey, true),
          vault: wrongVault,
          mint: otherMint,
          vaultAuthority: accounts.vaultAuthority,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .signers([ana])
        .rpc(),
      'wrong mint',
    );

    const empty = Keypair.generate();
    await fund(empty.publicKey);
    await join(groupId, accounts.group, empty).catch(() => undefined); // group is full, intentionally ignored
    const [emptyMember] = findMemberPda(programId, accounts.group, empty.publicKey);
    await expectReject(
      program.methods
        .deposit(1)
        .accounts({
          participant: empty.publicKey,
          group: accounts.group,
          member: emptyMember,
          round: roundPda,
          participantTokenAccount: getAssociatedTokenAddressSync(mint, empty.publicKey, true),
          vault: accounts.vault,
          mint,
          vaultAuthority: accounts.vaultAuthority,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .signers([empty])
        .rpc(),
      'wallet without exact contribution balance',
    );
  });

  // ── payout guards ─────────────────────────────────────────────────────
  await test('blocks payout until every member contributed', async () => {
    await expectReject(release(accounts.group, mint, creator, ana, 1), 'incomplete round');
  });

  await test('rejects duplicate deposits in the same round', async () => {
    await deposit(groupId, accounts.group, mint, ana, 1);
    await expectReject(deposit(groupId, accounts.group, mint, ana, 1), 'duplicate contribution');
  });

  await test('first round pays exactly 30 tokens to Ana', async () => {
    await deposit(groupId, accounts.group, mint, carlos, 1);
    await deposit(groupId, accounts.group, mint, maria, 1);
    const group = await program.account.group.fetch(accounts.group);
    assert.deepEqual(group.status, { payoutReady: {} });
    assert.equal(await tokenBalance(accounts.vault), 30_000_000n);
    const before = await tokenBalance(getAssociatedTokenAddressSync(mint, ana.publicKey, true));
    await release(accounts.group, mint, creator, ana, 1);
    const after = await tokenBalance(getAssociatedTokenAddressSync(mint, ana.publicKey, true));
    assert.equal(after - before, 30_000_000n);
    assert.equal(await tokenBalance(accounts.vault), 0n);
  });

  await test('rejects duplicated payout and wrong beneficiary', async () => {
    await expectReject(release(accounts.group, mint, creator, ana, 1), 'duplicate payout');
    await expectReject(release(accounts.group, mint, creator, carlos, 2), 'wrong beneficiary');
  });

  // ── full cycle ────────────────────────────────────────────────────────
  await test('completes rounds 2 and 3 and marks group COMPLETED', async () => {
    for (const [round, beneficiary] of [
      [2, carlos],
      [3, maria],
    ] as const) {
      for (const wallet of wallets) await deposit(groupId, accounts.group, mint, wallet, round);
      assert.equal(await tokenBalance(accounts.vault), 30_000_000n);
      const before = await tokenBalance(getAssociatedTokenAddressSync(mint, beneficiary.publicKey, true));
      await release(accounts.group, mint, creator, beneficiary, round);
      const after = await tokenBalance(getAssociatedTokenAddressSync(mint, beneficiary.publicKey, true));
      assert.equal(after - before, 30_000_000n);
      assert.equal(await tokenBalance(accounts.vault), 0n);
    }
    const group = await program.account.group.fetch(accounts.group);
    assert.deepEqual(group.status, { completed: {} });
    assert.equal(group.currentRound, 3);
    for (const wallet of wallets) {
      const member = await program.account.member.fetch(
        findMemberPda(programId, accounts.group, wallet.publicKey)[0],
      );
      assert.equal(member.totalContributed.toNumber(), 30_000_000);
      assert.equal(member.totalReceived.toNumber(), 30_000_000);
    }
  });

  await test('prevents payout after completion', async () => {
    await expectReject(release(accounts.group, mint, creator, maria, 3), 'completed group');
  });

  // ── cancellation and refunds ──────────────────────────────────────────
  await test('refunds every pre-contribution after cancellation', async () => {
    const gid = groupId + 300;
    const small = await initialize(gid, creator, mint, 2);
    await join(gid, small.group, ana);
    await join(gid, small.group, carlos);
    for (const wallet of [ana, carlos]) {
      const [pre] = findPreContributionPda(programId, small.group, wallet.publicKey);
      await program.methods
        .preContribute()
        .accounts({
          group: small.group,
          member: findMemberPda(programId, small.group, wallet.publicKey)[0],
          contributor: wallet.publicKey,
          preContribution: pre,
          contributorTokenAccount: getAssociatedTokenAddressSync(mint, wallet.publicKey, true),
          vault: small.vault,
          mint,
          vaultAuthority: small.vaultAuthority,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        })
        .signers([wallet])
        .rpc();
    }
    assert.equal(await tokenBalance(small.vault), 20_000_000n);
    await program.methods
      .cancelGroup()
      .accounts({ creator: creator.publicKey, group: small.group })
      .signers([creator])
      .rpc();
    await expectReject(start(gid, small.group, creator, [ana, carlos]), 'cancelled group cannot start');

    for (const wallet of [ana, carlos]) {
      const before = await tokenBalance(getAssociatedTokenAddressSync(mint, wallet.publicKey, true));
      await program.methods
        .refundContribution()
        .accounts({
          contributor: wallet.publicKey,
          group: small.group,
          preContribution: findPreContributionPda(programId, small.group, wallet.publicKey)[0],
          contributorTokenAccount: getAssociatedTokenAddressSync(mint, wallet.publicKey, true),
          vault: small.vault,
          mint,
          vaultAuthority: small.vaultAuthority,
          tokenProgram: TOKEN_PROGRAM_ID,
        })
        .signers([wallet])
        .rpc();
      const after = await tokenBalance(getAssociatedTokenAddressSync(mint, wallet.publicKey, true));
      assert.equal(after - before, 10_000_000n);
    }
    assert.equal(await tokenBalance(small.vault), 0n);
  });

  await test('cannot cancel a started group', async () => {
    await expectReject(
      program.methods
        .cancelGroup()
        .accounts({ creator: creator.publicKey, group: accounts.group })
        .signers([creator])
        .rpc(),
      'started group cancellation',
    );
  });

  await test('rejects cancellation by a non-creator', async () => {
    const gid = groupId + 600;
    const pending = await initialize(gid, creator, mint, 2);
    await join(gid, pending.group, ana);
    await expectAnchorError(
      program.methods
        .cancelGroup()
        .accounts({ creator: outsider.publicKey, group: pending.group })
        .signers([outsider])
        .rpc(),
      'UnauthorizedCreator',
      'cancellation signed by an outsider',
    );
    const group = await program.account.group.fetch(pending.group);
    assert.ok(!('cancelled' in group.status), 'group must remain cancellable by its creator');
  });

  await test('vault cannot be drained by an arbitrary signer', async () => {
    const instruction = await import('@solana/spl-token').then(({ createTransferCheckedInstruction }) =>
      createTransferCheckedInstruction(
        accounts.vault,
        mint,
        getAssociatedTokenAddressSync(mint, outsider.publicKey, true),
        payer,
        1_000_000,
        6,
      ),
    );
    const tx = new Transaction().add(instruction);
    await expectReject(
      provider.sendAndConfirm(tx, []),
      'direct transfer signed by non-authority',
    );
  });

  console.log(`\n${passed.length} passed, ${failures.length} failed\n`);
  if (failures.length > 0) {
    for (const failure of failures) console.error(` - ${failure}`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
