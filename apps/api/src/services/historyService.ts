import { env } from "../config/env.js";
import { connection, getSignaturesForAddress, getTransaction } from "./solanaReader.js";
import { listEventsByGroupPda } from "../repositories/historyRepo.js";
import { HttpError } from "../middleware/errorHandler.js";

export type HistoryEntry = {
  signature: string;
  slot: number | string;
  blockTime: number | string | null;
  eventName: string;
  payload: Record<string, unknown>;
  source: "index" | "rpc_fallback";
};

function extractEventsFromLogs(logs: string[] | null | undefined): Array<{ eventName: string; payload: Record<string, unknown> }> {
  if (!logs || logs.length === 0) return [];
  const events: Array<{ eventName: string; payload: Record<string, unknown> }> = [];
  for (const line of logs) {
    // Best-effort Anchor log parsing patterns
    if (line.startsWith("Program log:")) {
      events.push({ eventName: "ProgramLog", payload: { message: line.replace("Program log:", "").trim() } });
    } else if (line.startsWith("Program data:")) {
      events.push({ eventName: "ProgramData", payload: { data: line.replace("Program data:", "").trim() } });
    }
  }
  // If no structured lines, but there are logs, include a raw entry
  if (events.length === 0 && logs.some((l) => l.includes(env.PROGRAM_ID ?? "Program"))) {
    events.push({ eventName: "AnchorLogs", payload: { logs } });
  }
  return events;
}

export async function getGroupHistoryWithFallback(groupPda: string): Promise<{ data: HistoryEntry[]; meta: Record<string, unknown> }> {
  // 1) Try indexed first
  const indexed = await listEventsByGroupPda(groupPda, 200);
  if (indexed.length > 0) {
    return {
      data: indexed.map((r) => ({
        signature: r.signature,
        slot: r.slot,
        blockTime: r.block_time,
        eventName: r.event_name,
        payload: r.payload ?? {},
        source: "index",
      })),
      meta: { source: "index", count: indexed.length },
    };
  }

  // 2) RPC fallback: scan signatures for PROGRAM_ID and filter tx logs mentioning groupPda (best-effort)
  if (!env.PROGRAM_ID) {
    throw new HttpError(503, "RPC_FALLBACK_UNAVAILABLE", "PROGRAM_ID not configured; cannot perform RPC fallback scan");
  }

  try {
    const sigs = await getSignaturesForAddress(env.PROGRAM_ID, 50);
    const results: HistoryEntry[] = [];

    for (const s of sigs) {
      if (s.err) continue;
      const tx = await getTransaction(s.signature);
      const logs = tx?.meta?.logMessages ?? null;
      if (!logs || logs.length === 0) continue;

      // best-effort: include only tx that mention groupPda in logs or account keys
      const logsText = logs.join("\n");
      const accountKeys = (tx?.transaction?.message?.accountKeys ?? []).map((k: any) => (typeof k === "string" ? k : k?.pubkey?.toBase58?.() ?? String(k)));
      const mentionsGroup = logsText.includes(groupPda) || accountKeys.includes(groupPda);
      if (!mentionsGroup) continue;

      const events = extractEventsFromLogs(logs);
      for (const ev of events) {
        results.push({
          signature: s.signature,
          slot: s.slot,
          blockTime: s.blockTime ?? null,
          eventName: ev.eventName,
          payload: ev.payload,
          source: "rpc_fallback",
        });
      }
    }

    return {
      data: results,
      meta: { source: "rpc_fallback", scanned: sigs.length, count: results.length, programId: env.PROGRAM_ID },
    };
  } catch (e) {
    throw new HttpError(502, "RPC_FALLBACK_FAILED", "Failed to read history from RPC fallback", {
      reason: e instanceof Error ? e.message : "unknown",
    });
  }
}
