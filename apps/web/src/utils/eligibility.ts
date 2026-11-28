import { GROUP_STATUS } from '@pasanaku/shared';
import type { PublicKey } from '@solana/web3.js';

import { statusCode } from '../services/solana/format';
import type { ActionKind, AvailableAction, GroupOverview } from '../types';

/** Derive every button strictly from on-chain account state. No optimistic assumptions. */
export function availableActions(
  bundle: GroupOverview,
  wallet: PublicKey | null,
): AvailableAction[] {
  if (!wallet) return [];
  const { group, members, rounds, preContributions, vaultAmount, id } = bundle;
  const state = statusCode(group.status);
  const walletKey = wallet.toBase58();
  const member = members.find((item) => item.wallet.toBase58() === walletKey);
  const pre = preContributions.find((item) => item.member.toBase58() === walletKey);
  const isCreator = group.creator.toBase58() === walletKey;
  const round = rounds.find((item) => item.roundNumber === group.currentRound);
  const actions: AvailableAction[] = [];
  const add = (kind: ActionKind) => actions.push({ kind, groupId: id, round: group.currentRound });

  if (
    (state === GROUP_STATUS.Created || state === GROUP_STATUS.Filling) &&
    !member &&
    group.memberCount < group.maxMembers
  ) {
    add('join');
  }

  if (isCreator && state === GROUP_STATUS.Ready && group.currentRound === 0) {
    add('start');
  }

  if (
    member &&
    (state === GROUP_STATUS.Filling || state === GROUP_STATUS.Ready) &&
    (!pre || pre.consumed || pre.refunded)
  ) {
    add('preContribute');
  }

  if (
    member &&
    state === GROUP_STATUS.Active &&
    round &&
    !round.distributed &&
    member.lastContributedRound < group.currentRound
  ) {
    add('deposit');
  }

  const expectedPool = group.contributionAmount.muln(group.maxMembers);
  if (
    state === GROUP_STATUS.PayoutReady &&
    round &&
    !round.distributed &&
    round.contributionsCount >= group.memberCount &&
    group.payoutOrder[group.currentRound - 1] &&
    vaultAmount.gte(expectedPool)
  ) {
    add('release');
  }

  if (
    isCreator &&
    (state === GROUP_STATUS.Created ||
      state === GROUP_STATUS.Filling ||
      state === GROUP_STATUS.Ready)
  ) {
    add('cancel');
  }

  if (state === GROUP_STATUS.Cancelled && pre && !pre.consumed && !pre.refunded) {
    add('refund');
  }

  return actions;
}

export function hasAction(actions: AvailableAction[], kind: ActionKind): boolean {
  return actions.some((action) => action.kind === kind);
}
