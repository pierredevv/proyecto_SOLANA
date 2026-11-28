import { useWalletModal } from '@solana/wallet-adapter-react-ui';
import { useEffect, useRef, useState } from 'react';

import { config } from '../config';
import { useI18n } from '../contexts/I18nContext';
import { useWallet } from '../contexts/WalletContext';
import { useWalletError } from '../hooks/useWalletError';
import { explorerAddressUrl } from '../services/solana/format';
import { shortAddress } from '../utils/errors';
import { cn } from '../utils/cn';
import { Button } from './Button';

export function WalletButton({ compact = false }: { compact?: boolean }) {
  const { t } = useI18n();
  const { connected, connecting, publicKey, disconnect, wallets } = useWallet();
  const walletError = useWalletError();
  const { setVisible } = useWalletModal();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  if (!connected || !publicKey) {
    const message =
      wallets.length === 0
        ? t('wallet.notDetected')
        : walletError
          ? t(walletError)
          : null;
    return (
      <div className="flex flex-col items-end gap-1">
        <Button
          size={compact ? 'sm' : 'md'}
          onClick={() => setVisible(true)}
          loading={connecting}
          title={t('wallet.openModal')}
        >
          {connecting ? t('common.connecting') : t('common.connectWallet')}
        </Button>
        {message ? (
          <p role="status" className="max-w-56 text-right text-[11px] leading-tight text-red-700">
            {message}
          </p>
        ) : null}
      </div>
    );
  }

  const address = publicKey.toBase58();

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        className={cn(
          'inline-flex h-10 items-center gap-2 rounded-xl border border-deep/20 bg-deep/5 px-3 text-sm font-semibold text-forest hover:bg-deep/10',
          compact && 'h-9 px-2.5',
        )}
      >
        <span className="size-2 rounded-full bg-mint ring-2 ring-mint/30" aria-hidden="true" />
        <span className="tabular">{shortAddress(address, 4, 4)}</span>
        <svg viewBox="0 0 20 20" className="size-4" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="m5 8 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 z-40 mt-2 w-64 rounded-2xl border border-line bg-white p-2 shadow-[var(--shadow-lift)]"
        >
          <div className="border-b border-line px-3 py-2">
            <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
              {t('wallet.account')}
            </p>
            <p className="tabular mt-1 break-all text-xs text-forest">{address}</p>
            <p className="mt-1 text-xs text-ink-muted">{config.network}</p>
          </div>
          <button
            type="button"
            role="menuitem"
            className="w-full rounded-lg px-3 py-2 text-left text-sm text-forest hover:bg-cream"
            onClick={() => {
              void navigator.clipboard.writeText(address).then(() => setCopied(true));
            }}
          >
            {copied ? t('common.copied') : t('wallet.copyAddress')}
          </button>
          <a
            role="menuitem"
            href={explorerAddressUrl(address)}
            target="_blank"
            rel="noreferrer"
            className="block rounded-lg px-3 py-2 text-sm text-forest hover:bg-cream"
          >
            {t('common.viewOnExplorer')}
          </a>
          <button
            type="button"
            role="menuitem"
            aria-label={t('wallet.disconnectTitle')}
            className="w-full rounded-lg px-3 py-2 text-left text-sm text-red-700 hover:bg-red-50"
            onClick={() => {
              setOpen(false);
              disconnect();
            }}
          >
            {t('common.disconnect')}
          </button>
          <p className="mt-1 border-t border-line px-3 pt-2 text-[11px] leading-snug text-ink-muted">
            {t('wallet.networkHint', { network: config.network })}
          </p>
        </div>
      ) : null}
    </div>
  );
}
