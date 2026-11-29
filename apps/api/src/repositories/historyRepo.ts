import { getSupabaseAdmin } from "../config/supabase.js";
import { memoryEvents, useMemoryStore } from "./memoryStore.js";

export type EventIndexRow = {
  signature: string;
  group_pda: string | null;
  event_name: string;
  slot: number | string;
  block_time: number | string | null;
  payload: Record<string, unknown>;
  created_at?: string;
};

export async function listEventsByGroupPda(groupPda: string, limit = 200): Promise<EventIndexRow[]> {
  if (useMemoryStore()) return memoryEvents.byGroupPda(groupPda, limit);
  const { data, error } = await getSupabaseAdmin()
    .from("event_index")
    .select("signature, group_pda, event_name, slot, block_time, payload, created_at")
    .eq("group_pda", groupPda)
    .order("slot", { ascending: true })
    .limit(limit);

  if (error) throw new Error(`event_index.listByGroupPda failed: ${error.message}`);
  return (data as EventIndexRow[]) ?? [];
}

export async function listEventsByWallet(wallet: string, limit = 100): Promise<EventIndexRow[]> {
  if (useMemoryStore()) return memoryEvents.byWallet(wallet, limit);
  const columns = "signature, group_pda, event_name, slot, block_time, payload, created_at";
  const [asMember, asContributor] = await Promise.all([
    getSupabaseAdmin()
      .from("event_index")
      .select(columns)
      .filter("payload->>member", "eq", wallet)
      .order("slot", { ascending: true })
      .limit(limit),
    getSupabaseAdmin()
      .from("event_index")
      .select(columns)
      .filter("payload->>contributor", "eq", wallet)
      .order("slot", { ascending: true })
      .limit(limit),
  ]);
  if (asMember.error) throw new Error(`event_index.listByWallet failed: ${asMember.error.message}`);
  if (asContributor.error) throw new Error(`event_index.listByWallet failed: ${asContributor.error.message}`);
  const merged = new Map<string, EventIndexRow>();
  for (const row of [...(asMember.data ?? []), ...(asContributor.data ?? [])] as EventIndexRow[]) {
    merged.set(row.signature, row);
  }
  return [...merged.values()].sort((a, b) => Number(b.slot) - Number(a.slot)).slice(0, limit);
}

export async function upsertEventIndex(row: {
  signature: string;
  group_pda?: string | null;
  event_name: string;
  slot: number | string;
  block_time?: number | string | null;
  payload: Record<string, unknown>;
}) {
  if (useMemoryStore()) {
    memoryEvents.upsert({
      signature: row.signature,
      group_pda: row.group_pda ?? null,
      event_name: row.event_name,
      slot: row.slot,
      block_time: row.block_time ?? null,
      payload: row.payload,
    });
    return;
  }
  const { error } = await getSupabaseAdmin()
    .from("event_index")
    .upsert(
      {
        signature: row.signature,
        group_pda: row.group_pda ?? null,
        event_name: row.event_name,
        slot: row.slot,
        block_time: row.block_time ?? null,
        payload: row.payload,
      },
      { onConflict: "signature" }
    );

  if (error) throw new Error(`event_index.upsert failed: ${error.message}`);
}
