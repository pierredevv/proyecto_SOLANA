import {
  createInvitation,
  getInvitationByCode,
  listInvitationsByWallet,
} from "../repositories/invitationsRepo.js";
import { HttpError } from "../middleware/errorHandler.js";
import { isBase58Pubkey } from "./solanaReader.js";
import { randomBytes } from "node:crypto";

function generateCode() {
  return randomBytes(6).toString("hex"); // 12 chars
}

export async function createInvitationService(input: {
  group_pda: string;
  created_by: string;
  expires_at?: string | null;
  max_uses?: number;
}) {
  const code = generateCode();
  try {
    const inv = await createInvitation({ ...input, code });
    return inv;
  } catch (e) {
    throw new HttpError(500, "INVITATION_CREATE_FAILED", "Could not create invitation", {
      reason: e instanceof Error ? e.message : "unknown",
    });
  }
}

export async function getInvitationService(code: string) {
  const inv = await getInvitationByCode(code);
  if (!inv) throw new HttpError(404, "NOT_FOUND", "Invitation not found");
  return inv;
}

export async function listInvitationsByWalletService(wallet: string) {
  if (!isBase58Pubkey(wallet)) {
    throw new HttpError(400, "VALIDATION_ERROR", "wallet must be a base58 pubkey");
  }
  return listInvitationsByWallet(wallet);
}
