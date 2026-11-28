import type {
  GroupAccount,
  IndexedEvent,
  MemberAccount,
  PreContributionAccount,
  PublicProfile,
  RoundAccount,
} from '@pasanaku/shared';
import type { PublicKey } from '@solana/web3.js';
import type BN from 'bn.js';

/** Aggregated view of a group. Every financial field comes from on-chain accounts. */
export interface GroupOverview {
  publicKey: PublicKey;
  id: string;
  group: GroupAccount;
  vaultAmount: BN;
  members: MemberAccount[];
  rounds: RoundAccount[];
  preContributions: PreContributionAccount[];
}

export type ActionKind =
  | 'join'
  | 'start'
  | 'preContribute'
  | 'deposit'
  | 'release'
  | 'cancel'
  | 'refund';

export interface AvailableAction {
  kind: ActionKind;
  groupId: string;
  round?: number;
}

export interface ActivityRecord {
  signature: string;
  slot: number;
  blockTime: number | null;
  eventName: string;
  groupId: string | null;
  payload: Record<string, unknown>;
  source: 'index' | 'local';
}

export interface GroupIndexEntry {
  groupId: string;
  name?: string | null;
  description?: string | null;
  tags?: string[];
}

export interface DashboardData {
  bundles: GroupOverview[];
  contributed: BN;
  received: BN;
  activeCount: number;
  nextContribution: { groupId: string; amount: BN; round: number } | null;
  nextTurn: { groupId: string; round: number } | null;
  pending: AvailableAction[];
  activity: ActivityRecord[];
}

export type { IndexedEvent, PublicProfile };
