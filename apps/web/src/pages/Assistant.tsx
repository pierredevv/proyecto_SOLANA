import { FREQUENCY } from '@pasanaku/shared';
import BN from 'bn.js';
import { PublicKey, type TransactionInstruction } from '@solana/web3.js';
import { useState, type FormEvent } from 'react';

import { Badge } from '../components/Badge';
import { Button } from '../components/Button';
import { Card, CardHeader } from '../components/Card';
import { Dialog } from '../components/Dialog';
import { Input, Select, Textarea } from '../components/Input';
import { config } from '../config';
import { useI18n } from '../contexts/I18nContext';
import { useWallet } from '../contexts/WalletContext';
import { useTransaction } from '../hooks/useTransaction';
import {
  parseAgreementSource,
  parseGroupMessage,
  planGroupCreation,
  type AgentExplanation,
  type AgentFrequency,
  type AgentPlan,
  type AgentProposal,
  type AgentSource,
} from '../services/agent';
import { buildInitializeGroup } from '../services/solana/instructions';
import type { TxContext } from '../services/solana/program';

type Mode = 'message' | 'source';
type Busy = 'parse' | 'plan' | null;

function frequencyCode(value: AgentFrequency): number {
  if (value === 'weekly') return FREQUENCY.Weekly;
  if (value === 'biweekly') return FREQUENCY.Biweekly;
  return FREQUENCY.Monthly;
}

