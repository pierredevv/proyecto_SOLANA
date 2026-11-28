import { BorshAccountsCoder, type Idl } from "@coral-xyz/anchor";
import {
  FREQUENCY,
  PASANAKU_IDL,
  findGroupPda,
  findMemberPda,
  findPreContributionPda,
  findRoundPda,
  findVaultAuthorityPda,
} from "@pasanaku/shared";
import { PublicKey, type AccountInfo } from "@solana/web3.js";

import { env } from "../config/env.js";
import { HttpError } from "../middleware/errorHandler.js";
import { connection } from "./solanaReader.js";

const idl = PASANAKU_IDL as unknown as Idl;
const coder = new BorshAccountsCoder(idl);
const programId = new PublicKey(env.PROGRAM_ID ?? PASANAKU_IDL.address);
const COMMITMENT = "confirmed" as const;

// The raw generated IDL uses snake_case field names. BorshAccountsCoder returns
// exactly those names, so keep them here and expose camelCase only in the API response.
type DecodedGroup = {
  id: unknown;
  creator: unknown;
  mint: unknown;
  decimals: number;
  name: string;
  description: string;
  contribution_amount: unknown;
  max_members: number;
  member_count: number;
  current_round: number;
  status: unknown;
  frequency: number;
  created_at: unknown;
  group_bump: number;
  vault_bump: number;
  order_mode: number;
  payout_order: unknown[];
  total_prefunded: unknown;
};

type DecodedMember = {
  wallet: unknown;
  position: number;
  total_contributed: unknown;
  total_received: unknown;
  last_contributed_round: number;
};

type DecodedRound = {
  round_number: number;
  beneficiary: unknown;
  contributions_count: number;
  distributed: boolean;
};

type DecodedPreContribution = {
  member: unknown;
  amount: unknown;
  consumed: boolean;
  refunded: boolean;
};

/** Anchor decodes enum variants as `{ active: {} }`; return the canonical variant name. */
export function statusName(status: unknown): string {
  if (typeof status === "string") return status;
  if (status && typeof status === "object") {
    const [variant] = Object.keys(status as Record<string, unknown>);
    if (variant) return variant;
  }
  return "Unknown";
}

export function frequencyName(code: number): string | null {
  const entry = Object.entries(FREQUENCY).find(([, value]) => value === code);
  return entry ? entry[0] : null;
}

export function pendingWalletsForRound(
  requiredWallets: string[],
  members: Array<{ wallet: string; lastContributedRound: number }>,
  currentRound: number,
): string[] {
  if (currentRound === 0) return [];
  const paid = new Set(
    members.filter((member) => member.lastContributedRound === currentRound).map((m) => m.wallet),
  );
  return requiredWallets.filter((wallet) => !paid.has(wallet));
}

function keyString(value: unknown): string {
  if (value instanceof PublicKey) return value.toBase58();
  if (value instanceof Uint8Array) return new PublicKey(value).toBase58();
  if (typeof value === "string") return new PublicKey(value).toBase58();
  throw new HttpError(502, "ON_CHAIN_STATE_INVALID", "Invalid public key in decoded account");
}

function amountString(value: unknown): string {
  if (value === null || value === undefined) return "0";
  return String(value);
}

function decode<T>(name: string, address: PublicKey, info: AccountInfo<Buffer>): T {
  if (!info.owner.equals(programId)) {
    throw new HttpError(502, "ON_CHAIN_STATE_INVALID", `Unexpected owner for ${name}`, {
      address: address.toBase58(),
    });
  }
  try {
    return coder.decode(name, info.data) as T;
  } catch {
    throw new HttpError(502, "ON_CHAIN_DECODE_FAILED", `Could not decode ${name}`, {
      address: address.toBase58(),
    });
  }
}

function requireAccount<T>(name: string, address: PublicKey, info: AccountInfo<Buffer> | null): T {
  if (!info) {
    throw new HttpError(502, "ON_CHAIN_STATE_INVALID", `Missing ${name} account`, {
      address: address.toBase58(),
    });
  }
  return decode<T>(name, address, info);
}

/**
 * Reads the authoritative group state from RPC using the generated IDL.
 * It never reads Supabase, never uses AI output as state and never signs anything.
 */
