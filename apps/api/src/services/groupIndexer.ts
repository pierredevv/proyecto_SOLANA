import { env } from "../config/env.js";
import { getSignaturesForAddress, getTransaction } from "./solanaReader.js";
import { upsertEventIndex } from "../repositories/historyRepo.js";

type AnchorEvent = {
  name: string;
  data: Record<string, unknown>;
};

function tryExtractEventsFromLogs(_logs: string[] | null | undefined): AnchorEvent[] {
  if (!_logs || _logs.length === 0) return [];
  const hasProgramLog = _logs.some((l) => l.includes("Program log:") || l.includes("Program data:"));
  if (!hasProgramLog) return [];
  return [{ name: "UnknownAnchorLog", data: { logs: _logs } }];
}

export async function indexRecentForProgram(limit = 30) {
  if (!env.PROGRAM_ID) {
    return { indexed: 0, skipped: true, reason: "PROGRAM_ID not set" };
  }

  const sigs = await getSignaturesForAddress(env.PROGRAM_ID, limit);
  let indexed = 0;

  for (const s of sigs) {
    if (s.err) continue;
    const tx = await getTransaction(s.signature);
    const logs = tx?.meta?.logMessages ?? null;
    const events = tryExtractEventsFromLogs(logs);

    for (const ev of events) {
      await upsertEventIndex({
        signature: s.signature,
        group_pda: (ev.data.group_pda as string) ?? (ev.data.groupPda as string) ?? null,
        event_name: ev.name,
        slot: s.slot,
        block_time: s.blockTime ?? null,
        payload: ev.data,
      });
      indexed++;
    }
  }

  return { indexed, skipped: false };
}
