import { useI18n } from '../contexts/I18nContext';
import { useWallet } from '../contexts/WalletContext';
import { useDashboard } from '../hooks/useDashboard';
import { config } from '../config';
import { formatTimestamp, formatUnits } from '../services/solana/format';
import { Badge } from '../components/Badge';
import { Card, CardHeader, Stat } from '../components/Card';
import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { Skeleton } from '../components/Skeleton';
import { Link } from '../utils/router';
import { ACTION_LABELS } from '../utils/actionLabels';

export function Dashboard() {
  const { t, locale } = useI18n();
  const { connected } = useWallet();
  const dashboard = useDashboard();

  if (!connected) {
    return (
      <EmptyState
        title={t('dashboard.needsWalletTitle')}
        description={t('dashboard.needsWallet')}
      />
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-forest sm:text-4xl">{t('dashboard.title')}</h1>
          <p className="mt-2 text-sm text-ink-muted">{t('dashboard.subtitle')}</p>
        </div>
        <Button onClick={() => void dashboard.refetch()} variant="outline" size="sm">
          {t('common.refresh')}
        </Button>
      </div>

      {dashboard.loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-28" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label={t('dashboard.activeGroups')} value={dashboard.activeCount} />
          <Stat
            label={t('dashboard.contributed')}
            value={`${formatUnits(dashboard.contributed)} ${config.tokenLabel}`}
            accent
          />
          <Stat
            label={t('dashboard.received')}
            value={`${formatUnits(dashboard.received)} ${config.tokenLabel}`}
          />
          <Stat
            label={t('dashboard.nextContribution')}
            value={
              dashboard.nextContribution
                ? `${formatUnits(dashboard.nextContribution.amount)} ${config.tokenLabel}`
                : t('dashboard.noContributionDue')
            }
            hint={
              dashboard.nextContribution
                ? t('dashboard.roundLabel', { round: dashboard.nextContribution.round })
                : undefined
            }
          />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title={t('dashboard.pendingActions')}
            description={t('common.onChainOnly')}
          />
          {dashboard.pending.length === 0 ? (
            <p className="rounded-xl bg-cream p-4 text-sm text-ink-muted">
              {t('dashboard.noPendingActions')}
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {dashboard.pending.slice(0, 10).map((action) => (
                <li key={`${action.kind}-${action.groupId}`} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-forest">{t(ACTION_LABELS[action.kind])}</p>
                    <p className="tabular text-xs text-ink-muted">#{action.groupId}</p>
                  </div>
                  <Link
                    to={`/groups/${action.groupId}`}
                    className="shrink-0 rounded-lg bg-forest px-3 py-2 text-xs font-bold text-mint hover:bg-deep"
                  >
                    {t('common.details')}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title={t('dashboard.nextTurn')} />
          {dashboard.nextTurn ? (
            <div className="rounded-2xl border border-mint/50 bg-mint/10 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-deep">
                {t('dashboard.roundLabel', { round: dashboard.nextTurn.round })}
              </p>
              <p className="tabular mt-1 text-sm font-bold text-forest">#{dashboard.nextTurn.groupId}</p>
              <Link
                to={`/groups/${dashboard.nextTurn.groupId}`}
                className="mt-4 inline-block text-sm font-bold text-deep underline underline-offset-4"
              >
                {t('common.details')} →
              </Link>
            </div>
          ) : (
            <p className="text-sm text-ink-muted">{t('dashboard.noTurnScheduled')}</p>
          )}
          <div className="mt-6 space-y-2">
            <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">
              {t('dashboard.quickActions')}
            </p>
            <div className="flex flex-wrap gap-2">
              <Link
                to="/groups/new"
                className="rounded-lg bg-cream px-3 py-2 text-xs font-semibold text-forest hover:bg-mint/20"
              >
                {t('nav.create')}
              </Link>
              <Link
                to="/groups"
                className="rounded-lg bg-cream px-3 py-2 text-xs font-semibold text-forest hover:bg-mint/20"
              >
                {t('nav.explore')}
              </Link>
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader
          title={t('dashboard.recentActivity')}
          description={t('common.complementaryData')}
          action={
            <Link to="/history" className="text-sm font-bold text-deep hover:underline">
              {t('dashboard.viewAll')} →
            </Link>
          }
        />
        {dashboard.activity.length === 0 ? (
          <p className="text-sm text-ink-muted">{t('dashboard.noActivity')}</p>
        ) : (
          <ul className="divide-y divide-line">
            {dashboard.activity.slice(0, 8).map((event) => (
              <li key={event.signature} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-semibold text-forest">{event.eventName}</p>
                  <p className="text-xs text-ink-muted">
                    {event.groupId ? `#${event.groupId} · ` : ''}
                    {formatTimestamp(event.blockTime, locale)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge tone={event.source === 'local' ? 'neutral' : 'mint'}>
                    {event.source === 'local' ? 'local' : 'index'}
                  </Badge>
                  <a
                    href={`https://explorer.solana.com/tx/${event.signature}${config.explorerCluster}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-bold text-deep hover:underline"
                  >
                    {t('common.viewOnExplorer')} ↗
                  </a>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
