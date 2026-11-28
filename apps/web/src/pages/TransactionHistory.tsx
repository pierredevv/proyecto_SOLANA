import { useEffect, useMemo, useState } from 'react';

import { Badge } from '../components/Badge';
import { Card, CardHeader } from '../components/Card';
import { EmptyState } from '../components/EmptyState';
import { config } from '../config';
import { useI18n } from '../contexts/I18nContext';
import { useWallet } from '../contexts/WalletContext';
import { fetchWalletEvents } from '../services/api';
import { explorerTxUrl, formatTimestamp } from '../services/solana/format';
import type { ActivityRecord } from '../types';
import { shortAddress } from '../utils/errors';
import { getLocalActivity } from '../utils/storage';

export function TransactionHistory() {
  const { t, locale } = useI18n();
  const { publicKey } = useWallet();
  const [events, setEvents] = useState<ActivityRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    if (!publicKey) {
      setEvents([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    void fetchWalletEvents(publicKey.toBase58()).then((indexed) => {
      if (cancelled) return;
      const local: ActivityRecord[] = getLocalActivity().map((entry) => ({
        signature: entry.signature,
        slot: 0,
        blockTime: Math.floor(entry.timestamp / 1000),
        eventName: entry.action,
        groupId: entry.groupId,
        payload: {},
        source: 'local',
      }));
      const seen = new Set<string>();
      setEvents(
        [...local, ...indexed]
          .filter((event) => {
            if (seen.has(event.signature)) return false;
            seen.add(event.signature);
            return true;
          })
          .sort((a, b) => (b.blockTime ?? 0) - (a.blockTime ?? 0)),
      );
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [publicKey]);

  const eventTypes = useMemo(
    () => [...new Set(events.map((event) => event.eventName))],
    [events],
  );
  const filtered = filter === 'all' ? events : events.filter((event) => event.eventName === filter);

  if (!publicKey) {
    return <EmptyState title={t('common.empty')} description={t('tx.noWallet')} />;
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold text-forest sm:text-4xl">{t('history.title')}</h1>
        <p className="mt-2 text-sm text-ink-muted">{t('history.subtitle')}</p>
      </div>

      <Card>
        <CardHeader
          title={t('common.total')}
          description={t('common.complementaryData')}
          action={
            <select
              aria-label={t('history.filterAll')}
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              className="rounded-lg border border-line bg-white px-3 py-2 text-sm focus:border-deep focus:outline-none focus:ring-2 focus:ring-mint/60"
            >
              <option value="all">{t('history.filterAll')}</option>
              {eventTypes.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          }
        />
        {loading ? (
          <p className="text-sm text-ink-muted">{t('common.loading')}</p>
        ) : filtered.length === 0 ? (
          <p className="text-sm text-ink-muted">{t('history.noEvents')}</p>
        ) : (
          <ul className="divide-y divide-line">
            {filtered.map((event) => (
              <li
                key={`${event.signature}-${event.eventName}`}
                className="grid gap-3 py-4 sm:grid-cols-[1fr_auto]"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-bold text-forest">{event.eventName}</p>
                    <Badge tone={event.source === 'local' ? 'neutral' : 'mint'}>
                      {event.source === 'local' ? 'local' : 'index'}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-ink-muted">
                    {event.groupId ? `#${event.groupId} · ` : ''}
                    {formatTimestamp(event.blockTime, locale)}
                  </p>
                  <p className="tabular mt-1 break-all text-xs text-ink-muted">
                    {event.signature || t('history.noSignature')}
                  </p>
                </div>
                <a
                  href={explorerTxUrl(event.signature)}
                  target="_blank"
                  rel="noreferrer"
                  className="self-center text-xs font-bold text-deep hover:underline"
                >
                  {t('common.viewOnExplorer')} {shortAddress(event.signature, 6, 6)} ↗
                </a>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-5 rounded-xl bg-cream p-3 text-xs text-ink-muted">
          {t('history.indexedNote')} · {config.network}
        </p>
      </Card>
    </div>
  );
}
