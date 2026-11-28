import { config } from '../config';
import type { Locale } from '../i18n';

export type AgentFrequency = 'monthly' | 'weekly' | 'biweekly';

/** Editable DTO returned by the backend. Bigint amounts arrive as decimal strings. */
export interface AgentProposal {
  name: string;
  description: string;
  memberCount: number;
  amount: number;
  decimals: number;
  frequency: AgentFrequency;
  payoutPosition: number;
  tokenLabel: string;
  mint: string | null;
  groupId: number | null;
  rules: string[];
  ambiguities: string[];
  contributionBaseUnits: string;
}

export interface AgentExplanation {
  summary: string;
  contribution: string;
  poolPerRound: string;
  rounds: number;
  totalPerMember: string;
  payoutPosition: number;
  frequency: string;
  tokenLabel: string;
  warnings: string[];
}

export interface AgentSource {
  url: string;
  title: string | null;
  contentLength: number;
  excerpt: string;
}

export interface UnsignedTransactionPlan {
  programId: string;
  blockhash: string;
  transactionBase64: string;
  instructionDataHex: string;
  accounts: Array<{ name: string; pubkey: string; writable: boolean; signer: boolean }>;
  requiresExplicitConfirmation: boolean;
}

export interface AgentPlan {
  proposal: AgentProposal;
  explanation: AgentExplanation;
  effects: string[];
  unsignedTransaction: UnsignedTransactionPlan;
  requiresExplicitConfirmation: boolean;
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const response = await fetch(`${config.apiUrl}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const payload = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  if (!response.ok) {
    const error = payload?.error as { message?: string } | undefined;
    throw new Error(error?.message ?? `HTTP ${response.status}`);
  }
  return payload as T;
}

export function parseGroupMessage(message: string, locale: Locale) {
  return post<{ proposal: AgentProposal; explanation: AgentExplanation }>('/agent/parse', {
    message,
    locale,
  });
}

export function parseAgreementSource(url: string, locale: Locale) {
  return post<{
    source: AgentSource;
    proposal: AgentProposal;
    explanation: AgentExplanation;
  }>('/agent/from-source', { url, locale });
}

export function planGroupCreation(proposal: AgentProposal, wallet: string, locale: Locale) {
  return post<AgentPlan>('/agent/plan', { proposal, wallet, locale });
}
