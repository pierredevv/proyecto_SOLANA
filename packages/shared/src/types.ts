import type BN from 'bn.js';
import type { PublicKey } from '@solana/web3.js';

import type { GroupStatusName, FrequencyName } from './constants';

export type U64 = BN;

export interface GroupAccount {
  publicKey: PublicKey;
  id: U64;
  creator: PublicKey;
  mint: PublicKey;
  decimals: number;
  name: string;
  description: string;
  contributionAmount: U64;
  maxMembers: number;
  memberCount: number;
  currentRound: number;
  status: Partial<Record<GroupStatusName, unknown>> | GroupStatusName | number;
  frequency: number;
  createdAt: U64;
  groupBump: number;
  vaultBump: number;
  orderMode: number;
  payoutOrder: PublicKey[];
  totalPrefunded: U64;
}

export interface MemberAccount {
  publicKey: PublicKey;
  group: PublicKey;
  wallet: PublicKey;
  position: number;
  totalContributed: U64;
  totalReceived: U64;
  lastContributedRound: number;
  bump: number;
}

export interface RoundAccount {
  publicKey: PublicKey;
  group: PublicKey;
  roundNumber: number;
  beneficiary: PublicKey;
  contributionsCount: number;
  distributed: boolean;
  bump: number;
}

export interface PreContributionAccount {
  publicKey: PublicKey;
  group: PublicKey;
  member: PublicKey;
  amount: U64;
  consumed: boolean;
  refunded: boolean;
  bump: number;
}

export interface IndexedEvent {
  signature: string;
  slot: number;
  blockTime: number | null;
  eventName: string;
  groupId: string | null;
  payload: Record<string, unknown>;
}

export interface PublicProfile {
  wallet: string;
  displayName?: string | null;
  locale?: 'es' | 'en';
  bio?: string | null;
}

export interface Invitation {
  code: string;
  groupId: string;
  createdBy: string;
  expiresAt: string | null;
  maxUses: number;
  uses: number;
}

export interface GroupMetadata {
  groupId: string;
  name?: string | null;
  description?: string | null;
  frequency?: FrequencyName | null;
  tags?: string[];
}
