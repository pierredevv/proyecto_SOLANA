import type { Invitation, PublicProfile } from '@pasanaku/shared';

import { config } from '../config';
import type { ActivityRecord, GroupIndexEntry } from '../types';

async function request<T>(path: string, init?: RequestInit): Promise<T | null> {
  try {
    const response = await fetch(`${config.apiUrl}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    // The auxiliary index is optional: on-chain state never depends on it.
    return null;
  }
}

function asArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    for (const key of ['groups', 'events', 'items', 'data', 'results', 'invitations']) {
      const candidate = record[key];
      if (Array.isArray(candidate)) return candidate as T[];
      if (candidate && typeof candidate === 'object') {
        const nested = asArray<T>(candidate);
        if (nested.length > 0) return nested;
      }
    }
  }
  return [];
}

function normalizeEvent(value: unknown): ActivityRecord | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  const signature = row.signature ?? row.txSignature;
  if (typeof signature !== 'string') return null;
  const rawGroupId = row.groupId ?? row.group_id ?? row.groupOnchainId ?? row.group_onchain_id;
  return {
    signature,
    slot: Number(row.slot ?? 0),
    blockTime:
      row.blockTime === null || row.blockTime === undefined
        ? typeof row.block_time === 'number'
          ? row.block_time
          : null
        : Number(row.blockTime),
    eventName: String(row.eventName ?? row.event_type ?? row.eventType ?? 'Unknown'),
    groupId: rawGroupId === null || rawGroupId === undefined ? null : String(rawGroupId),
    payload:
      row.payload && typeof row.payload === 'object'
        ? (row.payload as Record<string, unknown>)
        : {},
    source: 'index',
  };
}

export async function fetchGroupIndex(): Promise<GroupIndexEntry[]> {
  const response = await request<unknown>('/groups?limit=100');
  return asArray<Record<string, unknown>>(response).flatMap((row) => {
    const rawId = row.groupId ?? row.group_id ?? row.id;
    if (rawId === undefined || rawId === null) return [];
    return [
      {
        groupId: String(rawId),
        name: row.name ? String(row.name) : null,
        description: row.description ? String(row.description) : null,
        tags: Array.isArray(row.tags) ? row.tags.map(String) : undefined,
      },
    ];
  });
}

function toActivity(value: unknown): ActivityRecord[] {
  return asArray<unknown>(value)
    .map(normalizeEvent)
    .filter((event): event is ActivityRecord => event !== null);
}

export async function fetchGroupEvents(groupId: string): Promise<ActivityRecord[]> {
  return toActivity(
    await request<unknown>(`/groups/${encodeURIComponent(groupId)}/history`),
  );
}

export async function fetchWalletEvents(wallet: string): Promise<ActivityRecord[]> {
  return toActivity(
    await request<unknown>(`/events?wallet=${encodeURIComponent(wallet)}&limit=100`),
  );
}

function asOptionalString(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

export async function fetchProfile(wallet: string): Promise<PublicProfile | null> {
  const response = await request<{ data?: Record<string, unknown> }>(
    `/users/${encodeURIComponent(wallet)}`,
  );
  const row = (response?.data ?? response) as Record<string, unknown> | null;
  if (!row || typeof row !== 'object') return null;
  return {
    wallet: String(row.wallet ?? wallet),
    displayName: asOptionalString(row.displayName ?? row.display_name),
    bio: asOptionalString(row.bio),
    locale: row.locale === 'en' ? 'en' : 'es',
  };
}

export async function saveProfile(
  wallet: string,
  profile: Pick<PublicProfile, 'displayName' | 'bio' | 'locale'>,
): Promise<boolean> {
  const response = await request<unknown>(`/users/${encodeURIComponent(wallet)}`, {
    method: 'PUT',
    body: JSON.stringify({
      display_name: profile.displayName ?? null,
      bio: profile.bio ?? null,
      locale: profile.locale,
    }),
  });
  return response !== null;
}

export async function fetchInvitations(wallet: string): Promise<Invitation[]> {
  const response = await request<unknown>(
    `/invitations?wallet=${encodeURIComponent(wallet)}`,
  );
  return asArray<Invitation>(response);
}
