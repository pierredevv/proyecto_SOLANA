import { useState } from 'react';

import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { GroupCard } from '../components/GroupCard';
import { GroupCardSkeleton } from '../components/Skeleton';
import { useI18n } from '../contexts/I18nContext';
import { useWallet } from '../contexts/WalletContext';
import { useDashboard } from '../hooks/useDashboard';
import { useGroups } from '../hooks/useGroups';
import { getWatchlist } from '../utils/storage';
import { cn } from '../utils/cn';

type Tab = 'created' | 'joined' | 'watched';

export function MyGroups() {
  const { t } = useI18n();
  const { publicKey } = useWallet();
  const dashboard = useDashboard();
  const all = useGroups();
  const [tab, setTab] = useState<Tab>('joined');

  const walletKey = publicKey?.toBase58();
  const created = dashboard.bundles.filter(
    (bundle) => bundle.group.creator.toBase58() === walletKey,
  );
  const watchedIds = new Set(getWatchlist());
  const watched = all.bundles.filter((bundle) => watchedIds.has(bundle.id));

  const bundles = tab === 'created' ? created : tab === 'watched' ? watched : dashboard.bundles;
  const loading = tab === 'watched' ? all.loading : dashboard.loading;
  const emptyText =
    tab === 'created'
      ? t('myGroups.noCreated')
      : tab === 'watched'
        ? t('myGroups.noWatched')
        : t('myGroups.noJoined');

  const TABS: Array<{ key: Tab; label: string }> = [
    { key: 'joined', label: t('myGroups.joinedTab') },
    { key: 'created', label: t('myGroups.createdTab') },
    { key: 'watched', label: t('myGroups.watchedTab') },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold text-forest sm:text-4xl">{t('myGroups.title')}</h1>
        <p className="mt-2 text-sm text-ink-muted">{t('myGroups.subtitle')}</p>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label={t('myGroups.title')}>
        {TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={tab === item.key}
            onClick={() => setTab(item.key)}
            className={cn(
              'rounded-xl px-4 py-2 text-sm font-semibold transition-colors',
              tab === item.key ? 'bg-forest text-mint' : 'border border-line bg-white text-ink-muted hover:text-forest',
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'watched' ? (
        <p className="rounded-xl border border-mint/40 bg-mint/10 p-3 text-xs text-deep">
          {t('myGroups.watchlistNote')}
        </p>
      ) : null}

      {loading ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <GroupCardSkeleton key={index} />
          ))}
        </div>
      ) : bundles.length === 0 ? (
        <EmptyState title={t('common.empty')} description={emptyText} />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {bundles.map((bundle) => (
            <GroupCard key={bundle.id} bundle={bundle} />
          ))}
        </div>
      )}

      <Button variant="ghost" onClick={() => void dashboard.refetch()}>
        {t('common.refresh')}
      </Button>
    </div>
  );
}