export async function readGroupState(groupId: number): Promise<Record<string, unknown>> {
  const [groupAddress] = findGroupPda(programId, BigInt(groupId));
  const groupInfo = await connection.getAccountInfo(groupAddress, COMMITMENT);
  if (!groupInfo) {
    throw new HttpError(404, "GROUP_NOT_FOUND", "No on-chain group exists for that id", {
      groupId,
      address: groupAddress.toBase58(),
    });
  }
  const group = decode<DecodedGroup>("Group", groupAddress, groupInfo);

  // Before start_group the order PDA is still zeroed; fall back to the immutable
  // payout order stored in each Member account only after reading members.
  const configuredWallets = group.payout_order
    .slice(0, group.max_members)
    .map(keyString)
    .filter((wallet) => wallet !== PublicKey.default.toBase58());
  const payoutOrder = configuredWallets.length
    ? configuredWallets
    : group.payout_order.map(keyString).filter((wallet) => wallet !== PublicKey.default.toBase58());
  const requiredWallets = payoutOrder.slice(0, group.member_count);
  const memberAddresses = requiredWallets.map(
    (wallet) => findMemberPda(programId, groupAddress, new PublicKey(wallet))[0],
  );
  const prefundAddresses = requiredWallets.map(
    (wallet) => findPreContributionPda(programId, groupAddress, new PublicKey(wallet))[0],
  );

  const [memberInfos, prefundInfos, roundInfo, slot, signatures] = await Promise.all([
    memberAddresses.length
      ? connection.getMultipleAccountsInfo(memberAddresses, COMMITMENT)
      : Promise.resolve([]),
    prefundAddresses.length
      ? connection.getMultipleAccountsInfo(prefundAddresses, COMMITMENT)
      : Promise.resolve([]),
    group.current_round > 0
      ? connection.getAccountInfo(
          findRoundPda(programId, groupAddress, group.current_round)[0],
          COMMITMENT,
        )
      : Promise.resolve(null),
    connection.getSlot(COMMITMENT),
    connection.getSignaturesForAddress(groupAddress, { limit: 1 }, COMMITMENT),
  ]);

  const members = memberInfos.flatMap((info, index) => {
    if (!info) return [];
    const member = decode<DecodedMember>("Member", memberAddresses[index], info);
    return [
      {
        address: memberAddresses[index].toBase58(),
        wallet: keyString(member.wallet),
        position: member.position,
        totalContributed: amountString(member.total_contributed),
        totalReceived: amountString(member.total_received),
        lastContributedRound: member.last_contributed_round,
      },
    ];
  });

  const prefunded = prefundInfos.flatMap((info, index) => {
    if (!info || info.owner.equals(PublicKey.default)) return [];
    const pre = decode<DecodedPreContribution>("PreContribution", prefundAddresses[index], info);
    return [
      {
        address: prefundAddresses[index].toBase58(),
        wallet: keyString(pre.member),
        amount: amountString(pre.amount),
        consumed: pre.consumed,
        refunded: pre.refunded,
      },
    ];
  });

  let round: Record<string, unknown> | null = null;
  if (group.current_round > 0) {
    const roundAddress = findRoundPda(programId, groupAddress, group.current_round)[0];
    const decoded = requireAccount<DecodedRound>("Round", roundAddress, roundInfo);
    round = {
      address: roundAddress.toBase58(),
      roundNumber: decoded.round_number,
      beneficiary: keyString(decoded.beneficiary),
      contributionsCount: decoded.contributions_count,
      distributed: decoded.distributed,
    };
  }

  const pendingWallets = pendingWalletsForRound(requiredWallets, members, group.current_round);
  const activePrefundWallets = prefunded
    .filter((pre) => !pre.consumed && !pre.refunded)
    .map((pre) => pre.wallet);

  return {
    source: "on-chain",
    read: {
      commitment: COMMITMENT,
      slot,
      // A state read has no transaction signature. This is the latest real
      // transaction that touched the group, not a fabricated read signature.
      signature: null,
      lastGroupTransactionSignature: signatures[0]?.signature ?? null,
    },
    programId: programId.toBase58(),
    group: {
      address: groupAddress.toBase58(),
      id: amountString(group.id),
      creator: keyString(group.creator),
      mint: keyString(group.mint),
      decimals: group.decimals,
      name: group.name,
      description: group.description,
      contributionAmount: amountString(group.contribution_amount),
      maxMembers: group.max_members,
      memberCount: group.member_count,
      currentRound: group.current_round,
      status: statusName(group.status),
      frequencyCode: group.frequency,
      frequency: frequencyName(group.frequency),
      totalPrefunded: amountString(group.total_prefunded),
      payoutOrder: requiredWallets,
      vaultAuthority: findVaultAuthorityPda(programId, groupAddress)[0].toBase58(),
    },
    round,
    members,
    contributions: {
      currentRound: group.current_round,
      requiredWallets,
      paidWallets: requiredWallets.filter((wallet) => !pendingWallets.includes(wallet)),
      pendingWallets,
      prefunded,
      pendingPrefundWallets:
        group.current_round === 0
          ? requiredWallets.filter((wallet) => !activePrefundWallets.includes(wallet))
          : [],
    },
  };
}
