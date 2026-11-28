import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { getGroupHistoryWithFallback } from "../services/historyService.js";
import { listEventsByWallet } from "../repositories/historyRepo.js";
import { HttpError } from "../middleware/errorHandler.js";
import { isBase58Pubkey } from "../services/solanaReader.js";

const paramsSchema = z.object({
  id: z.string().min(1),
});

function isNumericId(v: string): boolean {
  return /^[0-9]+$/.test(v);
}

export async function getGroupHistory(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = paramsSchema.parse(req.params);

    let groupPda: string | null = null;
    if (isBase58Pubkey(id)) {
      groupPda = id;
    } else if (isNumericId(id)) {
      // Try to resolve numeric group_id -> group_pda via metadata table
      const { getGroupMetadataByGroupId } = await import("../repositories/groupsRepo.js");
      const meta = await getGroupMetadataByGroupId(id);
      if (!meta) throw new HttpError(404, "NOT_FOUND", "Group metadata not found for given group_id");
      groupPda = meta.group_pda;
    } else {
      throw new HttpError(400, "VALIDATION_ERROR", "id must be a numeric group_id or a base58 group_pda");
    }

    const result = await getGroupHistoryWithFallback(groupPda);
    res.json(result);
  } catch (e) {
    next(e);
  }
}

export async function getWalletEvents(req: Request, res: Response, next: NextFunction) {
  try {
    const wallet = String(req.query.wallet ?? "");
    if (!isBase58Pubkey(wallet)) {
      throw new HttpError(400, "VALIDATION_ERROR", "wallet must be a base58 pubkey");
    }
    const rows = await listEventsByWallet(wallet);
    res.json({
      data: rows.map((row) => ({
        signature: row.signature,
        slot: row.slot,
        blockTime: row.block_time,
        eventName: row.event_name,
        groupId: row.group_pda,
        payload: row.payload ?? {},
        source: "index",
      })),
    });
  } catch (e) {
    next(e);
  }
}
