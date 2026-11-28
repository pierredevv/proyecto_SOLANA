export const MIN_MEMBERS = 2;
export const MAX_MEMBERS = 10;
export const DEFAULT_DECIMALS = 6;
export const DEFAULT_TOKEN_LABEL = 'USDC Test (PASANAKU)';

export const SEEDS = {
  group: new TextEncoder().encode('group'),
  member: new TextEncoder().encode('member'),
  vaultAuthority: new TextEncoder().encode('vault_authority'),
  round: new TextEncoder().encode('round'),
  preContribution: new TextEncoder().encode('pre_contribution'),
} as const;

export const GROUP_STATUS = {
  Created: 0,
  Filling: 1,
  Ready: 2,
  Active: 3,
  PayoutReady: 4,
  Completed: 5,
  Cancelled: 6,
} as const;

export type GroupStatusName = keyof typeof GROUP_STATUS;

export const FREQUENCY = {
  Monthly: 0,
  Weekly: 1,
  Biweekly: 2,
} as const;

export type FrequencyName = keyof typeof FREQUENCY;

export const EVENT_NAMES = [
  'GroupCreated',
  'MemberJoined',
  'GroupStarted',
  'ContributionDeposited',
  'PreContributionDeposited',
  'PayoutReleased',
  'GroupCompleted',
  'GroupCancelled',
  'ContributionRefunded',
] as const;

export type EventName = (typeof EVENT_NAMES)[number];
