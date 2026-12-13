/**
 * Authentication and JWT verification.
 *
 * When a user logs in, Supabase Auth gives the browser a JWT ("access
 * token"), a signed proof of who the user is. The frontend sends it in the
 * header:  Authorization: Bearer <token>
 *
 * Here we check that the token is genuine and not expired, and extract the
 * user id. `getClaims` verifies the signature (using Supabase's public signing
 * keys when available) so a forged or modified token is rejected.
 *
 * Note: this answers "WHO is calling?" (authentication). "Is this user
 * allowed to touch institution X?" (authorization) is enforced by RLS in
 * the database, plus explicit membership checks in functions that use the
 * admin client.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { unauthorized } from "./errors.ts";
import { createUserClient } from "./supabase.ts";

export interface AuthContext {
  /** The user's id (auth.users.id). */
  userId: string;
  email: string | null;
  /** The raw access token, e.g. to forward to another service. */
  accessToken: string;
  /** Supabase client acting as this user. RLS applies. */
  supabase: SupabaseClient;
  /** All verified JWT claims. */
  claims: Record<string, unknown>;
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.get("Authorization");
  if (!header) return null;
  const [scheme, token] = header.split(" ");
  if (scheme?.toLowerCase() !== "bearer" || !token) return null;
  return token.trim();
}

/** Requires a valid logged-in user. Throws 401 otherwise. */
export async function requireUser(req: Request): Promise<AuthContext> {
  const token = extractBearerToken(req);
  if (!token) throw unauthorized("Missing Authorization bearer token");

  const supabase = createUserClient(`Bearer ${token}`);
  const { data, error } = await supabase.auth.getClaims(token);

  const claims = data?.claims as Record<string, unknown> | undefined;
  const userId = typeof claims?.sub === "string" ? claims.sub : null;

  // The public anon key is also a JWT, but it has no user ("sub") and its
  // role is "anon". Only real logged-in users have role "authenticated".
  if (error || !claims || !userId || claims.role !== "authenticated") {
    throw unauthorized("Invalid or expired token");
  }

  return {
    userId,
    email: typeof claims.email === "string" ? claims.email : null,
    accessToken: token,
    supabase,
    claims,
  };
}

/** Like requireUser, but returns null for anonymous callers instead of throwing. */
export async function getOptionalUser(
  req: Request,
): Promise<AuthContext | null> {
  if (!extractBearerToken(req)) return null;
  try {
    return await requireUser(req);
  } catch {
    return null;
  }
}
