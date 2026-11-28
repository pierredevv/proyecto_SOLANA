import { useEffect, useState } from 'react';

import { useWallet } from '../contexts/WalletContext';
import type { TranslationKey } from '../i18n';
import { classifyWalletError } from '../utils/errors';

/**
 * Wallet Adapter 0.15 does not expose adapter errors through `useWallet()`;
 * adapters emit them as events. Subscribe to the selected adapter and keep only
 * a localized classification, never the raw error text.
 */
export function useWalletError(): TranslationKey | null {
  const { wallet } = useWallet();
  const [message, setMessage] = useState<TranslationKey | null>(null);

  useEffect(() => {
    setMessage(null);
    const adapter = wallet?.adapter;
    if (!adapter) return;

    const onError = (error: unknown) => setMessage(classifyWalletError(error));
    adapter.on('error', onError);
    return () => {
      adapter.off('error', onError);
    };
  }, [wallet]);

  return message;
}
