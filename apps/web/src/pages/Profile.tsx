import { useEffect, useState, type FormEvent } from 'react';
import { PublicKey } from '@solana/web3.js';
import BN from 'bn.js';

import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card, CardHeader } from '../components/Card';
import { Input, Textarea } from '../components/Input';
import { config, isValidPublicKey } from '../config';
import { useI18n } from '../contexts/I18nContext';
import { useConnection, useWallet } from '../contexts/WalletContext';
import type { Locale } from '../i18n';
import { fetchProfile, saveProfile } from '../services/api';
import { formatUnits } from '../services/solana/format';
import { fetchTokenBalance } from '../services/solana/accounts';
import { explorerAddressUrl } from '../services/solana/format';
import { cn } from '../utils/cn';

export function Profile() {
  const { t, locale, setLocale } = useI18n();
  const { publicKey } = useWallet();
  const { connection } = useConnection();
  const [balance, setBalance] = useState<BN | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!publicKey) return;
    let cancelled = false;
    if (isValidPublicKey(config.mint)) {
      void fetchTokenBalance(connection, publicKey, new PublicKey(config.mint)).then((value) => {
        if (!cancelled) setBalance(value);
      });
    }
    void fetchProfile(publicKey.toBase58()).then((profile) => {
      if (!cancelled && profile) {
        setDisplayName(profile.displayName ?? '');
        setBio(profile.bio ?? '');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [publicKey, connection]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!publicKey) return;
    setSaving(true);
    setMessage(null);
    const saved = await saveProfile(publicKey.toBase58(), {
      displayName: displayName.trim() || null,
      bio: bio.trim() || null,
      locale,
    });
    setSaving(false);
    setMessage(t(saved ? 'profile.profileSaved' : 'profile.profileUnavailable'));
  };

  if (!publicKey) {
    return (
      <Card>
        <p className="text-sm text-ink-muted">{t('tx.noWallet')}</p>
      </Card>
    );
  }

  const address = publicKey.toBase58();

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold text-forest sm:text-4xl">{t('profile.title')}</h1>
        <p className="mt-2 text-sm text-ink-muted">{t('profile.subtitle')}</p>
      </div>

      <Card>
        <CardHeader title={t('wallet.account')} />
        <dl className="space-y-4">
          <div>
            <dt className="text-xs font-medium uppercase tracking-wide text-ink-muted">
              {t('profile.walletAddress')}
            </dt>
            <dd className="tabular mt-1 break-all text-sm font-semibold text-forest">{address}</dd>
            <a
              href={explorerAddressUrl(address)}
              target="_blank"
              rel="noreferrer"
              className="mt-1 inline-block text-xs font-bold text-deep hover:underline"
            >
              {t('common.viewOnExplorer')} ↗
            </a>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                {t('profile.network')}
              </dt>
              <dd className="mt-1">
                <Badge tone="mint">{config.network}</Badge>
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium uppercase tracking-wide text-ink-muted">
                {t('profile.tokenBalance')}
              </dt>
              <dd className="tabular mt-1 text-sm font-bold text-forest">
                {balance !== null
                  ? `${formatUnits(balance)} ${config.tokenLabel}`
                  : t('profile.noTokenAccount')}
              </dd>
            </div>
          </div>
        </dl>
      </Card>

      <Card>
        <CardHeader
          title={t('profile.title')}
          description={t('profile.dataNote')}
        />
        <form className="space-y-5" onSubmit={(event) => void submit(event)}>
          <Input
            name="displayName"
            label={t('profile.displayName')}
            placeholder={t('profile.displayNamePlaceholder')}
            value={displayName}
            maxLength={64}
            onChange={(event) => setDisplayName(event.target.value)}
          />
          <Textarea
            name="bio"
            label={t('profile.bio')}
            placeholder={t('profile.bioPlaceholder')}
            value={bio}
            maxLength={160}
            onChange={(event) => setBio(event.target.value)}
          />
          <div>
            <p className="mb-2 text-sm font-semibold text-forest">{t('profile.languagePreference')}</p>
            <div className="flex gap-2" role="group" aria-label={t('nav.language')}>
              {(['es', 'en'] as Locale[]).map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setLocale(item)}
                  aria-pressed={locale === item}
                  className={cn(
                    'rounded-lg px-4 py-2 text-sm font-bold',
                    locale === item ? 'bg-forest text-mint' : 'bg-cream text-ink-muted',
                  )}
                >
                  {item.toUpperCase()}
                </button>
              ))}
            </div>
            <p className="mt-1 text-xs text-ink-muted">{t('profile.languageHint')}</p>
          </div>
          {message ? (
            <p className="rounded-xl bg-mint/15 p-3 text-sm font-medium text-deep" role="status">
              {message}
            </p>
          ) : null}
          <Button type="submit" loading={saving}>
            {saving ? t('profile.saving') : t('profile.saveProfile')}
          </Button>
        </form>
      </Card>
    </div>
  );
}
