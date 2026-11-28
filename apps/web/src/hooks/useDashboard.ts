import { useWallet } from '../contexts/WalletContext';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import BN from 'bn.js';

import { config, isOnChainConfigured } from '../config';
import { fetchGroupIndex, fetchWalletEvents } from '../services/api';
import { fetchGroupBundles } from '../services/solana/accounts';
import { GROUP_STATUS } from '@pasanaku/shared';
import { statusCode } from '../services/solana/format';
import type { ActivityRecord, DashboardData, GroupOverview } from '../types';
import { getLocalActivity, getWatchlist } from '../utils/storage';
import { availableActions } from '../utils/eligibility';

const EMPTY: DashboardData = {
  bundles: [],
  contributed: new BN(0),
  received: new BN(0),
  activeCount: 0,
  nextContribution: null,
  nextTurn: null,
  pending: [],
  activity: [],
};

export function useDashboard() {
  const { publicKey } = useWallet();
  const [data, setData] = useState<DashboardData>(EMPTY);
  const [loading, setLoading] = useState(false);
  const requestId = useRef(0);

  const derive = useCallback(
    (bundles: GroupOverview[], activity: ActivityRecord[]): DashboardData => {
      if (!publicKey) return { ...EMPTY, activity };
      const walletKey = publicKey.toBase58();
      const mine = bundles.filter(
        (bundle) =>
          bundle.group.creator.toBase58() === walletKey ||
          bundle.members.some((member) => member.wallet.toBase58() === walletKey),
      );

      let contributed = new BN(0);
      let received = new BN(0);
      let activeCount = 0;
      let nextContribution: DashboardData['nextContribution'] = null;
      let nextTurn: DashboardData['nextTurn'] = null;
      let soonestTurn = Number.MAX_SAFE_INTEGER;

      const pending = bundles.flatMap((bundle) => availableActions(bundle, publicKey));

      for (const bundle of mine) {
        const { group } = bundle;
        const state = statusCode(group.status);
        if (
          state === GROUP_STATUS.Filling ||
          state === GROUP_STATUS.Ready ||
          state === GROUP_STATUS.Active ||
          state === GROUP_STATUS.PayoutReady
        ) {
          activeCount += 1;
        }

        const member = bundle.members.find((item) => item.wallet.toBase58() === walletKey);
        if (member) {
          contributed = contributed.add(member.totalContributed);
          received = received.add(member.totalReceived);

          if (
            state === GROUP_STATUS.Active &&
            member.lastContributedRound < group.currentRound &&
            !nextContribution
          ) {
            nextContribution = {
              groupId: bundle.id,
              amount: group.contributionAmount,
              round: group.currentRound,
            };
          }

          const turn = group.payoutOrder.findIndex(
            (wallet) => wallet.toBase58() === walletKey,
          );
          const turnNumber = turn + 1;
          if (
            turnNumber > 0 &&
            turnNumber >= Math.max(1, group.currentRound) &&
            turnNumber <= group.maxMembers &&
            turnNumber < soonestTurn &&
            state !== GROUP_STATUS.Cancelled &&
            state !== GROUP_STATUS.Completed
          ) {
            soonestTurn = turnNumber;
            nextTurn = { groupId: bundle.id, round: turnNumber };
          }
        }
      }

      return {
        bundles: mine,
        contributed,
        received,
        activeCount,
        nextContribution,
        nextTurn,
        pending,
        activity,
      };
    },
    [publicKey],
  );

  const refetch = useCallback(async () => {
    if (!publicKey || !isOnChainConfigured()) {
      setData(derive([], []));
      setLoading(false);
      return;
    }
    const current = ++requestId.current;
    setLoading(true);
    try {
      const [index, local] = await Promise.all([fetchGroupIndex(), Promise.resolve(getWatchlist())]);
      const ids = [
        ...index.map((entry) => entry.groupId),
        ...local,
        ...(config.demoGroupId ? [String(config.demoGroupId)] : []),
      ].filter((id) => /^\d+$/.test(id));
      const [bundles, indexedEvents] = await Promise.all([
        fetchGroupBundles([...new Set(ids)]),
        fetchWalletEvents(publicKey.toBase58()),
      ]);
      if (current !== requestId.current) return;

      const localActivity: ActivityRecord[] = getLocalActivity().map((entry) => ({
        signature: entry.signature,
        slot: 0,
        blockTime: Math.floor(entry.timestamp / 1000),
        eventName: entry.action,
        groupId: entry.groupId,
        payload: {},
        source: 'local',
      }));
      const signatures = new Set<string>();
      const activity = [...localActivity, ...indexedEvents]
        .filter((item) => {
          if (signatures.has(item.signature)) return false;
          signatures.add(item.signature);
          return true;
        })
        .sort((a, b) => (b.blockTime ?? 0) - (a.blockTime ?? 0));

      setData(derive(bundles, activity));
    } finally {
      if (current === requestId.current) setLoading(false);
    }
  }, [publicKey, derive]);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  return { ...data, loading, refetch };
}
