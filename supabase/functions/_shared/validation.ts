/**
 * Request validation with Zod.
 *
 * Never trust data coming from the browser. Each function describes the
 * exact shape it expects (a "schema"), and we check the request against it
 * BEFORE doing any work. Invalid input gets a clear 400 response listing
 * which fields are wrong, instead of a crash or bad data in the database.
 *
 * Example:
 *   const Body = z.object({ institutionId: zUuid, name: z.string().min(1) });
 *   const body = await parseJsonBody(req, Body);   // fully typed!
 */

import { z } from "zod";
import { AppError, badRequest, validationError } from "./errors.ts";

/** Default maximum request body size: 1 MB. */
const DEFAULT_MAX_BYTES = 1_000_000;

// Reusable building blocks for schemas.
export const zUuid = z.uuid();

export interface ValidationIssue {
  path: string;
  message: string;
}

function toIssues(error: z.ZodError): ValidationIssue[] {
  return error.issues.map((issue) => ({
    path: issue.path.map(String).join("."),
    message: issue.message,
  }));
}

/** Validates any value against a schema. Throws a 400 VALIDATION_ERROR on failure. */
export function validate<S extends z.ZodType>(
  schema: S,
  value: unknown,
): z.infer<S> {
  const result = schema.safeParse(value);
  if (!result.success) throw validationError(toIssues(result.error));
  return result.data;
}

/** Reads the JSON body, checks size and content type, then validates it. */
export async function parseJsonBody<S extends z.ZodType>(
  req: Request,
  schema: S,
  { maxBytes = DEFAULT_MAX_BYTES }: { maxBytes?: number } = {},
): Promise<z.infer<S>> {
  const contentType = req.headers.get("Content-Type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    throw new AppError(
      415,
      "UNSUPPORTED_MEDIA_TYPE",
      "Content-Type must be application/json",
    );
  }

  const text = await req.text();
  if (new TextEncoder().encode(text).length > maxBytes) {
    throw new AppError(
      413,
      "PAYLOAD_TOO_LARGE",
      `Request body exceeds ${maxBytes} bytes`,
    );
  }

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new AppError(400, "INVALID_JSON", "Request body is not valid JSON");
  }

  return validate(schema, raw);
}

/** Validates URL query parameters (?a=1&b=2). Values arrive as strings. */
export function parseQuery<S extends z.ZodType>(
  req: Request,
  schema: S,
): z.infer<S> {
  const params = Object.fromEntries(new URL(req.url).searchParams);
  return validate(schema, params);
}

export { badRequest, z };
