/**
 * CORS (Cross-Origin Resource Sharing).
 *
 * The React app (e.g. http://localhost:5173) and the Edge Functions
 * (e.g. http://127.0.0.1:54321) live on different "origins". Browsers block
 * such calls unless the server explicitly says the origin is allowed.
 *
 * Instead of allowing every website ("*"), we allow only the origins listed
 * in the ALLOWED_ORIGINS environment variable (comma separated). Local dev
 * origins are allowed by default.
 */

const DEFAULT_ALLOWED_ORIGINS = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
];

function allowedOrigins(): string[] {
  const raw = Deno.env.get("ALLOWED_ORIGINS");
  if (!raw) return DEFAULT_ALLOWED_ORIGINS;
  return raw.split(",").map((o) => o.trim()).filter(Boolean);
}

const ALLOWED_HEADERS = [
  "authorization",
  "apikey",
  "content-type",
  "x-client-info",
  "idempotency-key",
].join(", ");

const ALLOWED_METHODS = "GET, POST, PUT, PATCH, DELETE, OPTIONS";

/** CORS headers to attach to every response for this request. */
export function corsHeaders(req: Request): Record<string, string> {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Headers": ALLOWED_HEADERS,
    "Access-Control-Allow-Methods": ALLOWED_METHODS,
    "Access-Control-Max-Age": "86400",
    // Tells caches that the answer depends on the Origin header.
    Vary: "Origin",
  };

  const origin = req.headers.get("Origin");
  if (origin && allowedOrigins().includes(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

/**
 * Browsers send an OPTIONS "preflight" request before the real request.
 * Returns the preflight response, or null if this is not a preflight.
 */
export function handlePreflight(req: Request): Response | null {
  if (req.method !== "OPTIONS") return null;
  return new Response(null, { status: 204, headers: corsHeaders(req) });
}
