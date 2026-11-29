import { getSupabaseAdmin } from "../config/supabase.js";
import { memoryProfiles, useMemoryStore } from "./memoryStore.js";

export type ProfileRow = {
  wallet: string;
  display_name: string | null;
  bio: string | null;
  locale: "es" | "en";
  created_at?: string;
  updated_at?: string;
};

export async function getProfileByWallet(wallet: string): Promise<ProfileRow | null> {
  if (useMemoryStore()) return memoryProfiles.byWallet(wallet);
  const { data, error } = await getSupabaseAdmin()
    .from("profiles")
    .select("wallet, display_name, bio, locale, created_at, updated_at")
    .eq("wallet", wallet)
    .maybeSingle();

  if (error) throw new Error(`profiles.getByWallet failed: ${error.message}`);
  return (data as ProfileRow) ?? null;
}

export async function upsertProfile(
  wallet: string,
  patch: { display_name: string | null; bio: string | null; locale: "es" | "en" },
): Promise<ProfileRow> {
  if (useMemoryStore()) return memoryProfiles.upsert(wallet, patch);
  const { data, error } = await getSupabaseAdmin()
    .from("profiles")
    .upsert(
      {
        wallet,
        display_name: patch.display_name,
        bio: patch.bio,
        locale: patch.locale,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "wallet" }
    )
    .select("wallet, display_name, bio, locale, created_at, updated_at")
    .single();

  if (error) throw new Error(`profiles.upsert failed: ${error.message}`);
  return data as ProfileRow;
}
