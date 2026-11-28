import type { Request, Response, NextFunction } from "express";
import { z } from "zod";
import {
  createInvitationService,
  getInvitationService,
  listInvitationsByWalletService,
} from "../services/invitationService.js";
import { isBase58Pubkey } from "../services/solanaReader.js";
import { HttpError } from "../middleware/errorHandler.js";

const createSchema = z.object({
  group_pda: z.string().min(32).max(64),
  created_by: z.string().min(32).max(64),
  expires_at: z.string().datetime().optional().nullable(),
  max_uses: z.number().int().positive().optional(),
});

const codeParamsSchema = z.object({
  code: z.string().min(6).max(64),
});

export async function postInvitation(req: Request, res: Response, next: NextFunction) {
  try {
    const body = createSchema.parse(req.body);
    if (!isBase58Pubkey(body.group_pda) || !isBase58Pubkey(body.created_by)) {
      throw new HttpError(400, "VALIDATION_ERROR", "group_pda and created_by must be valid base58 pubkeys");
    }
    const inv = await createInvitationService({
      group_pda: body.group_pda,
      created_by: body.created_by,
      expires_at: body.expires_at ?? null,
      max_uses: body.max_uses,
    });
    res.status(201).json({ data: inv });
  } catch (e) {
    next(e);
  }
}

export async function getInvitation(req: Request, res: Response, next: NextFunction) {
  try {
    const { code } = codeParamsSchema.parse(req.params);
    const inv = await getInvitationService(code);
    res.json({ data: inv });
  } catch (e) {
    next(e);
  }
}

const listQuerySchema = z.object({ wallet: z.string().min(32).max(64) });

/** Auxiliary index only: invitations never affect on-chain funds. */
export async function getInvitationsByWallet(req: Request, res: Response, next: NextFunction) {
  try {
    const { wallet } = listQuerySchema.parse(req.query);
    const invitations = await listInvitationsByWalletService(wallet);
    res.json({ data: invitations });
  } catch (e) {
    next(e);
  }
}
