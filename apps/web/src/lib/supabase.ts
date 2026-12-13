/**
 * The browser's Supabase client.
 *
 * It uses ONLY the public (anon / publishable) key. All data access from the
 * browser is limited by the database RLS policies, so the user can only
 * reach rows that belong to their own institutions.
 *
 * Use it for: login / logout / session, and simple reads and writes that RLS
 * fully protects. Use Edge Functions (see api.ts) for anything that needs
 * server-side logic or secrets.
 */

import { createClient } from "@supabase/supabase-js";
import { env } from "./env";

export const supabase = createClient(env.supabaseUrl, env.supabasePublishableKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
