import { GROUP_STATUS } from '@pasanaku/shared';
import { useEffect, useMemo, useState } from 'react';

import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card, CardHeader, Stat } from '../components/Card';
import { Dialog } from '../components/Dialog';
import { EmptyState } from '../components/EmptyState';
import { RoundProgress } from '../components/RoundProgress';
import { Skeleton } from '../components/Skeleton';
import { StatusBadge } from '../components/StatusBadge';
import { config } from '../config';
import { useI18n } from '../contexts/I18nContext';
import { useWallet } from '../contexts/WalletContext';
import { useGroup } from '../hooks/useGroup';
import { useTransaction } from '../hooks/useTransaction';
import type { TranslationKey } from '../i18n';
import { fetchGroupEvents } from '../services/api';
import {
  explorerTxUrl,
  formatTimestamp,
  formatUnits,
  frequencyName,
  statusCode,
} from '../services/solana/format';
import {
  buildCancelGroup,
  buildDeposit,
  buildJoinGroup,
  buildPreContribute,
  buildRefundContribution,
  buildReleasePayout,
  buildStartGroup,
} from '../services/solana/instructions';
import type { ActionKind, ActivityRecord } from '../types';
import { ACTION_LABELS } from '../utils/actionLabels';
import { availableActions } from '../utils/eligibility';
import { shortAddress } from '../utils/errors';
import { getLocalActivity } from '../utils/storage';

const ACTION_DESCRIPTIONS: Record<ActionKind, TranslationKey> = {
  join: 'details.joinWarning',
  start: 'details.startWarning',
  preContribute: 'details.preContributeWarning',
  deposit: 'details.depositWarning',
  release: 'details.releaseWarning',
  cancel: 'details.cancelWarning',
  refund: 'details.refundWarning',
};

const DEMO_NAMES = ['Ana', 'Carlos', 'María'];

function frequencyLabel(value: number, t: (key: TranslationKey) => string): string {
  const name = frequencyName(value);
  if (!name) return '—';
  return t(name === 'Monthly' ? 'create.frequencyMonthly' : name === 'Weekly' ? 'create.frequencyWeekly' : 'create.frequencyBiweekly');
}

