import { useCallback, useEffect, useRef, useState } from 'react';

import { config, isOnChainConfigured } from '../config';
import { fetchGroupIndex } from '../services/api';
import { fetchGroupBundles } from '../services/solana/accounts';
import { getWatchlist } from '../utils/storage';
import type { GroupOverview } from '../types';

/**
 * IDs may come from the auxiliary index or local bookmarks, but each group is
 * re-fetched from its on-chain account before it is returned.
 */
export function useGroups() {
  const [bundles, setBundles] = useState<GroupOverview[]>([]);
  const [loading, setLoading] = useState(true);
  const [indexAvailable, setIndexAvailable] = useState(false);
  const requestId = useRef(0);

  const refetch = useCallback(async () => {
    if (!isOnChainConfigured()) {
      setBundles([]);
      setLoading(false);
      return;
    }
    const current = ++requestId.current;
    setLoading(true);
    try {
      const [index, local] = await Promise.all([fetchGroupIndex(), Promise.resolve(getWatchlist())]);
      if (current !== requestId.current) return;
      setIndexAvailable(index.length > 0);
      const ids = [
        ...index.map((entry) => entry.groupId),
        ...local,
        ...(config.demoGroupId ? [String(config.demoGroupId)] : []),
      ].filter((id) => /^\d+$/.test(id));
      const onChain = await fetchGroupBundles([...new Set(ids)]);
      if (current !== requestId.current) return;
      setBundles(onChain);
    } finally {
      if (current === requestId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  return { bundles, loading, indexAvailable, refetch };
}
