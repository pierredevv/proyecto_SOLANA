import { createClient } from "@supabase/supabase-js";
import { env } from "./env.js";

/**
 * Server-only Supabase client using service role key.
 * NEVER expose this client/key to clients.
 */
export const supabaseAdmin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});
