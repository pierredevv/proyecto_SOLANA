import {
  findGroupPda,
  findMemberPda,
  findPreContributionPda,
  findRoundPda,
  findVaultAta,
  type GroupAccount,
  type MemberAccount,
  type PreContributionAccount,
  type RoundAccount,
} from '@pasanaku/shared';
import type { Program, Idl } from '@coral-xyz/anchor';
import { TOKEN_PROGRAM_ID, getAccount, getAssociatedTokenAddressSync } from '@solana/spl-token';
import { PublicKey, type Commitment, type Connection } from '@solana/web3.js';
import BN from 'bn.js';

import { getProgramId } from '../../config';
import type { GroupOverview } from '../../types';
import { getReadOnlyProgram, getConnection } from './program';
import { isDefaultPubkey, statusName, toBN } from './format';

type AccountReader = {
  fetch: (address: PublicKey, commitment?: Commitment) => Promise<unknown>;
  fetchMultiple: (addresses: PublicKey[], commitment?: Commitment) => Promise<Array<unknown | null>>;
};

function readers(program: Program<Idl>) {
  return program.account as unknown as Record<string, AccountReader>;
}

function chunk<T>(items: T[], size = 100): T[][] {
  const result: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    result.push(items.slice(index, index + size));
  }
  return result;
}

async function fetchAll(
  reader: AccountReader,
  addresses: PublicKey[],
): Promise<Array<unknown | null>> {
  const batches = await Promise.all(
    chunk(addresses).map((batch) => reader.fetchMultiple(batch, 'confirmed')),
  );
  return batches.flat();
}

function toPublicKey(value: unknown): PublicKey {
  if (value instanceof PublicKey) return value;
  return new PublicKey(typeof value === 'string' ? value : (value as { toString(): string }).toString());
}

function isMissingAccountError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /account does not exist|accountnotfound|could not find account/i.test(message);
}

export function groupPublicKey(groupId: string | number | bigint): PublicKey {
  return findGroupPda(getProgramId(), BigInt(groupId))[0];
}

export async function fetchRawGroup(
  address: PublicKey,
  program = getReadOnlyProgram(),
): Promise<unknown | null> {
  try {
    return await readers(program).group.fetch(address, 'confirmed');
  } catch (error) {
    if (isMissingAccountError(error)) return null;
    throw error;
  }
}

function mapGroup(address: PublicKey, raw: unknown): GroupAccount {
  const value = raw as Record<string, unknown>;
  const payoutOrder = Array.isArray(value.payoutOrder)
    ? value.payoutOrder
        .map((entry) => toPublicKey(entry))
        .filter((key) => !isDefaultPubkey(key.toBase58()))
    : [];

  return {
    publicKey: address,
    id: toBN(value.id),
    creator: toPublicKey(value.creator),
    mint: toPublicKey(value.mint),
    decimals: Number(value.decimals ?? 6),
    name: String(value.name ?? ''),
    description: String(value.description ?? ''),
    contributionAmount: toBN(value.contributionAmount),
    maxMembers: Number(value.maxMembers ?? 0),
    memberCount: Number(value.memberCount ?? 0),
    currentRound: Number(value.currentRound ?? 0),
    status: statusName(value.status) ?? 'Created',
    frequency: Number(value.frequency ?? 0),
    createdAt: toBN(value.createdAt),
    groupBump: Number(value.groupBump ?? 0),
    vaultBump: Number(value.vaultBump ?? 0),
    orderMode: Number(value.orderMode ?? 0),
    payoutOrder,
    totalPrefunded: toBN(value.totalPrefunded),
  };
}

function mapMember(address: PublicKey, raw: unknown): MemberAccount {
  const value = raw as Record<string, unknown>;
  return {
    publicKey: address,
    group: toPublicKey(value.group),
    wallet: toPublicKey(value.wallet),
    position: Number(value.position ?? 0),
    totalContributed: toBN(value.totalContributed),
    totalReceived: toBN(value.totalReceived),
    lastContributedRound: Number(value.lastContributedRound ?? 0),
    bump: Number(value.bump ?? 0),
  };
}