export function Assistant() {
  const { t, locale } = useI18n();
  const wallet = useWallet();
  const { execute, status, signature, error: txError, reset, isPending } = useTransaction();

  const [mode, setMode] = useState<Mode>('message');
  const [message, setMessage] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [proposal, setProposal] = useState<AgentProposal | null>(null);
  const [explanation, setExplanation] = useState<AgentExplanation | null>(null);
  const [source, setSource] = useState<AgentSource | null>(null);
  const [plan, setPlan] = useState<AgentPlan | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState<string | null>(null);

  function updateProposal<K extends keyof AgentProposal>(key: K, value: AgentProposal[K]) {
    setProposal((current) => (current ? { ...current, [key]: value } : current));
    setPlan(null);
  }

  async function handleParse(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setPlan(null);
    setBusy('parse');
    reset();
    try {
      if (mode === 'message') {
        const result = await parseGroupMessage(message, locale);
        setProposal(result.proposal);
        setExplanation(result.explanation);
        setSource(null);
      } else {
        const result = await parseAgreementSource(sourceUrl, locale);
        setProposal(result.proposal);
        setExplanation(result.explanation);
        setSource(result.source);
      }
    } catch {
      setError(t('assistant.errorParse'));
    } finally {
      setBusy(null);
    }
  }

  async function handlePrepare() {
    if (!proposal) {
      setError(t('assistant.noProposal'));
      return;
    }
    if (!wallet.publicKey) {
      setError(t('assistant.connectWallet'));
      return;
    }
    setError(null);
    setBusy('plan');
    try {
      const result = await planGroupCreation(
        proposal,
        wallet.publicKey.toBase58(),
        locale,
      );
      setPlan(result);
      setConfirmOpen(true);
    } catch {
      setError(t('assistant.errorPlan'));
    } finally {
      setBusy(null);
    }
  }

  async function handleConfirm() {
    if (!proposal || !proposal.mint || proposal.groupId === null) return;
    setConfirmOpen(false);

    const build = async (context: TxContext): Promise<TransactionInstruction[]> =>
      buildInitializeGroup(context, {
        groupId: new BN(proposal.groupId as number),
        mint: new PublicKey(proposal.mint as string),
        name: proposal.name,
        description: proposal.description,
        maxMembers: proposal.memberCount,
        contributionAmount: new BN(proposal.contributionBaseUnits),
        frequency: frequencyCode(proposal.frequency),
      });

    await execute('create', build, String(proposal.groupId));
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-3xl font-bold text-forest">{t('assistant.title')}</h1>
        <p className="mt-2 max-w-3xl text-sm text-ink-muted">{t('assistant.subtitle')}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          variant={mode === 'message' ? 'primary' : 'outline'}
          onClick={() => setMode('message')}
        >
          {t('assistant.tabMessage')}
        </Button>
        <Button
          variant={mode === 'source' ? 'primary' : 'outline'}
          onClick={() => setMode('source')}
        >
          {t('assistant.tabSource')}
        </Button>
      </div>

      <Card>
        <form onSubmit={handleParse} className="space-y-4">
          {mode === 'message' ? (
            <Textarea
              label={t('assistant.messageLabel')}
              name="assistant-message"
              placeholder={t('assistant.messagePlaceholder')}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              minLength={3}
              required
            />
          ) : (
            <>
              <Input
                label={t('assistant.sourceLabel')}
                name="assistant-source"
                type="url"
                placeholder={t('assistant.sourcePlaceholder')}
                value={sourceUrl}
                onChange={(event) => setSourceUrl(event.target.value)}
                required
              />
              <p className="text-xs text-ink-muted">{t('assistant.sourceNote')}</p>
            </>
          )}
          <Button type="submit" loading={busy === 'parse'} disabled={isPending}>
            {busy === 'parse' ? t('assistant.parsing') : t('assistant.parse')}
          </Button>
        </form>
        {error ? (
          <p className="mt-4 text-sm font-medium text-red-700" role="alert">
            {error}
          </p>
        ) : null}
      </Card>

      {source ? (
        <Card>
          <CardHeader title={source.title ?? source.url} description={source.url} />
          <p className="whitespace-pre-wrap text-xs text-ink-muted">{source.excerpt}</p>
        </Card>
      ) : null}

      {proposal ? (
        <Card>
          <CardHeader
            title={t('assistant.proposalTitle')}
            description={t('assistant.editableHint')}
            action={<Badge tone="amber">{t('assistant.testToken')}</Badge>}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label={t('assistant.name')}
              name="assistant-name"
              value={proposal.name}
              onChange={(event) => updateProposal('name', event.target.value)}
            />
            <Input
              label={t('assistant.memberCount')}
              name="assistant-members"
              type="number"
              min={2}
              max={10}
              value={proposal.memberCount}
              onChange={(event) => updateProposal('memberCount', Number(event.target.value))}
            />
            <Input
              label={t('assistant.amount')}
              name="assistant-amount"
              type="number"
              min={0}
              step="any"
              value={proposal.amount}
              onChange={(event) => updateProposal('amount', Number(event.target.value))}
            />
            <Select
              label={t('assistant.frequency')}
              name="assistant-frequency"
              value={proposal.frequency}
              onChange={(event) =>
                updateProposal('frequency', event.target.value as AgentFrequency)
              }
            >
              <option value="monthly">{t('assistant.frequencyMonthly')}</option>
              <option value="weekly">{t('assistant.frequencyWeekly')}</option>
              <option value="biweekly">{t('assistant.frequencyBiweekly')}</option>
            </Select>
            <Input
              label={t('assistant.payoutPosition')}
              name="assistant-position"
              type="number"
              min={1}
              max={proposal.memberCount}
              value={proposal.payoutPosition}
              onChange={(event) => updateProposal('payoutPosition', Number(event.target.value))}
            />
            <Input
              label={t('assistant.tokenLabel')}
              name="assistant-token-label"
              value={proposal.tokenLabel}
              onChange={(event) => updateProposal('tokenLabel', event.target.value)}
            />
            <Input
              label={t('assistant.mint')}
              name="assistant-mint"
              value={proposal.mint ?? ''}
              placeholder={config.mint}
              onChange={(event) => updateProposal('mint', event.target.value || null)}
            />
            <Textarea
              label={t('assistant.description')}
              name="assistant-description"
              value={proposal.description}
              onChange={(event) => updateProposal('description', event.target.value)}
            />
          </div>

          {explanation ? (
            <div className="mt-6 rounded-2xl border border-line bg-cream/60 p-4">
              <p className="text-sm font-semibold text-forest">
                {t('assistant.explanationTitle')}
              </p>
              <p className="mt-2 text-sm text-ink">{explanation.summary}</p>
              {explanation.warnings.length > 0 ? (
                <ul className="mt-3 space-y-1 text-xs text-amber-800">
                  {explanation.warnings.map((warning) => (
                    <li key={warning}>• {warning}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}

          <div className="mt-6 flex flex-wrap gap-3">
            <Button onClick={handlePrepare} loading={busy === 'plan'} disabled={isPending}>
              {busy === 'plan' ? t('assistant.preparing') : t('assistant.prepare')}
            </Button>
            {status !== 'idle' && status !== 'success' ? (
              <span className="self-center text-xs text-ink-muted">{status}</span>
            ) : null}
          </div>
          {txError ? (
            <p className="mt-3 text-sm font-medium text-red-700" role="alert">
              {txError}
            </p>
          ) : null}
          {signature ? (
            <p className="mt-3 break-all text-xs text-forest">
              {t('assistant.signature')}: {signature}
            </p>
          ) : null}
        </Card>
      ) : null}

      <Dialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title={t('assistant.confirmTitle')}
        description={t('assistant.confirmDescription')}
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button onClick={handleConfirm} loading={isPending}>
              {t('assistant.confirmButton')}
            </Button>
          </>
        }
      >
        <p className="text-xs text-ink-muted">{t('assistant.unsignedNotice')}</p>
        <p className="mt-4 text-sm font-semibold text-forest">{t('assistant.effectsTitle')}</p>
        <ul className="mt-2 space-y-2 text-sm text-ink">
          {(plan?.effects ?? []).map((effect) => (
            <li key={effect}>• {effect}</li>
          ))}
        </ul>
        {plan?.unsignedTransaction?.transactionBase64 ? (
          <p className="mt-4 break-all font-mono text-[10px] text-ink-muted">
            {plan.unsignedTransaction.transactionBase64.slice(0, 160)}…
          </p>
        ) : null}
      </Dialog>
    </main>
  );
}
