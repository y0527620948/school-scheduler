/**
 * Error handling for Edge Functions.
 *
 * Throw an AppError anywhere inside a handler (for example
 * `throw forbidden("Not a member of this institution")`). The central
 * handler (handler.ts) catches it and turns it into a clean JSON response
 * with the right HTTP status code.
 *
 * Any other unexpected error becomes a generic 500 response. The real
 * details are written to the server log only, never sent to the browser,
 * so internal information (SQL, stack traces, keys) cannot leak.
 */

export type ErrorCode =
  | "BAD_REQUEST"
  | "INVALID_JSON"
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "METHOD_NOT_ALLOWED"
  | "CONFLICT"
  | "PAYLOAD_TOO_LARGE"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "INTERNAL_ERROR"
  | "SERVICE_UNAVAILABLE";

export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ErrorCode,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "AppError";
  }
}

// Small helpers so handlers read naturally: `throw notFound("Class not found")`
export const badRequest = (message = "Bad request", details?: unknown) =>
  new AppError(400, "BAD_REQUEST", message, details);

export const validationError = (details: unknown) =>
  new AppError(400, "VALIDATION_ERROR", "Request validation failed", details);

export const unauthorized = (message = "Authentication required") =>
  new AppError(401, "UNAUTHORIZED", message);

export const forbidden = (message = "You do not have permission to do this") =>
  new AppError(403, "FORBIDDEN", message);

export const notFound = (message = "Not found") =>
  new AppError(404, "NOT_FOUND", message);

export const methodNotAllowed = (allowed: readonly string[]) =>
  new AppError(405, "METHOD_NOT_ALLOWED", "Method not allowed", { allowed });

export const conflict = (message = "Conflict", details?: unknown) =>
  new AppError(409, "CONFLICT", message, details);

export const serviceUnavailable = (message = "Service unavailable") =>
  new AppError(503, "SERVICE_UNAVAILABLE", message);

/** Converts any thrown value into an AppError that is safe to show the client. */
export function normalizeError(err: unknown): AppError {
  if (err instanceof AppError) return err;

  // Unexpected error: log everything on the server, return nothing sensitive.
  console.error("[unhandled-error]", err);
  return new AppError(500, "INTERNAL_ERROR", "An unexpected error occurred");
}
