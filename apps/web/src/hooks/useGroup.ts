import { useCallback, useEffect, useRef, useState } from 'react';

import { isOnChainConfigured } from '../config';
import { fetchGroupBundle } from '../services/solana/accounts';
import type { GroupOverview } from '../types';

type GroupState = {
  data: GroupOverview | null;
  loading: boolean;
  error: boolean;
};

export function useGroup(groupId: string | undefined) {
  const [state, setState] = useState<GroupState>({
    data: null,
    loading: Boolean(groupId),
    error: false,
  });
  const requestId = useRef(0);

  const refetch = useCallback(async () => {
    if (!groupId || !isOnChainConfigured()) {
      setState({ data: null, loading: false, error: !groupId });
      return;
    }
    const current = ++requestId.current;
    setState((previous) => ({ ...previous, loading: true, error: false }));
    try {
      const bundle = await fetchGroupBundle(groupId);
      if (current !== requestId.current) return;
      setState({ data: bundle, loading: false, error: false });
    } catch {
      if (current !== requestId.current) return;
      setState({ data: null, loading: false, error: true });
    }
  }, [groupId]);

  useEffect(() => {
    void refetch();
  }, [refetch]);

  return { ...state, refetch };
}
