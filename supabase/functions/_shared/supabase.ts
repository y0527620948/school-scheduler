/**
 * Supabase client initialization for Edge Functions.
 *
 * There are TWO kinds of clients, and choosing the right one matters:
 *
 * 1. createUserClient(authHeader): the DEFAULT. It acts as the logged-in
 *    user, so every query goes through the database RLS policies. Even if a
 *    function has a bug, a user cannot read another institution's data.
 *
 * 2. createAdminClient(): uses the service_role / secret key and BYPASSES
 *    RLS. Use only for trusted system work (e.g. saving results returned by
 *    the scheduling engine), and only after checking permissions yourself.
 *    This key exists only on the server and must never reach the frontend.
 *
 * Supabase injects SUPABASE_URL and the keys automatically, both locally
 * (`supabase start` / `supabase functions serve`) and in production.
 */

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "./errors.ts";

function requireEnv(...names: string[]): string {
  for (const name of names) {
    const value = Deno.env.get(name);
    if (value) return value;
  }
  // Configuration problem: log it, but do not reveal details to the client.
  console.error(`[config] Missing environment variable: ${names.join(" or ")}`);
  throw new AppError(
    500,
    "INTERNAL_ERROR",
    "Server is not configured correctly",
  );
}

// Newer projects use "publishable"/"secret" keys; older ones use
// "anon"/"service_role". We accept either.
const supabaseUrl = () => requireEnv("SUPABASE_URL");
const publicKey = () =>
  requireEnv("SUPABASE_ANON_KEY", "SUPABASE_PUBLISHABLE_KEY");
const secretKey = () =>
  requireEnv("SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEY");

// Edge Functions are stateless: no session storage, no token refresh.
const serverAuthOptions = {
  persistSession: false,
  autoRefreshToken: false,
  detectSessionInUrl: false,
} as const;

/** Client that acts as the calling user. RLS applies. */
export function createUserClient(authorizationHeader: string): SupabaseClient {
  return createClient(supabaseUrl(), publicKey(), {
    auth: serverAuthOptions,
    global: { headers: { Authorization: authorizationHeader } },
  });
}

/**
 * Privileged client. BYPASSES RLS.
 * Always verify the caller's permissions before using it.
 */
export function createAdminClient(): SupabaseClient {
  return createClient(supabaseUrl(), secretKey(), {
    auth: serverAuthOptions,
  });
}
