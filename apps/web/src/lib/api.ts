/**
 * Helper for calling our Supabase Edge Functions.
 *
 * - Adds the logged-in user's access token automatically.
 * - Understands the standard response format { ok, data } / { ok, error }
 *   (mirrors supabase/functions/_shared/response.ts).
 * - Returns `data` on success, throws an ApiError on failure.
 *
 * Example:
 *   const health = await callFunction<HealthResponse>("health", { method: "GET" });
 */

import { env } from "./env";
import { supabase } from "./supabase";

export interface ApiSuccess<T> {
  ok: true;
  data: T;
}

export interface ApiFailure {
  ok: false;
  error: { code: string; message: string; details?: unknown };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export interface CallOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  /** Extra headers, e.g. an Idempotency-Key to prevent duplicate submissions. */
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export async function callFunction<T>(
  name: string,
  { method = "POST", body, headers = {}, signal }: CallOptions = {},
): Promise<T> {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const response = await fetch(`${env.supabaseUrl}/functions/v1/${name}`, {
    method,
    signal,
    headers: {
      apikey: env.supabasePublishableKey,
      ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}),
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  let json: ApiResponse<T> | null = null;
  try {
    json = (await response.json()) as ApiResponse<T>;
  } catch {
    // Not JSON (e.g. a gateway error page). Handled below.
  }

  if (!json || typeof json !== "object" || !("ok" in json)) {
    throw new ApiError(
      response.status,
      "INVALID_RESPONSE",
      `Unexpected response from server (HTTP ${response.status})`,
    );
  }

  if (!json.ok) {
    throw new ApiError(response.status, json.error.code, json.error.message, json.error.details);
  }

  return json.data;
}
