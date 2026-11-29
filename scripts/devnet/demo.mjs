/**
 * Executes the full "Pasanaku UAGRM" demo on Devnet.
 *
 * Usage:
 *   export PASANAKU_TEST_MINT=<mint>
 *   node --env-file=.env scripts/devnet/demo.mjs
 *
 * Requires ~/.config/solana/pasanaku/{ana,carlos,maria}.json from `pnpm devnet:setup`
 * and the deployed program configured in SOLANA_PROGRAM_ID.
 * Every printed signature is real and can be checked in Solana Explorer.
 */
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { AnchorProvider, BN, Program, Wallet } from '@coral-xyz/anchor';
import { Connection, Keypair, PublicKey, SystemProgram } from '@solana/web3.js';
import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  getAccount,
  getAssociatedTokenAddressSync,
} from '@solana/spl-token';

const here = dirname(fileURLToPath(import.meta.url));
const idl = JSON.parse(
  readFileSync(resolve(here, '../../packages/shared/src/generated/pasanaku_protocol.json'), 'utf8'),
);

const rpcUrl = process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com';
const programIdText = process.env.SOLANA_PROGRAM_ID || process.env.VITE_SOLANA_PROGRAM_ID;
const mintText = process.env.PASANAKU_TEST_MINT || process.env.VITE_PASANAKU_TEST_MINT;
const keyDir = resolve(process.env.PASANAKU_KEYPAIR_DIR || join(homedir(), '.config/solana/pasanaku'));

if (!programIdText || !mintText) {
  throw new Error('Set SOLANA_PROGRAM_ID and PASANAKU_TEST_MINT in .env');
}
if (!idl.instructions?.length) {
  throw new Error('Generated IDL is empty. Run `pnpm anchor:build && pnpm idl:sync` first.');
}

const encoder = new TextEncoder();
const seeds = {
  group: encoder.encode('group'),
  member: encoder.encode('member'),
  vaultAuthority: encoder.encode('vault_authority'),
  round: encoder.encode('round'),
  preContribution: encoder.encode('pre_contribution'),
};
function u64Le(value) {
  const buffer = new ArrayBuffer(8);
  new DataView(buffer).setBigUint64(0, BigInt(value), true);
  return new Uint8Array(buffer);
}
function pda(parts, programId) {
  return PublicKey.findProgramAddressSync(parts, programId);
}
const findGroupPda = (programId, groupId) => pda([seeds.group, u64Le(groupId)], programId);
const findMemberPda = (programId, group, wallet) =>
  pda([seeds.member, group.toBuffer(), wallet.toBuffer()], programId);
const findVaultAuthorityPda = (programId, group) =>
  pda([seeds.vaultAuthority, group.toBuffer()], programId);
const findRoundPda = (programId, group, roundNumber) =>
  pda([seeds.round, group.toBuffer(), Uint8Array.of(roundNumber)], programId);
const findPreContributionPda = (programId, group, wallet) =>
  pda([seeds.preContribution, group.toBuffer(), wallet.toBuffer()], programId);
const findVaultAta = (programId, group, mint) => {
  const [authority] = findVaultAuthorityPda(programId, group);
  return getAssociatedTokenAddressSync(mint, authority, true);
};

const connection = new Connection(rpcUrl, 'confirmed');
const load = (name) =>
  Keypair.fromSecretKey(Uint8Array.from(JSON.parse(readFileSync(join(keyDir, `${name}.json`), 'utf8'))));
const ana = load('ana');
const carlos = load('carlos');
const maria = load('maria');
const members = [ana, carlos, maria];
const names = ['Ana', 'Carlos', 'María'];

const provider = new AnchorProvider(connection, new Wallet(ana), { commitment: 'confirmed' });
// Anchor 0.30+ signature is Program(idl, provider); the program id comes from idl.address.
const program = new Program({ ...idl, address: new PublicKey(programIdText).toBase58() }, provider);
const programId = program.programId;
const mint = new PublicKey(mintText);
const contribution = new BN(10_000_000); // 10 tokens, 6 decimals
const groupId = Math.floor(Math.random() * 1_000_000_000) + 1;

