import { getProfileByWallet, upsertProfile } from "../repositories/profilesRepo.js";
import { HttpError } from "../middleware/errorHandler.js";

export async function fetchProfile(wallet: string) {
  const profile = await getProfileByWallet(wallet);
  if (!profile) throw new HttpError(404, "NOT_FOUND", "Profile not found");
  // Never return secrets; only public fields
  return profile;
}

export async function saveProfile(
  wallet: string,
  patch: { display_name: string | null; bio: string | null; locale: "es" | "en" },
) {
  if (patch.display_name !== null && patch.display_name.length > 80) {
    throw new HttpError(400, "VALIDATION_ERROR", "display_name must be at most 80 characters");
  }
  if (patch.bio !== null && patch.bio.length > 280) {
    throw new HttpError(400, "VALIDATION_ERROR", "bio must be at most 280 characters");
  }
  // Profiles are auxiliary metadata only and never authorize financial actions.
  return upsertProfile(wallet, patch);
}
