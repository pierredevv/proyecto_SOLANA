import { getSupabaseAdmin } from "../config/supabase.js";
import { memoryInvitations, useMemoryStore } from "./memoryStore.js";

export type InvitationRow = {
  code: string;
  group_pda: string;
  created_by: string;
  expires_at: string | null;
  max_uses: number;
  uses: number;
  created_at?: string;
};

export async function createInvitation(input: {
  code: string;
  group_pda: string;
  created_by: string;
  expires_at?: string | null;
  max_uses?: number;
}) {
  if (useMemoryStore()) {
    return memoryInvitations.create({
      code: input.code,
      group_pda: input.group_pda,
      created_by: input.created_by,
      expires_at: input.expires_at ?? null,
      max_uses: input.max_uses ?? 1,
      uses: 0,
    });
  }
  const { data, error } = await getSupabaseAdmin()
    .from("invitations")
    .insert({
      code: input.code,
      group_pda: input.group_pda,
      created_by: input.created_by,
      expires_at: input.expires_at ?? null,
      max_uses: input.max_uses ?? 1,
      uses: 0,
    })
    .select("code, group_pda, created_by, expires_at, max_uses, uses, created_at")
    .single();

  if (error) throw new Error(`invitations.create failed: ${error.message}`);
  return data as InvitationRow;
}

export async function getInvitationByCode(code: string) {
  if (useMemoryStore()) return memoryInvitations.byCode(code);
  const { data, error } = await getSupabaseAdmin()
    .from("invitations")
    .select("code, group_pda, created_by, expires_at, max_uses, uses, created_at")
    .eq("code", code)
    .maybeSingle();

  if (error) throw new Error(`invitations.getByCode failed: ${error.message}`);
  return (data as InvitationRow) ?? null;
}

export async function listInvitationsByWallet(wallet: string): Promise<InvitationRow[]> {
  if (useMemoryStore()) return memoryInvitations.byWallet(wallet);
  const { data, error } = await getSupabaseAdmin()
    .from("invitations")
    .select("code, group_pda, created_by, expires_at, max_uses, uses, created_at")
    .eq("created_by", wallet)
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) throw new Error(`invitations.listByWallet failed: ${error.message}`);
  return (data as InvitationRow[]) ?? [];
}
