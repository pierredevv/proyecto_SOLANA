import {
  findGroupPda,
  findMemberPda,
  findPreContributionPda,
  findRoundPda,
  findVaultAta,
  findVaultAuthorityPda,
  type GroupAccount,
} from '@pasanaku/shared';

import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountIdempotentInstruction,
  createAssociatedTokenAccountInstruction,
  getAssociatedTokenAddressSync,
} from '@solana/spl-token';
import { PublicKey, SystemProgram, type TransactionInstruction } from '@solana/web3.js';
import type BN from 'bn.js';

import {
  methodsOf,
  type AccountMetaInput,
  type InstructionBuilder,
  type TxContext,
} from './program';

export type InitializeGroupParams = {
  groupId: BN;
  mint: PublicKey;
  name: string;
  description: string;
  maxMembers: number;
  contributionAmount: BN;
  frequency: number;
};

function programId(ctx: TxContext): PublicKey {
  return ctx.program.programId;
}

/** Token-2022 mints are supported through Anchor's token interface. */
async function tokenProgramForMint(ctx: TxContext, mint: PublicKey): Promise<PublicKey> {
  const info = await ctx.connection.getAccountInfo(mint, 'confirmed');
  return info?.owner ?? TOKEN_PROGRAM_ID;
}

function ataFor(owner: PublicKey, mint: PublicKey, tokenProgram: PublicKey): PublicKey {
  return getAssociatedTokenAddressSync(mint, owner, true, tokenProgram, ASSOCIATED_TOKEN_PROGRAM_ID);
}

async function ensureAtaInstructions(
  ctx: TxContext,
  owner: PublicKey,
  mint: PublicKey,
  tokenProgram: PublicKey,
): Promise<TransactionInstruction[]> {
  const ata = ataFor(owner, mint, tokenProgram);
  const info = await ctx.connection.getAccountInfo(ata, 'confirmed');
  if (info) return [];
  return [
    createAssociatedTokenAccountInstruction(
      ctx.authority,
      ata,
      owner,
      mint,
      tokenProgram,
      ASSOCIATED_TOKEN_PROGRAM_ID,
    ),
  ];
}

function method(ctx: TxContext, name: string, ...args: unknown[]): InstructionBuilder {
  const factory = methodsOf(ctx.program)[name];
  if (!factory) throw new Error(`instruction-not-found:${name}`);
  return factory(...args);
}

/** initialize_group(groupId, name, description, maxMembers, contributionAmount, frequency) */
export async function buildInitializeGroup(
  ctx: TxContext,
  params: InitializeGroupParams,
): Promise<TransactionInstruction[]> {
  const mint = params.mint;
  const tokenProgram = await tokenProgramForMint(ctx, mint);
  // group_id is a u64 (CreateGroup generates ~58-bit ids); BN.toNumber() throws above 53 bits.
  const [group] = findGroupPda(programId(ctx), BigInt(params.groupId.toString()));
  const [vaultAuthority] = findVaultAuthorityPda(programId(ctx), group);
  const vault = findVaultAta(programId(ctx), group, mint);

  const builder = method(
    ctx,
    'initializeGroup',
    params.groupId,
    params.name,
    params.description,
    params.maxMembers,
    params.contributionAmount,
    params.frequency,
  ).accounts({
    creator: ctx.authority,
    mint,
    group,
    vaultAuthority,
    vault,
    associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
    tokenProgram,
    systemProgram: SystemProgram.programId,
  });

  return builder.instruction().then((ix) => [ix]);
}

/** join_group(accepted_conditions) — the UI checkbox is an explicit on-chain argument. */
export async function buildJoinGroup(
  ctx: TxContext,
  group: GroupAccount,
  acceptedConditions: boolean,
): Promise<TransactionInstruction[]> {
  const [member] = findMemberPda(programId(ctx), group.publicKey, ctx.authority);
  return method(ctx, 'joinGroup', acceptedConditions)
    .accounts({
      group: group.publicKey,
      participant: ctx.authority,
      member,
      systemProgram: SystemProgram.programId,
    })
    .instruction().then((ix) => [ix]);
}

/** pre_contribute() — voluntary, refundable contribution before start_group. */
export async function buildPreContribute(
  ctx: TxContext,
  group: GroupAccount,
): Promise<TransactionInstruction[]> {
  const tokenProgram = await tokenProgramForMint(ctx, group.mint);
  const [member] = findMemberPda(programId(ctx), group.publicKey, ctx.authority);
  const [preContribution] = findPreContributionPda(programId(ctx), group.publicKey, ctx.authority);
  const contributorAta = ataFor(ctx.authority, group.mint, tokenProgram);
  const vault = findVaultAta(programId(ctx), group.publicKey, group.mint);
  const [vaultAuthority] = findVaultAuthorityPda(programId(ctx), group.publicKey);

  const ataIx = await ensureAtaInstructions(ctx, ctx.authority, group.mint, tokenProgram);
  const preIx = await method(ctx, 'preContribute')
    .accounts({
      group: group.publicKey,
      member,
      contributor: ctx.authority,
      preContribution,
      contributorTokenAccount: contributorAta,
      vault,
      mint: group.mint,
      vaultAuthority,
      tokenProgram,
      systemProgram: SystemProgram.programId,
    })
    .instruction().then((ix) => [ix]);

  return [...ataIx, ...preIx];
}

/**
 * start_group(): the program reads ALL members from `remainingAccounts`, in payout order,
 * as (Member PDA, PreContribution PDA) pairs. Missing pre-contributions are represented
 * by their (non-existent) PDA and skipped on-chain — they must still be passed.
 */
