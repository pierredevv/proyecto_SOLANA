import { getSupabaseAdmin } from "../config/supabase.js";

export type GroupMetadataRow = {
  group_pda: string;
  group_id: number | string;
  creator_wallet: string;
  name: string | null;
  description: string | null;
  frequency: number | null;
  created_at?: string;
  updated_at?: string;
};

export async function listGroupMetadata(limit = 50, offset = 0): Promise<GroupMetadataRow[]> {
  const { data, error } = await getSupabaseAdmin()
    .from("group_metadata")
    .select("group_pda, group_id, creator_wallet, name, description, frequency, created_at, updated_at")
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) throw new Error(`group_metadata.list failed: ${error.message}`);
  return (data as GroupMetadataRow[]) ?? [];
}

export async function getGroupMetadataByPda(groupPda: string): Promise<GroupMetadataRow | null> {
  const { data, error } = await getSupabaseAdmin()
    .from("group_metadata")
    .select("group_pda, group_id, creator_wallet, name, description, frequency, created_at, updated_at")
    .eq("group_pda", groupPda)
    .maybeSingle();

  if (error) throw new Error(`group_metadata.getByPda failed: ${error.message}`);
  return (data as GroupMetadataRow) ?? null;
}

export async function getGroupMetadataByGroupId(groupId: number | string): Promise<GroupMetadataRow | null> {
  const gid = typeof groupId === "string" ? Number(groupId) : groupId;
  if (!Number.isFinite(gid)) return null;
  const { data, error } = await getSupabaseAdmin()
    .from("group_metadata")
    .select("group_pda, group_id, creator_wallet, name, description, frequency, created_at, updated_at")
    .eq("group_id", gid)
    .maybeSingle();

  if (error) throw new Error(`group_metadata.getByGroupId failed: ${error.message}`);
  return (data as GroupMetadataRow) ?? null;
}
