import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import { listGroupMetadata, getGroupMetadataByGroupId, getGroupMetadataByPda } from "../repositories/groupsRepo.js";
import { HttpError } from "../middleware/errorHandler.js";
import { isBase58Pubkey } from "../services/solanaReader.js";

const listQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

function isNumericId(v: string): boolean {
  return /^[0-9]+$/.test(v);
}

function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export async function getGroups(req: Request, res: Response, next: NextFunction) {
  try {
    const q = listQuerySchema.parse(req.query);
    const groups = await listGroupMetadata(q.limit, q.offset);
    res.json({ data: groups });
  } catch (e) {
    next(e);
  }
}

export async function getGroup(req: Request, res: Response, next: NextFunction) {
  try {
    const id = firstParam(req.params.id);
    if (!id) throw new HttpError(400, "VALIDATION_ERROR", "Missing id");

    if (isBase58Pubkey(id)) {
      const group = await getGroupMetadataByPda(id);
      if (!group) throw new HttpError(404, "NOT_FOUND", "Group not found");
      return res.json({ data: group });
    }
    if (isNumericId(id)) {
      const group = await getGroupMetadataByGroupId(id);
      if (!group) throw new HttpError(404, "NOT_FOUND", "Group not found");
      return res.json({ data: group });
    }

    throw new HttpError(400, "VALIDATION_ERROR", "id must be a numeric group_id or a base58 group_pda");
  } catch (e) {
    next(e);
  }
}