const [group] = findGroupPda(programId, groupId);
const [vaultAuthority] = findVaultAuthorityPda(programId, group);
const vault = findVaultAta(programId, group, mint);
const ata = (wallet) => getAssociatedTokenAddressSync(mint, wallet.publicKey, true);
const signatures = [];

async function send(label, builder, signers) {
  const signature = await builder.signers(signers).rpc();
  signatures.push({ label, signature });
  console.log(`✓ ${label}: ${signature}`);
  return signature;
}

async function tokenBalance(wallet) {
  return (await getAccount(connection, ata(wallet))).amount;
}

async function main() {
  console.log(`Program: ${programId.toBase58()}`);
  console.log(`Test mint: ${mint.toBase58()}`);
  console.log(`Group id: ${groupId}\n`);

  await send(
    'initialize_group',
    program.methods
      .initializeGroup(new BN(groupId), 'Pasanaku UAGRM', 'Demo competitiva', 3, contribution, 0)
      .accounts({
        creator: ana.publicKey,
        mint,
        group,
        vaultAuthority,
        vault,
        associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      }),
    [ana],
  );

  for (let index = 0; index < members.length; index += 1) {
    const wallet = members[index];
    const [member] = findMemberPda(programId, group, wallet.publicKey);
    await send(
      `join_group: ${names[index]}`,
      program.methods
        .joinGroup(true)
        .accounts({ group, participant: wallet.publicKey, member, systemProgram: SystemProgram.programId }),
      [wallet],
    );
  }

  const [round1] = findRoundPda(programId, group, 1);
  const remainingAccounts = members.flatMap((wallet) => [
    { pubkey: findMemberPda(programId, group, wallet.publicKey)[0], isSigner: false, isWritable: true },
    { pubkey: findPreContributionPda(programId, group, wallet.publicKey)[0], isSigner: false, isWritable: true },
  ]);
  await send(
    'start_group',
    program.methods
      .startGroup()
      .accounts({ creator: ana.publicKey, group, round: round1, systemProgram: SystemProgram.programId })
      .remainingAccounts(remainingAccounts),
    [ana],
  );

  for (let round = 1; round <= 3; round += 1) {
    const [roundPda] = findRoundPda(programId, group, round);
    const [nextRound] = findRoundPda(programId, group, round + 1);
    const beneficiary = members[round - 1];

    for (const wallet of members) {
      const [member] = findMemberPda(programId, group, wallet.publicKey);
      await send(
        `deposit(round ${round}): ${names[members.indexOf(wallet)]}`,
        program.methods
          .deposit(round)
          .accounts({
            participant: wallet.publicKey,
            group,
            member,
            round: roundPda,
            participantTokenAccount: ata(wallet),
            vault,
            mint,
            vaultAuthority,
            tokenProgram: TOKEN_PROGRAM_ID,
          }),
        [wallet],
      );
    }

    const before = await tokenBalance(beneficiary);
    await send(
      `release_payout(round ${round}): ${names[round - 1]}`,
      program.methods
        .releasePayout(round)
        .accounts({
          caller: ana.publicKey,
          group,
          beneficiary: beneficiary.publicKey,
          beneficiaryMember: findMemberPda(programId, group, beneficiary.publicKey)[0],
          round: roundPda,
          beneficiaryTokenAccount: ata(beneficiary),
          vault,
          mint,
          vaultAuthority,
          nextRound,
          tokenProgram: TOKEN_PROGRAM_ID,
          systemProgram: SystemProgram.programId,
        }),
      [ana],
    );
    const after = await tokenBalance(beneficiary);
    if (after - before !== 30_000_000n) {
      throw new Error(`Round ${round}: expected payout of 30 tokens, got ${after - before}`);
    }
    console.log(`  Payout verified: +30 tokens for ${names[round - 1]}\n`);
  }

  const state = await program.account.group.fetch(group);
  console.log(`Final status: ${JSON.stringify(state.status)}`);
  console.log(`Explorer: https://explorer.solana.com/address/${group.toBase58()}?cluster=devnet`);
  console.log(`\n${signatures.length} verified signatures:`);
  for (const item of signatures) console.log(`${item.label} | ${item.signature}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