function mapRound(address: PublicKey, raw: unknown): RoundAccount {
  const value = raw as Record<string, unknown>;
  return {
    publicKey: address,
    group: toPublicKey(value.group),
    roundNumber: Number(value.roundNumber ?? 0),
    beneficiary: toPublicKey(value.beneficiary),
    contributionsCount: Number(value.contributionsCount ?? 0),
    distributed: Boolean(value.distributed),
    bump: Number(value.bump ?? 0),
  };
}

function mapPreContribution(address: PublicKey, raw: unknown): PreContributionAccount {
  const value = raw as Record<string, unknown>;
  return {
    publicKey: address,
    group: toPublicKey(value.group),
    member: toPublicKey(value.member),
    amount: toBN(value.amount),
    consumed: Boolean(value.consumed),
    refunded: Boolean(value.refunded),
    bump: Number(value.bump ?? 0),
  };
}

export async function fetchVaultAmount(
  connection: Connection,
  group: GroupAccount,
): Promise<BN> {
  const vaultAta = findVaultAta(getProgramId(), group.publicKey, group.mint);
  try {
    const mintInfo = await connection.getAccountInfo(group.mint, 'confirmed');
    const tokenProgram = mintInfo?.owner ?? TOKEN_PROGRAM_ID;
    const account = await getAccount(connection, vaultAta, 'confirmed', tokenProgram);
    return toBN(account.amount);
  } catch {
    // A vault without deposits may not have been initialized yet.
    return new BN(0);
  }
}

export async function fetchGroupBundleByAddress(
  address: PublicKey,
  program = getReadOnlyProgram(),
  connection = getConnection(),
): Promise<GroupOverview | null> {
  const rawGroup = await fetchRawGroup(address, program);
  if (!rawGroup) return null;
  const group = mapGroup(address, rawGroup);
  const programId = getProgramId();

  const memberAddresses = group.payoutOrder.map(
    (wallet) => findMemberPda(programId, address, wallet)[0],
  );
  const roundAddresses = Array.from({ length: group.maxMembers }, (_, index) =>
    findRoundPda(programId, address, index + 1)[0],
  );
  const preContributionAddresses = group.payoutOrder.map(
    (wallet) => findPreContributionPda(programId, address, wallet)[0],
  );

  const [memberResults, roundResults, preResults, vaultAmount] = await Promise.all([
    fetchAll(readers(program).member, memberAddresses),
    fetchAll(readers(program).round, roundAddresses),
    fetchAll(readers(program).preContribution, preContributionAddresses),
    fetchVaultAmount(connection, group),
  ]);

  return {
    publicKey: address,
    id: group.id.toString(),
    group,
    vaultAmount,
    members: memberResults.flatMap((raw, index) =>
      raw ? [mapMember(memberAddresses[index], raw)] : [],
    ),
    rounds: roundResults.flatMap((raw, index) =>
      raw ? [mapRound(roundAddresses[index], raw)] : [],
    ),
    preContributions: preResults.flatMap((raw, index) =>
      raw ? [mapPreContribution(preContributionAddresses[index], raw)] : [],
    ),
  };
}

export async function fetchGroupBundle(
  groupId: string | number | bigint,
): Promise<GroupOverview | null> {
  return fetchGroupBundleByAddress(groupPublicKey(groupId));
}

/** Best-effort parallel fetch: one bad group never breaks the whole list. */
export async function fetchGroupBundles(ids: Array<string | number>): Promise<GroupOverview[]> {
  const results = await Promise.allSettled(ids.map((id) => fetchGroupBundle(id)));
  return results.flatMap((result) => (result.status === 'fulfilled' && result.value ? [result.value] : []));
}

export async function fetchTokenBalance(
  connection: Connection,
  owner: PublicKey,
  mint: PublicKey,
): Promise<BN | null> {
  const ata = getAssociatedTokenAddressSync(mint, owner, true);
  try {
    const mintInfo = await connection.getAccountInfo(mint, 'confirmed');
    const account = await getAccount(
      connection,
      ata,
      'confirmed',
      mintInfo?.owner ?? TOKEN_PROGRAM_ID,
    );
    return toBN(account.amount);
  } catch {
    return null;
  }
}
