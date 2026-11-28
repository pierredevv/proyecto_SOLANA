import { z } from "zod";

export type Locale = "es" | "en";

export const FREQUENCY_NAMES = ["monthly", "weekly", "biweekly"] as const;

/** Shape produced by the AI and always re-validated before any transaction is built. */
export const ProposalSchema = z.object({
  name: z.string().min(1).max(64),
  description: z.string().max(280).default(""),
  memberCount: z.number().int().min(2).max(10),
  /** Human-readable units, e.g. 20 for 20 tokens. */
  amount: z.number().finite().positive(),
  decimals: z.number().int().min(0).max(18).default(6),
  frequency: z.enum(FREQUENCY_NAMES),
  /** 1-indexed payout turn requested by the user. */
  payoutPosition: z.number().int().min(1),
  tokenLabel: z.string().min(1).max(64).default("USDC Test (PASANAKU)"),
  mint: z.string().min(32).nullable().optional(),
  groupId: z.number().int().positive().nullable().optional(),
  rules: z.array(z.string().max(200)).max(10).default([]),
  ambiguities: z.array(z.string().max(200)).max(10).default([]),
});

export type ProposedGroup = z.input<typeof ProposalSchema>;
export type GroupProposal = z.infer<typeof ProposalSchema>;

export interface ValidatedProposal extends GroupProposal {
  /** Deterministically resolved before building instructions. */
  mint: string;
  groupId: number;
  contributionBaseUnits: bigint;
  payoutPosition: number;
}

export interface ValidationResult {
  ok: boolean;
  proposal?: ValidatedProposal;
  errors: string[];
  warnings: string[];
}

export interface ProposalExplanation {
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

export interface SourceMetadata {
  url: string;
  title: string | null;
  contentLength: number;
  /** Short verbatim fragment. Never presented as legal verification. */
  excerpt: string;
}
