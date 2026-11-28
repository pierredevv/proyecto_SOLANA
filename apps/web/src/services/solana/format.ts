import { FREQUENCY, GROUP_STATUS, type FrequencyName, type GroupStatusName } from '@pasanaku/shared';
import BN from 'bn.js';

import { config } from '../../config';

export function toBN(value: unknown): BN {
  if (BN.isBN(value)) return value;
  if (value instanceof Uint8Array) return new BN(value, 'le');
  if (typeof value === 'bigint' || typeof value === 'number' || typeof value === 'string') {
    return new BN(value.toString(), 10);
  }
  return new BN(0);
}

/** Convert a human-entered whole-token amount to base units (u64). */
export function toBaseUnits(amount: string | number, decimals = config.decimals): BN {
  const normalized = String(amount).trim();
  if (!/^\d+(\.\d+)?$/.test(normalized)) throw new Error('Invalid amount');
  const [whole, fraction = ''] = normalized.split('.');
  const padded = (fraction + '0'.repeat(decimals)).slice(0, decimals);
  return new BN(whole).mul(new BN(10).pow(new BN(decimals))).add(new BN(padded || '0'));
}

/** Format base units without precision loss (display only; never used for math). */
export function formatUnits(value: unknown, decimals = config.decimals): string {
  const amount = toBN(value);
  const base = new BN(10).pow(new BN(decimals));
  const whole = amount.div(base).toString();
  const fraction = decimals > 0 ? amount.mod(base).toString().padStart(decimals, '0').replace(/0+$/, '') : '';
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return fraction ? `${grouped}.${fraction}` : grouped;
}

export function formatCompact(value: unknown, decimals = config.decimals): string {
  const formatted = formatUnits(value, decimals);
  if (formatted.length <= 12) return formatted;
  const [whole] = formatted.split('.');
  return `${whole.slice(0, 4)}…${whole.slice(-3)}`;
}

export function statusName(status: unknown): GroupStatusName | null {
  if (typeof status === 'number') {
    const entry = Object.entries(GROUP_STATUS).find(([, code]) => code === status);
    return entry ? (entry[0] as GroupStatusName) : null;
  }
  if (status && typeof status === 'object') {
    const key = Object.keys(status)[0];
    if (key && key in GROUP_STATUS) return key as GroupStatusName;
  }
  if (typeof status === 'string' && status in GROUP_STATUS) return status as GroupStatusName;
  return null;
}

export function statusCode(status: unknown): number {
  const name = statusName(status);
  return name ? GROUP_STATUS[name] : -1;
}

export function frequencyName(value: unknown): FrequencyName | null {
  if (typeof value === 'number') {
    const entry = Object.entries(FREQUENCY).find(([, code]) => code === value);
    return entry ? (entry[0] as FrequencyName) : null;
  }
  if (typeof value === 'string' && value in FREQUENCY) return value as FrequencyName;
  return null;
}

export function frequencyCode(value: FrequencyName): number {
  return FREQUENCY[value];
}

export function explorerTxUrl(signature: string): string {
  return `https://explorer.solana.com/tx/${signature}${config.explorerCluster}`;
}

export function explorerAddressUrl(address: string): string {
  return `https://explorer.solana.com/address/${address}${config.explorerCluster}`;
}

export function isDefaultPubkey(value: string): boolean {
  return /^1+$/.test(value);
}

export function formatTimestamp(seconds: number | null | undefined, locale: string): string {
  if (!seconds) return '—';
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(seconds * 1000));
}

export function groupIdFromBN(value: unknown): string {
  return toBN(value).toString();
}
