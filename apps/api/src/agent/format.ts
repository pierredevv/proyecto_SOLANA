import { FREQUENCY } from "@pasanaku/shared";

import { localizeWarnings } from "./validation.js";
import type { Locale, ProposalExplanation, ValidatedProposal } from "./types.js";

export function formatUnits(baseUnits: bigint, decimals: number): string {
  if (decimals === 0) return baseUnits.toString();
  const negative = baseUnits < 0n;
  const digits = (negative ? -baseUnits : baseUnits).toString().padStart(decimals + 1, "0");
  const whole = digits.slice(0, -decimals);
  const fraction = digits.slice(-decimals).replace(/0+$/, "");
  return `${negative ? "-" : ""}${whole}${fraction ? `.${fraction}` : ""}`;
}

export function frequencyToCode(name: ValidatedProposal["frequency"]): number {
  switch (name) {
    case "monthly":
      return FREQUENCY.Monthly;
    case "weekly":
      return FREQUENCY.Weekly;
    case "biweekly":
      return FREQUENCY.Biweekly;
  }
}

/**
 * All financial numbers are computed from validated proposal values, never
 * from free-form AI output.
 */
export function explainProposal(
  proposal: ValidatedProposal,
  locale: Locale,
  warningCodes: string[] = [],
): ProposalExplanation {
  const pool = proposal.contributionBaseUnits * BigInt(proposal.memberCount);
  const contribution = formatUnits(proposal.contributionBaseUnits, proposal.decimals);
  const poolPerRound = formatUnits(pool, proposal.decimals);
  const warnings = localizeWarnings(warningCodes, locale);

  const frequency =
    locale === "es"
      ? { monthly: "mensual", weekly: "semanal", biweekly: "quincenal" }[proposal.frequency]
      : proposal.frequency;

  const summary =
    locale === "es"
      ? `Grupo "${proposal.name}" de ${proposal.memberCount} personas. Aporte de ${contribution} ${proposal.tokenLabel} ${frequency}. Cada ronda reparte ${poolPerRound} y hay ${proposal.memberCount} rondas. Tu posición de pago es la ${proposal.payoutPosition}.`
      : `Group "${proposal.name}" with ${proposal.memberCount} members. Contribution of ${contribution} ${proposal.tokenLabel} ${frequency}. Each round pays out ${poolPerRound} across ${proposal.memberCount} rounds. Your payout position is ${proposal.payoutPosition}.`;

  return {
    summary,
    contribution,
    poolPerRound,
    rounds: proposal.memberCount,
    totalPerMember: poolPerRound,
    payoutPosition: proposal.payoutPosition,
    frequency,
    tokenLabel: proposal.tokenLabel,
    warnings,
  };
}
