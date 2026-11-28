import { getAssociatedTokenAddressSync } from '@solana/spl-token';
import { PublicKey } from '@solana/web3.js';

import { SEEDS } from './constants';

function u64Bytes(value: number | bigint): Uint8Array {
  const buffer = new ArrayBuffer(8);
  new DataView(buffer).setBigUint64(0, BigInt(value), true);
  return new Uint8Array(buffer);
}

export function findGroupPda(programId: PublicKey, groupId: number | bigint) {
  return PublicKey.findProgramAddressSync([SEEDS.group, u64Bytes(groupId)], programId);
}

export function findMemberPda(programId: PublicKey, group: PublicKey, wallet: PublicKey) {
  return PublicKey.findProgramAddressSync(
    [SEEDS.member, group.toBuffer(), wallet.toBuffer()],
    programId,
  );
}

export function findVaultAuthorityPda(programId: PublicKey, group: PublicKey) {
  return PublicKey.findProgramAddressSync([SEEDS.vaultAuthority, group.toBuffer()], programId);
}

export function findRoundPda(programId: PublicKey, group: PublicKey, roundNumber: number) {
  return PublicKey.findProgramAddressSync(
    [SEEDS.round, group.toBuffer(), Uint8Array.of(roundNumber)],
    programId,
  );
}

export function findPreContributionPda(programId: PublicKey, group: PublicKey, wallet: PublicKey) {
  return PublicKey.findProgramAddressSync(
    [SEEDS.preContribution, group.toBuffer(), wallet.toBuffer()],
    programId,
  );
}

export function findVaultAta(programId: PublicKey, group: PublicKey, mint: PublicKey) {
  const [authority] = findVaultAuthorityPda(programId, group);
  return getAssociatedTokenAddressSync(mint, authority, true);
}
