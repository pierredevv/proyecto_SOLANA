import { GROUP_STATUS } from '@pasanaku/shared';

import { config } from '../config';
import { useI18n } from '../contexts/I18nContext';
import { statusCode, formatUnits } from '../services/solana/format';
import type { GroupOverview } from '../types';
import { Link } from '../utils/router';
import { Badge } from './Badge';
import { Card } from './Card';
import { RoundProgress } from './RoundProgress';
import { StatusBadge } from './StatusBadge';

export function GroupCard({
  bundle,
  alias,
  indexName,
}: {
  bundle: GroupOverview;
  alias?: string;
  indexName?: string | null;
}) {
  const { t } = useI18n();
  const { group } = bundle;
  const state = statusCode(group.status);
  const round = bundle.rounds.find((item) => item.roundNumber === group.currentRound);
  const isDemo = config.demoGroupId !== undefined && group.id.toString() === String(config.demoGroupId);

  return (
    <Card interactive className="flex h-full flex-col">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <StatusBadge status={group.status} />
            {isDemo ? <Badge tone="dark">{t('landing.demoTitle')}</Badge> : null}
          </div>
          <h3 className="truncate text-lg font-bold text-forest">
            {group.name || indexName || `#${group.id.toString()}`}
          </h3>
          {alias ? <p className="mt-0.5 text-xs font-medium text-deep">{alias}</p> : null}
        </div>
        <span className="tabular shrink-0 rounded-lg bg-cream px-2.5 py-1 text-xs font-semibold text-ink-muted">
          #{group.id.toString()}
        </span>
      </div>

      {group.description ? (
        <p className="line-clamp-2 text-sm text-ink-muted">{group.description}</p>
      ) : null}

      <dl className="mt-5 grid grid-cols-3 gap-3 border-y border-line py-4">
        <div>
          <dt className="text-[11px] uppercase tracking-wide text-ink-muted">{t('details.contribution')}</dt>
          <dd className="tabular mt-1 text-sm font-bold text-forest">
            {formatUnits(group.contributionAmount, group.decimals)}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] uppercase tracking-wide text-ink-muted">{t('details.participants')}</dt>
          <dd className="tabular mt-1 text-sm font-bold text-forest">
            {group.memberCount}/{group.maxMembers}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] uppercase tracking-wide text-ink-muted">{t('details.expectedPool')}</dt>
          <dd className="tabular mt-1 text-sm font-bold text-forest">
            {formatUnits(group.contributionAmount.muln(group.maxMembers), group.decimals)}
          </dd>
        </div>
      </dl>

      <div className="mt-4 flex-1">
        <RoundProgress
          current={group.currentRound}
          total={group.maxMembers}
          collected={round?.contributionsCount ?? 0}
          required={group.maxMembers}
          distributed={round?.distributed ?? false}
          compact
        />
      </div>

      <div className="mt-5 flex items-center justify-between gap-3">
        <span className="text-xs text-ink-muted">
          {state === GROUP_STATUS.Created || state === GROUP_STATUS.Filling
            ? t('common.testTokenBadge')
            : `${config.tokenLabel}`}
        </span>
        <Link
          to={`/groups/${group.id.toString()}`}
          className="rounded-lg bg-forest px-3.5 py-2 text-xs font-bold text-mint hover:bg-deep"
        >
          {t('details.title')} →
        </Link>
      </div>
    </Card>
  );
}
