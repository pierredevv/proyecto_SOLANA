import { env } from "../config/env.js";
import type { GroupMetadataRow } from "./groupsRepo.js";
import type { EventIndexRow } from "./historyRepo.js";
import type { InvitationRow } from "./invitationsRepo.js";
import type { ProfileRow } from "./profilesRepo.js";

/**
 * In-process replacement for the auxiliary Supabase tables, enabled with
 * PASANAKU_DB=memory for local development only (rejected in production by env.ts).
 * It mirrors the repository contracts: same row shapes, ordering and limits.
 * Nothing here is financial state; the blockchain remains the source of truth.
 */
export function useMemoryStore(): boolean {
  return env.PASANAKU_DB === "memory";
}

const profiles = new Map<string, ProfileRow>();
const invitations = new Map<string, InvitationRow>();
const events = new Map<string, EventIndexRow>();
const groups = new Map<string, GroupMetadataRow>();

const now = () => new Date().toISOString();
const clone = <T>(row: T): T => structuredClone(row);
const byCreatedAtDesc = (a: { created_at?: string }, b: { created_at?: string }) =>
  (b.created_at ?? "").localeCompare(a.created_at ?? "");

export const memoryGroups = {
  list(limit: number, offset: number): GroupMetadataRow[] {
    return [...groups.values()].sort(byCreatedAtDesc).slice(offset, offset + limit).map(clone);
  },
  byPda(groupPda: string): GroupMetadataRow | null {
    const row = groups.get(groupPda);
    return row ? clone(row) : null;
  },
  byGroupId(groupId: number): GroupMetadataRow | null {
    const row = [...groups.values()].find((item) => Number(item.group_id) === groupId);
    return row ? clone(row) : null;
  },
};

export const memoryEvents = {
  byGroupPda(groupPda: string, limit: number): EventIndexRow[] {
    return [...events.values()]
      .filter((row) => row.group_pda === groupPda)
      .sort((a, b) => Number(a.slot) - Number(b.slot))
      .slice(0, limit)
      .map(clone);
  },
  byWallet(wallet: string, limit: number): EventIndexRow[] {
    return [...events.values()]
      .filter((row) => row.payload.member === wallet || row.payload.contributor === wallet)
      .sort((a, b) => Number(b.slot) - Number(a.slot))
      .slice(0, limit)
      .map(clone);
  },
  upsert(row: Omit<EventIndexRow, "created_at">): void {
    const existing = events.get(row.signature);
    events.set(row.signature, { ...clone(row), created_at: existing?.created_at ?? now() });
  },
};

export const memoryInvitations = {
  create(row: Omit<InvitationRow, "created_at">): InvitationRow {
    if (invitations.has(row.code)) {
      throw new Error(`duplicate key value violates unique constraint "invitations_pkey"`);
    }
    const stored = { ...clone(row), created_at: now() };
    invitations.set(row.code, stored);
    return clone(stored);
  },
  byCode(code: string): InvitationRow | null {
    const row = invitations.get(code);
    return row ? clone(row) : null;
  },
  byWallet(wallet: string): InvitationRow[] {
    return [...invitations.values()]
      .filter((row) => row.created_by === wallet)
      .sort(byCreatedAtDesc)
      .slice(0, 100)
      .map(clone);
  },
};

export const memoryProfiles = {
  byWallet(wallet: string): ProfileRow | null {
    const row = profiles.get(wallet);
    return row ? clone(row) : null;
  },
  upsert(wallet: string, patch: Pick<ProfileRow, "display_name" | "bio" | "locale">): ProfileRow {
    const timestamp = now();
    const stored: ProfileRow = {
      wallet,
      ...patch,
      created_at: profiles.get(wallet)?.created_at ?? timestamp,
      updated_at: timestamp,
    };
    profiles.set(wallet, stored);
    return clone(stored);
  },
};
