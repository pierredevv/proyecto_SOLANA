import { FREQUENCY, MAX_MEMBERS, MIN_MEMBERS, DEFAULT_DECIMALS } from '@pasanaku/shared';
import BN from 'bn.js';
import { useState, type FormEvent } from 'react';

import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card, CardHeader } from '../components/Card';
import { Dialog } from '../components/Dialog';
import { Input, Select, Textarea } from '../components/Input';
import { config, getMint, isOnChainConfigured } from '../config';
import { useI18n } from '../contexts/I18nContext';
import { useTransaction } from '../hooks/useTransaction';
import type { TranslationKey } from '../i18n';
import { buildInitializeGroup } from '../services/solana/instructions';
import { toBaseUnits } from '../services/solana/format';
import { addToWatchlist } from '../utils/storage';
import { navigate } from '../utils/router';

function newGroupId(): BN {
  const random = new Uint32Array(1);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(random);
  }
  const suffix = BigInt(random[0] ?? 0) % 100_000n;
  return new BN((BigInt(Date.now()) * 100_000n + suffix).toString());
}

export function CreateGroup() {
  const { t } = useI18n();
  const tx = useTransaction();
  const configured = isOnChainConfigured() && Boolean(config.mint);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [maxMembers, setMaxMembers] = useState(3);
  const [amount, setAmount] = useState('10');
  const [frequency, setFrequency] = useState<number>(FREQUENCY.Monthly);
  const [error, setError] = useState<TranslationKey | null>(null);
  const [createdId, setCreatedId] = useState<string | null>(null);

  const validate = (): TranslationKey | null => {
    if (name.trim().length < 1 || name.trim().length > 64) return 'create.validationName';
    if (description.length > 160) return 'create.validationDescription';
    if (maxMembers < MIN_MEMBERS || maxMembers > MAX_MEMBERS) return 'create.validationMembers';
    if (!/^\d+$/.test(amount.trim()) || Number(amount) <= 0) return 'create.validationAmount';
    if (!configured) return 'create.validationConfig';
    return null;
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    const groupId = newGroupId();
    const groupIdString = groupId.toString();
    await tx.execute(
      'create',
      (context) =>
        buildInitializeGroup(context, {
          groupId,
          mint: getMint(),
          name: name.trim(),
          description: description.trim(),
          maxMembers,
          contributionAmount: toBaseUnits(amount, config.decimals || DEFAULT_DECIMALS),
          frequency,
        }),
      undefined,
      () => {
        addToWatchlist(groupIdString);
        setCreatedId(groupIdString);
      },
    );
  };

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold text-forest sm:text-4xl">{t('create.title')}</h1>
        <p className="mt-2 text-sm text-ink-muted">{t('create.subtitle')}</p>
      </div>

      <Card>
        <CardHeader title={t('create.title')} description={t('common.onChainOnly')} />
        <form className="space-y-6" onSubmit={(event) => void submit(event)} noValidate>
          <Input
            name="name"
            label={t('create.nameLabel')}
            placeholder={t('create.namePlaceholder')}
            value={name}
            maxLength={64}
            onChange={(event) => setName(event.target.value)}
            error={error === 'create.validationName' ? t(error) : undefined}
          />
          <Textarea
            name="description"
            label={`${t('create.descriptionLabel')} (${t('common.optional')})`}
            placeholder={t('create.descriptionPlaceholder')}
            value={description}
            maxLength={160}
            onChange={(event) => setDescription(event.target.value)}
            error={error === 'create.validationDescription' ? t(error) : undefined}
          />
          <div className="grid gap-6 sm:grid-cols-2">
            <Input
              name="maxMembers"
              type="number"
              min={MIN_MEMBERS}
              max={MAX_MEMBERS}
              label={t('create.membersLabel')}
              hint={t('create.membersHint', { min: MIN_MEMBERS, max: MAX_MEMBERS })}
              value={maxMembers}
              onChange={(event) => setMaxMembers(Number(event.target.value))}
              error={error === 'create.validationMembers' ? t(error) : undefined}
            />
            <Input
              name="amount"
              inputMode="numeric"
              label={t('create.amountLabel')}
              hint={t('create.amountHint')}
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              error={error === 'create.validationAmount' ? t(error) : undefined}
            />
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-forest">{t('create.tokenLabel')}</p>
              <div className="flex items-center gap-2 rounded-xl border border-line bg-cream px-3.5 py-2.5">
                <span className="size-2 rounded-full bg-mint" aria-hidden="true" />
                <span className="text-sm font-semibold text-forest">{config.tokenLabel}</span>
              </div>
              <p className="text-xs text-ink-muted">{t('create.tokenHint')}</p>
            </div>
            <Select
              name="frequency"
              label={t('create.frequencyLabel')}
              hint={t('create.frequencyHint')}
              value={frequency}
              onChange={(event) => setFrequency(Number(event.target.value))}
            >
              <option value={FREQUENCY.Monthly}>{t('create.frequencyMonthly')}</option>
              <option value={FREQUENCY.Weekly}>{t('create.frequencyWeekly')}</option>
              <option value={FREQUENCY.Biweekly}>{t('create.frequencyBiweekly')}</option>
            </Select>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
            <p className="text-sm font-bold text-amber-900">{t('create.orderWarningTitle')}</p>
            <p className="mt-1.5 text-sm leading-relaxed text-amber-900/80">
              {t('create.orderWarning')}
            </p>
          </div>

          {!configured ? (
            <p className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700" role="alert">
              {t('create.validationConfig')}
            </p>
          ) : null}
          {error && error !== 'create.validationConfig' ? (
            <p className="text-sm font-semibold text-red-700" role="alert">
              {t(error)}
            </p>
          ) : null}
          {tx.status === 'error' && tx.error ? (
            <p className="text-sm font-semibold text-red-700" role="alert">
              {tx.error}
            </p>
          ) : null}

          <Button type="submit" size="lg" loading={tx.isPending} disabled={!configured} fullWidth>
            {tx.isPending ? t('create.submitting') : t('create.submit')}
          </Button>
        </form>
      </Card>

      <Dialog
        open={createdId !== null}
        onClose={() => navigate(`/groups/${createdId ?? ''}`)}
        title={t('create.successTitle')}
        description={t('create.successText')}
        footer={
          <Button
            onClick={() => {
              const id = createdId;
              setCreatedId(null);
              if (id) navigate(`/groups/${id}`);
            }}
          >
            {t('create.goToGroup')}
          </Button>
        }
      >
        {createdId ? (
          <div className="flex items-center justify-between rounded-xl bg-cream p-4">
            <span className="text-sm text-ink-muted">{t('explore.openById')}</span>
            <Badge tone="mint">#{createdId}</Badge>
          </div>
        ) : null}
      </Dialog>
    </div>
  );
}
