/**
 * Standardized API responses.
 *
 * Every Edge Function answers in the same JSON shape, so the frontend
 * always knows what to expect:
 *
 *   success: { "ok": true,  "data": ... }
 *   failure: { "ok": false, "error": { "code": "...", "message": "...", "details": ... } }
 *
 * The same types are mirrored in apps/web/src/lib/api.ts.
 */

import type { AppError, ErrorCode } from "./errors.ts";

export interface ApiSuccess<T> {
  ok: true;
  data: T;
}

export interface ApiFailure {
  ok: false;
  error: {
    code: ErrorCode;
    message: string;
    details?: unknown;
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

const JSON_HEADERS = { "Content-Type": "application/json; charset=utf-8" };

export function jsonResponse(
  body: unknown,
  status: number,
  headers: HeadersInit = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...JSON_HEADERS, ...Object.fromEntries(new Headers(headers)) },
  });
}

export function ok<T>(
  data: T,
  status = 200,
  headers: HeadersInit = {},
): Response {
  const body: ApiSuccess<T> = { ok: true, data };
  return jsonResponse(body, status, headers);
}

export function fail(error: AppError, headers: HeadersInit = {}): Response {
  const body: ApiFailure = {
    ok: false,
    error: {
      code: error.code,
      message: error.message,
      ...(error.details !== undefined ? { details: error.details } : {}),
    },
  };
  return jsonResponse(body, error.status, headers);
}
