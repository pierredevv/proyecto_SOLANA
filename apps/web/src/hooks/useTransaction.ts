import { useConnection, useWallet } from '../contexts/WalletContext';
import { useCallback, useMemo, useState } from 'react';
import { PublicKey, Transaction, type TransactionInstruction } from '@solana/web3.js';

import { isOnChainConfigured } from '../config';
import { useI18n } from '../contexts/I18nContext';
import {
  getProgram,
  toAnchorWallet,
  type AnchorWalletLike,
  type TxContext,
} from '../services/solana/program';
import type { ActionKind } from '../types';
import { classifyError } from '../utils/errors';
import { addLocalActivity } from '../utils/storage';

export type TxStatus = 'idle' | 'building' | 'signing' | 'confirming' | 'success' | 'error';

type TxState = {
  status: TxStatus;
  signature: string | null;
  error: string | null;
};

const INITIAL: TxState = { status: 'idle', signature: null, error: null };

export type BuildInstructions = (context: TxContext) => Promise<TransactionInstruction[]>;

/**
 * Signs with the connected wallet, sends the raw transaction and waits for a REAL
 * confirmation. A signature alone is never treated as success.
 */
export function useTransaction() {
  const wallet = useWallet();
  const { connection } = useConnection();
  const { t } = useI18n();
  const [state, setState] = useState<TxState>(INITIAL);

  const execute = useCallback(
    async (
      action: ActionKind | 'create',
      build: BuildInstructions,
      groupId?: string,
      onSuccess?: (signature: string) => void,
    ): Promise<string | null> => {
      if (!wallet.publicKey) {
        setState({ status: 'error', signature: null, error: t('tx.noWallet') });
        return null;
      }
      if (!isOnChainConfigured()) {
        setState({ status: 'error', signature: null, error: t('tx.noConfig') });
        return null;
      }

      let signature: string | null = null;
      try {
        setState({ status: 'building', signature: null, error: null });
        const anchorWallet = toAnchorWallet({
          publicKey: wallet.publicKey,
          signTransaction: wallet.signTransaction as unknown as AnchorWalletLike['signTransaction'] | undefined,
          signAllTransactions: wallet.signAllTransactions as unknown as
            | AnchorWalletLike['signAllTransactions']
            | undefined,
        });
        const context: TxContext = {
          program: getProgram(anchorWallet),
          connection,
          authority: new PublicKey(wallet.publicKey.toBuffer()),
        };

        const instructions = await build(context);
        const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash('confirmed');
        const transaction = new Transaction({
          feePayer: context.authority,
          recentBlockhash: blockhash,
        });
        transaction.add(...instructions);

        setState({ status: 'signing', signature: null, error: null });
        const signed = await anchorWallet.signTransaction(transaction);
        const raw = (signed as Transaction).serialize();

        setState({ status: 'confirming', signature: null, error: null });
        signature = await connection.sendRawTransaction(raw, {
          skipPreflight: false,
          maxRetries: 3,
        });
        const confirmation = await connection.confirmTransaction(
          { signature, blockhash, lastValidBlockHeight },
          'confirmed',
        );
        if (confirmation.value.err) {
          throw new Error(`Transaction failed on chain: ${JSON.stringify(confirmation.value.err)}`);
        }

        setState({ status: 'success', signature, error: null });
        if (groupId) {
          addLocalActivity({
            signature,
            groupId,
            action,
            timestamp: Date.now(),
          });
        }
        onSuccess?.(signature);
        return signature;
      } catch (error) {
        setState({ status: 'error', signature, error: t(classifyError(error)) });
        return null;
      }
    },
    [wallet, connection, t],
  );

  const reset = useCallback(() => setState(INITIAL), []);
  const isPending = useMemo(
    () => ['building', 'signing', 'confirming'].includes(state.status),
    [state.status],
  );

  return { ...state, execute, reset, isPending };
}