export async function buildStartGroup(
  ctx: TxContext,
  group: GroupAccount,
): Promise<TransactionInstruction[]> {
  const wallets = group.payoutOrder.slice(0, group.memberCount);
  if (wallets.length !== group.memberCount || group.memberCount === 0) {
    throw new Error('start-requires-full-payout-order');
  }

  const [round] = findRoundPda(programId(ctx), group.publicKey, 1);
  const remainingAccounts: AccountMetaInput[] = wallets.flatMap((wallet) => {
    const [member] = findMemberPda(programId(ctx), group.publicKey, wallet);
    const [preContribution] = findPreContributionPda(programId(ctx), group.publicKey, wallet);
    return [
      { pubkey: member, isSigner: false, isWritable: true },
      { pubkey: preContribution, isSigner: false, isWritable: true },
    ];
  });

  return method(ctx, 'startGroup')
    .accounts({
      creator: ctx.authority,
      group: group.publicKey,
      round,
      systemProgram: SystemProgram.programId,
    })
    .remainingAccounts(remainingAccounts)
    .instruction().then((ix) => [ix]);
}

/** deposit(round_number) */
export async function buildDeposit(
  ctx: TxContext,
  group: GroupAccount,
  roundNumber: number,
): Promise<TransactionInstruction[]> {
  const tokenProgram = await tokenProgramForMint(ctx, group.mint);
  const [member] = findMemberPda(programId(ctx), group.publicKey, ctx.authority);
  const [round] = findRoundPda(programId(ctx), group.publicKey, roundNumber);
  const contributorAta = ataFor(ctx.authority, group.mint, tokenProgram);
  const vault = findVaultAta(programId(ctx), group.publicKey, group.mint);
  const [vaultAuthority] = findVaultAuthorityPda(programId(ctx), group.publicKey);

  const ataIx = await ensureAtaInstructions(ctx, ctx.authority, group.mint, tokenProgram);
  const depositIx = await method(ctx, 'deposit', roundNumber)
    .accounts({
      participant: ctx.authority,
      group: group.publicKey,
      member,
      round,
      participantTokenAccount: contributorAta,
      vault,
      mint: group.mint,
      vaultAuthority,
      tokenProgram,
    })
    .instruction().then((ix) => [ix]);

  return [...ataIx, ...depositIx];
}

/**
 * release_payout(round_number): beneficiary is read from group.payoutOrder on-chain.
 * `nextRound` must always be supplied, including for the final round.
 */
export async function buildReleasePayout(
  ctx: TxContext,
  group: GroupAccount,
  roundNumber: number,
): Promise<TransactionInstruction[]> {
  const beneficiary = group.payoutOrder[roundNumber - 1];
  if (!beneficiary) throw new Error('beneficiary-not-found');

  const tokenProgram = await tokenProgramForMint(ctx, group.mint);
  const [beneficiaryMember] = findMemberPda(programId(ctx), group.publicKey, beneficiary);
  const [round] = findRoundPda(programId(ctx), group.publicKey, roundNumber);
  const [nextRound] = findRoundPda(programId(ctx), group.publicKey, roundNumber + 1);
  const beneficiaryAta = ataFor(beneficiary, group.mint, tokenProgram);
  const vault = findVaultAta(programId(ctx), group.publicKey, group.mint);
  const [vaultAuthority] = findVaultAuthorityPda(programId(ctx), group.publicKey);

  // Always prepend CreateIdempotent: no RPC pre-check, and no race if the ATA is
  // created or closed between building and sending the payout transaction.
  const ataIx = createAssociatedTokenAccountIdempotentInstruction(
    ctx.authority,
    beneficiaryAta,
    beneficiary,
    group.mint,
    tokenProgram,
    ASSOCIATED_TOKEN_PROGRAM_ID,
  );
  const releaseIx = await method(ctx, 'releasePayout', roundNumber)
    .accounts({
      caller: ctx.authority,
      group: group.publicKey,
      beneficiary,
      beneficiaryMember,
      round,
      beneficiaryTokenAccount: beneficiaryAta,
      vault,
      mint: group.mint,
      vaultAuthority,
      nextRound,
      tokenProgram,
      systemProgram: SystemProgram.programId,
    })
    .instruction().then((ix) => [ix]);

  return [ataIx, ...releaseIx];
}

/** cancel_group() — creator only, before start. */
export async function buildCancelGroup(
  ctx: TxContext,
  group: GroupAccount,
): Promise<TransactionInstruction[]> {
  return method(ctx, 'cancelGroup')
    .accounts({ creator: ctx.authority, group: group.publicKey })
    .instruction().then((ix) => [ix]);
}

/** refund_contribution() — only the original contributor, after cancellation. */
export async function buildRefundContribution(
  ctx: TxContext,
  group: GroupAccount,
): Promise<TransactionInstruction[]> {
  const tokenProgram = await tokenProgramForMint(ctx, group.mint);
  const [preContribution] = findPreContributionPda(programId(ctx), group.publicKey, ctx.authority);
  const contributorAta = ataFor(ctx.authority, group.mint, tokenProgram);
  const vault = findVaultAta(programId(ctx), group.publicKey, group.mint);
  const [vaultAuthority] = findVaultAuthorityPda(programId(ctx), group.publicKey);

  const ataIx = await ensureAtaInstructions(ctx, ctx.authority, group.mint, tokenProgram);
  const refundIx = await method(ctx, 'refundContribution')
    .accounts({
      contributor: ctx.authority,
      group: group.publicKey,
      preContribution,
      contributorTokenAccount: contributorAta,
      vault,
      mint: group.mint,
      vaultAuthority,
      tokenProgram,
    })
    .instruction().then((ix) => [ix]);

  return [...ataIx, ...refundIx];
}
