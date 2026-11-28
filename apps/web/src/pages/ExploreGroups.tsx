import { useMemo, useState, type FormEvent } from 'react';

import { Button } from '../components/Button';
import { Card, CardContent } from '../components/Card';
import { EmptyState } from '../components/EmptyState';
import { GroupCard } from '../components/GroupCard';
import { GroupCardSkeleton } from '../components/Skeleton';
import { config } from '../config';
import { useI18n } from '../contexts/I18nContext';
import { useGroups } from '../hooks/useGroups';
import { statusName } from '../services/solana/format';
import { navigate } from '../utils/router';

export function ExploreGroups() {
  const { t } = useI18n();
  const { bundles, loading, refetch } = useGroups();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [groupIdInput, setGroupIdInput] = useState('');

  const statuses = useMemo(
    () => [...new Set(bundles.map((bundle) => statusName(bundle.group.status)).filter(Boolean))],
    [bundles],
  );

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return bundles.filter((bundle) => {
      const matchesQuery =
        !needle ||
        bundle.group.name.toLowerCase().includes(needle) ||
        bundle.id.includes(needle);
      const matchesStatus =
        statusFilter === 'all' || statusName(bundle.group.status) === statusFilter;
      return matchesQuery && matchesStatus;
    });
  }, [bundles, query, statusFilter]);

  const openById = (event: FormEvent) => {
    event.preventDefault();
    const id = groupIdInput.trim();
    if (/^\d+$/.test(id)) navigate(`/groups/${id}`);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-forest sm:text-4xl">{t('explore.title')}</h1>
          <p className="mt-2 text-sm text-ink-muted">{t('explore.subtitle')}</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void refetch()}>
          {t('common.refresh')}
        </Button>
      </div>

      <Card>
        <CardContent>
          <form className="grid gap-4 sm:grid-cols-[1fr_auto_auto] sm:items-end" onSubmit={openById}>
            <div>
              <label htmlFor="explore-search" className="mb-1.5 block text-sm font-semibold text-forest">
                {t('common.search')}
              </label>
              <input
                id="explore-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('explore.searchPlaceholder')}
                className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm placeholder:text-ink-muted/70 focus:border-deep focus:outline-none focus:ring-2 focus:ring-mint/60"
              />
            </div>
            <div>
              <label htmlFor="explore-status" className="mb-1.5 block text-sm font-semibold text-forest">
                {t('common.status')}
              </label>
              <select
                id="explore-status"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm focus:border-deep focus:outline-none focus:ring-2 focus:ring-mint/60"
              >
                <option value="all">{t('explore.filterAll')}</option>
                {statuses.map((status) => (
                  <option key={status} value={status ?? ''}>
                    {status ? t(`status.${status}`) : ''}
                  </option>
                ))}
              </select>
            </div>
            <Button type="submit" variant="secondary">
              {t('explore.open')}
              <span className="sr-only">{t('explore.openById')}</span>
            </Button>
          </form>
          <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-line pt-4">
            <label htmlFor="explore-id" className="text-xs font-semibold text-forest">
              {t('explore.openById')}
            </label>
            <input
              id="explore-id"
              value={groupIdInput}
              onChange={(event) => setGroupIdInput(event.target.value)}
              inputMode="numeric"
              placeholder={t('explore.openByIdPlaceholder')}
              className="min-w-0 flex-1 rounded-lg border border-line bg-cream px-3 py-2 text-sm placeholder:text-ink-muted/70 focus:border-deep focus:outline-none focus:ring-2 focus:ring-mint/60 sm:max-w-xs"
            />
            <span className="text-xs text-ink-muted">
              {t('explore.groupsFound', { count: filtered.length })}
            </span>
          </div>
        </CardContent>
      </Card>

      <p className="rounded-xl border border-mint/40 bg-mint/10 p-3 text-xs text-deep">
        {t('explore.sourceNote')} · {config.tokenLabel}
      </p>

      {loading ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <GroupCardSkeleton key={index} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title={t('explore.noGroupsTitle')}
          description={t('explore.noGroupsText')}
          action={
            <Button onClick={() => navigate('/groups/new')}>{t('nav.create')}</Button>
          }
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((bundle) => (
            <GroupCard key={bundle.id} bundle={bundle} />
          ))}
        </div>
      )}
    </div>
  );
}
