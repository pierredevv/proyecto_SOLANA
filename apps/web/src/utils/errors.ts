import type { TranslationKey } from '../i18n';

const ERROR_PATTERNS: Array<[RegExp, TranslationKey]> = [
  [/invalid capacity/i, 'errors.invalidCapacity'],
  [/contribution amount must be greater/i, 'errors.invalidContributionAmount'],
  [/exceeds the maximum allowed length/i, 'errors.invalidMetadataLength'],
  [/frequency code/i, 'errors.invalidFrequency'],
  [/group identifier is invalid/i, 'errors.invalidGroupId'],
  [/not in a state/i, 'errors.invalidGroupState'],
  [/already full/i, 'errors.groupFull'],
  [/explicitly accept/i, 'errors.missingAcceptance'],
  [/round number does not match/i, 'errors.invalidRound'],
  [/already made in this round/i, 'errors.duplicateContribution'],
  [/token mint does not match/i, 'errors.invalidMint'],
  [/transferred amount does not equal/i, 'errors.invalidAmount'],
  [/not all members have contributed/i, 'errors.invalidGroupState'],
  [/already distributed/i, 'errors.invalidGroupState'],
  [/beneficiary does not match/i, 'errors.invalidBeneficiary'],
  [/vault does not have enough/i, 'errors.insufficientVaultBalance'],
  [/arithmetic overflow/i, 'errors.arithmeticOverflow'],
  [/account owner or PDA derivation/i, 'errors.invalidAccount'],
  [/only the creator/i, 'errors.unauthorizedCreator'],
  [/only the original contributor/i, 'errors.unauthorizedRefund'],
  [/no refundable contribution/i, 'errors.nothingToRefund'],
  [/started group cannot be cancelled/i, 'errors.cancellationNotAllowed'],
  [/payout order is not correctly/i, 'errors.invalidPayoutOrder'],
];

export function isWalletRejection(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const candidate = error as {
    name?: string;
    code?: number | string;
    message?: string;
  };
  if (candidate.name === 'WalletSignTransactionError') return true;
  if (candidate.code === 4001 || candidate.code === 'ACTION_REJECTED') return true;
  return /user rejected|user denied|rejected the request|transaction declined/i.test(
    candidate.message ?? '',
  );
}

export function isInsufficientFunds(error: unknown): boolean {
  const message = errorMessage(error);
  return /insufficient (funds|lamports|sol|balance)|insufficient funds for fee/i.test(message);
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  if (error && typeof error === 'object' && 'message' in error) {
    return String((error as { message: unknown }).message);
  }
  return '';
}

/** Map Anchor program / wallet errors to a dictionary key for localized display. */
export function classifyError(error: unknown): TranslationKey {
  if (isWalletRejection(error)) return 'tx.rejected';
  if (isInsufficientFunds(error)) return 'wallet.insufficientSol';
  const message = errorMessage(error);
  if (/insufficient (token|spl)|insufficient balance for (this )?token/i.test(message)) {
    return 'wallet.insufficientTokens';
  }
  for (const [pattern, key] of ERROR_PATTERNS) {
    if (pattern.test(message)) return key;
  }
  if (/custom program error/i.test(message)) return 'tx.failed';
  return 'tx.unknownError';
}

/**
 * Wallet Adapter connection/selection errors are shown as localized messages.
 * Only safe classification is exposed: the raw adapter error is never rendered,
 * since it may contain provider URLs or request details.
 */
export function classifyWalletError(error: unknown): TranslationKey {
  if (isWalletRejection(error)) return 'tx.rejected';
  const message = errorMessage(error);
  if (
    /no (compatible |supported )?wallet|wallet not (found|detected|installed)|wallet .*not installed|not installed/i.test(
      message,
    )
  ) {
    return 'wallet.notDetected';
  }
  if (/wrong network|network mismatch|unsupported network|incorrect network|chain id/i.test(message)) {
    return 'wallet.wrongNetwork';
  }
  if (/insufficient (token|spl)|insufficient balance for (this )?token/i.test(message)) {
    return 'wallet.insufficientTokens';
  }
  if (isInsufficientFunds(error)) return 'wallet.insufficientSol';
  return 'tx.unknownError';
}

export function shortAddress(address: string, head = 4, tail = 4): string {
  if (address.length <= head + tail + 1) return address;
  return `${address.slice(0, head)}…${address.slice(-tail)}`;
}