export function GroupDetails({ groupId }: { groupId: string }) {
  const { t, locale } = useI18n();
  const { publicKey } = useWallet();
  const { data: bundle, loading, error, refetch } = useGroup(groupId);
  const tx = useTransaction();
  const [events, setEvents] = useState<ActivityRecord[]>([]);
  const [selectedAction, setSelectedAction] = useState<ActionKind | null>(null);
  const [acceptedConditions, setAcceptedConditions] = useState(false);

  useEffect(() => {
    if (!groupId) return;
    let cancelled = false;
    void fetchGroupEvents(groupId).then((indexed) => {
      if (cancelled) return;
      const local: ActivityRecord[] = getLocalActivity()
        .filter((entry) => entry.groupId === groupId)
        .map((entry) => ({
          signature: entry.signature,
          slot: 0,
          blockTime: Math.floor(entry.timestamp / 1000),
          eventName: entry.action,
          groupId: entry.groupId,
          payload: {},
          source: 'local',
        }));
      const signatures = new Set<string>();
      setEvents(
        [...local, ...indexed]
          .filter((event) => {
            if (signatures.has(event.signature)) return false;
            signatures.add(event.signature);
            return true;
          })
          .sort((a, b) => (b.blockTime ?? 0) - (a.blockTime ?? 0)),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [groupId, tx.signature]);

  const actions = useMemo(
    () => (bundle ? availableActions(bundle, publicKey) : []),
    [bundle, publicKey],
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-28" />
          ))}
        </div>
        <Skeleton className="h-72" />
      </div>
    );
  }

  if (error || !bundle) {
    return (
      <EmptyState
        title={t('details.title')}
        description={error ? t('details.loadError') : t('details.notFound')}
        action={<Button onClick={() => void refetch()}>{t('common.retry')}</Button>}
      />
    );
  }

  const { group, vaultAmount, members, rounds, preContributions } = bundle;
  const state = statusCode(group.status);
  const round = rounds.find((item) => item.roundNumber === group.currentRound);
  const nextRoundNumber = Math.min(group.currentRound + 1, group.maxMembers);
  const beneficiary = group.payoutOrder[group.currentRound - 1];
  const nextBeneficiary = group.payoutOrder[nextRoundNumber - 1];
  const expectedPool = group.contributionAmount.muln(group.maxMembers);
  const isDemo =
    config.demoGroupId !== undefined && group.id.toString() === String(config.demoGroupId);
  const aliasFor = (wallet: string) => {
    const index = config.demoMemberWallets.indexOf(wallet);
    if (index >= 0 && index < DEMO_NAMES.length) return DEMO_NAMES[index];
    const position = group.payoutOrder.findIndex((item) => item.toBase58() === wallet);
    return isDemo && position >= 0 && position < DEMO_NAMES.length ? DEMO_NAMES[position] : null;
  };

  const pendingKey: TranslationKey =
    tx.status === 'building'
      ? 'tx.building'
      : tx.status === 'signing'
        ? 'tx.signing'
        : 'tx.confirming';

  const runAction = async () => {
    if (!selectedAction) return;
    const action = selectedAction;
    const roundNumber = group.currentRound;
    const build = async (context: Parameters<typeof buildJoinGroup>[0]) => {
      switch (action) {
        case 'join':
          return buildJoinGroup(context, group, acceptedConditions);
        case 'start':
          return buildStartGroup(context, group);
        case 'preContribute':
          return buildPreContribute(context, group);
        case 'deposit':
          return buildDeposit(context, group, roundNumber);
        case 'release':
          return buildReleasePayout(context, group, roundNumber);
        case 'cancel':
          return buildCancelGroup(context, group);
        case 'refund':
          return buildRefundContribution(context, group);
      }
    };

    await tx.execute(action, build, groupId, () => {
      setSelectedAction(null);
      void refetch();
    });
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            {t('details.title')} · #{group.id.toString()}
          </p>
          <h1 className="mt-1 text-3xl font-extrabold text-forest sm:text-4xl">
            {group.name || `#${group.id.toString()}`}
          </h1>
          {group.description ? (
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-muted">
              {group.description}
            </p>
          ) : null}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <StatusBadge status={group.status} />
            <Badge tone="neutral">{config.tokenLabel}</Badge>
            {isDemo ? <Badge tone="dark">{t('landing.demoTitle')}</Badge> : null}
            {state === GROUP_STATUS.Active || state === GROUP_STATUS.PayoutReady ? (
              <Badge tone="mint">
                {t('details.roundOf', { current: group.currentRound, total: group.maxMembers })}
              </Badge>
            ) : null}
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={() => void refetch()}>
          {t('common.refresh')}
        </Button>
      </div>

      {tx.status !== 'idle' ? (
        <div
          className={`rounded-2xl border p-4 text-sm ${
            tx.status === 'error'
              ? 'border-red-200 bg-red-50 text-red-800'
              : tx.status === 'success'
                ? 'border-mint bg-mint/10 text-deep'
                : 'border-line bg-white text-ink-muted'
          }`}
          role="status"
          aria-live="polite"
        >
          <p className="font-semibold">
            {tx.error ??
              (tx.status === 'success' ? t('tx.success') : t(pendingKey))}
          </p>
          {tx.signature ? (
            <a
              href={explorerTxUrl(tx.signature)}
              target="_blank"
              rel="noreferrer"
              className="tabular mt-1 inline-block break-all text-xs underline underline-offset-2"
            >
              {t('tx.signature')}: {tx.signature} ↗
            </a>
          ) : null}
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label={t('details.contribution')}
          value={`${formatUnits(group.contributionAmount, group.decimals)} ${config.tokenLabel}`}
        />
        <Stat
          label={t('details.expectedPool')}
          value={`${formatUnits(expectedPool, group.decimals)} ${config.tokenLabel}`}
          hint={`${group.maxMembers} × ${formatUnits(group.contributionAmount, group.decimals)}`}
          accent
        />
        <Stat
          label={t('details.vaultBalance')}
          value={`${formatUnits(vaultAmount, group.decimals)} ${config.tokenLabel}`}
        />
        <Stat
          label={t('details.currentRound')}
          value={group.currentRound || '—'}
          hint={frequencyLabel(group.frequency, t)}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title={t('details.roundProgress')}
            description={`${t('details.capacity')}: ${group.memberCount}/${group.maxMembers}`}
          />
          <RoundProgress
            current={group.currentRound}
            total={group.maxMembers}
            collected={round?.contributionsCount ?? 0}
            required={group.maxMembers}
            distributed={round?.distributed ?? false}
          />
        </Card>
        <Card className="space-y-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
              {t('details.beneficiaryNow')}
            </p>
            <p className="tabular mt-1 break-all text-sm font-bold text-forest">
              {beneficiary ? shortAddress(beneficiary.toBase58(), 6, 6) : t('details.noBeneficiary')}
            </p>
            {beneficiary ? <p className="text-xs text-deep">{aliasFor(beneficiary.toBase58())}</p> : null}
          </div>
          <div className="border-t border-line pt-3">
            <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">
              {t('details.beneficiaryNext')}
            </p>
            <p className="tabular mt-1 break-all text-sm font-bold text-forest">
              {state === GROUP_STATUS.Completed || !nextBeneficiary
                ? t('details.noNextBeneficiary')
                : shortAddress(nextBeneficiary.toBase58(), 6, 6)}
            </p>
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader
          title={t('details.members')}
          description={t('common.onChainOnly')}
          action={<Badge tone="mint">{group.memberCount}/{group.maxMembers}</Badge>}
        />
        {members.length === 0 ? (
          <p className="text-sm text-ink-muted">{t('details.notJoined')}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-xs uppercase tracking-wide text-ink-muted">
                  <th className="py-2 pr-4 font-medium">{t('details.position')}</th>
                  <th className="py-2 pr-4 font-medium">{t('details.member')}</th>
                  <th className="py-2 pr-4 font-medium">{t('details.contributedThisRound')}</th>
                  <th className="py-2 pr-4 text-right font-medium">{t('details.totalContributed')}</th>
                  <th className="py-2 text-right font-medium">{t('details.totalReceived')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {members.map((member) => {
                  const address = member.wallet.toBase58();
                  const alias = aliasFor(address);
                  const prefunded = preContributions.find(
                    (pre) =>
                      pre.member.toBase58() === address && !pre.amount.isZero() && !pre.refunded,
                  );
                  const contributedThisRound =
                    group.currentRound > 0 && member.lastContributedRound >= group.currentRound;
                  return (
                    <tr key={member.publicKey.toBase58()}>
                      <td className="tabular py-3 pr-4 font-bold text-deep">{member.position}</td>
                      <td className="py-3 pr-4">
                        <span className="tabular block text-xs text-forest">
                          {shortAddress(address, 6, 6)}
                        </span>
                        {alias ? <span className="text-xs text-deep">{alias}</span> : null}
                        {address === publicKey?.toBase58() ? (
                          <Badge tone="mint" className="ml-2">
                            {t('common.you')}
                          </Badge>
                        ) : null}
                        {prefunded ? (
                          <span className="ml-2 text-[11px] text-ink-muted">
                            {t('details.prefunded')}
                          </span>
                        ) : null}
                      </td>
                      <td className="py-3 pr-4">
                        {contributedThisRound ? (
                          <Badge tone="green">{t('common.yes')}</Badge>
                        ) : (
                          <Badge tone="neutral">{t('common.no')}</Badge>
                        )}
                      </td>
                      <td className="tabular py-3 pr-4 text-right font-semibold text-forest">
                        {formatUnits(member.totalContributed, group.decimals)}
                      </td>
                      <td className="tabular py-3 text-right font-semibold text-forest">
                        {formatUnits(member.totalReceived, group.decimals)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card>
        <CardHeader title={t('details.actions')} description={t('common.onChainOnly')} />
        {state === GROUP_STATUS.PayoutReady && group.currentRound > 0 && vaultAmount.lt(expectedPool) ? (
          <p className="mb-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
            {t('details.vaultShortfall')}
          </p>
        ) : null}
        {actions.length === 0 ? (
          <p className="text-sm text-ink-muted">{t('details.noActions')}</p>
        ) : (
          <div className="flex flex-wrap gap-3">
            {actions.map((action) => (
              <Button
                key={action.kind}
                variant={action.kind === 'cancel' ? 'danger' : action.kind === 'release' ? 'secondary' : 'primary'}
                onClick={() => {
                  setSelectedAction(action.kind);
                  setAcceptedConditions(false);
                }}
              >
                {t(ACTION_LABELS[action.kind])}
              </Button>
            ))}
          </div>
        )}
        {state === GROUP_STATUS.PayoutReady ? (
          <p className="mt-4 text-xs text-ink-muted">{t('details.releasePermissionless')}</p>
        ) : null}
      </Card>

      <Card>
        <CardHeader title={t('details.transactions')} description={t('details.transactionsNote')} />
        {events.length === 0 ? (
          <p className="text-sm text-ink-muted">{t('details.noTransactions')}</p>
        ) : (
          <ul className="divide-y divide-line">
            {events.map((event) => (
              <li key={event.signature} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-forest">{event.eventName}</p>
                  <p className="text-xs text-ink-muted">
                    {formatTimestamp(event.blockTime, locale)} · {event.source}
                  </p>
                </div>
                <a
                  href={explorerTxUrl(event.signature)}
                  target="_blank"
                  rel="noreferrer"
                  className="tabular break-all text-xs font-bold text-deep hover:underline"
                >
                  {shortAddress(event.signature, 8, 8)} ↗
                </a>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Dialog
        open={selectedAction !== null}
        onClose={() => setSelectedAction(null)}
        title={selectedAction ? t(ACTION_LABELS[selectedAction]) : ''}
        description={
          selectedAction
            ? t(ACTION_DESCRIPTIONS[selectedAction], {
                amount: formatUnits(group.contributionAmount, group.decimals),
                token: config.tokenLabel,
              })
            : undefined
        }
        footer={
          <>
            <Button variant="outline" onClick={() => setSelectedAction(null)} disabled={tx.isPending}>
              {t('common.cancel')}
            </Button>
            <Button
              onClick={() => void runAction()}
              loading={tx.isPending}
              disabled={selectedAction === 'join' && !acceptedConditions}
            >
              {t('common.confirm')}
            </Button>
          </>
        }
      >
        {selectedAction === 'join' ? (
          <label className="flex items-start gap-3 rounded-xl bg-cream p-3 text-sm text-forest">
            <input
              type="checkbox"
              checked={acceptedConditions}
              onChange={(event) => setAcceptedConditions(event.target.checked)}
              className="mt-0.5 size-4 accent-[#164B3A]"
            />
            <span>{t('details.joinConditions')}</span>
          </label>
        ) : null}
        {tx.error && selectedAction ? (
          <p className="mt-3 text-sm font-semibold text-red-700" role="alert">
            {tx.error}
          </p>
        ) : null}
      </Dialog>
    </div>
  );
}
