import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { env } from "./env.js";
import { HttpError } from "../middleware/errorHandler.js";

let client: SupabaseClient | null = null;

/**
 * Server-only Supabase client using the service role key.
 * NEVER expose this client/key to clients. Supabase is optional while the
 * user keeps it out of the demo; routes that need it return 503 when absent.
 */
export function getSupabaseAdmin(): SupabaseClient {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new HttpError(503, "SUPABASE_NOT_CONFIGURED", "Supabase no está configurado en este entorno");
  }
  if (!client) {
    client = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }
  return client;
}
