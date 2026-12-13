/**
 * createHandler: the wrapper every Edge Function uses.
 *
 * It runs the same steps for every request, in order:
 *   1. CORS preflight (OPTIONS) is answered immediately.
 *   2. The HTTP method is checked against the allowed list.
 *   3. The user is authenticated (unless requireAuth: false).
 *   4. Your handler runs.
 *   5. The result is wrapped as { ok: true, data } with CORS headers.
 *   6. Any thrown error becomes { ok: false, error } with the right status.
 *
 * Usage:
 *   Deno.serve(createHandler({ methods: ["POST"] }, async ({ auth, request }) => {
 *     const body = await parseJsonBody(request, MySchema);
 *     const { data, error } = await auth.supabase.from("classes").select();
 *     return data;   // becomes { ok: true, data }
 *   }));
 */

import { type AuthContext, getOptionalUser, requireUser } from "./auth.ts";
import { corsHeaders, handlePreflight } from "./cors.ts";
import { methodNotAllowed, normalizeError } from "./errors.ts";
import { fail, ok } from "./response.ts";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface HandlerOptions<RequireAuth extends boolean> {
  methods: readonly HttpMethod[];
  /** Defaults to true. Set to false for public endpoints. */
  requireAuth?: RequireAuth;
  /** HTTP status for successful responses. Defaults to 200. */
  successStatus?: number;
}

export interface HandlerContext<RequireAuth extends boolean> {
  request: Request;
  url: URL;
  /** The logged-in user. Always present when requireAuth is true. */
  auth: RequireAuth extends true ? AuthContext : AuthContext | null;
}

/**
 * Return plain data (wrapped automatically as { ok: true, data }),
 * or a Response for special cases such as file downloads.
 */
export type HandlerFn<RequireAuth extends boolean> = (
  ctx: HandlerContext<RequireAuth>,
) => Promise<unknown> | unknown;

export function createHandler<RequireAuth extends boolean = true>(
  options: HandlerOptions<RequireAuth>,
  handler: HandlerFn<RequireAuth>,
): (req: Request) => Promise<Response> {
  const requireAuth = options.requireAuth ?? true;

  return async (req: Request): Promise<Response> => {
    const preflight = handlePreflight(req);
    if (preflight) return preflight;

    const cors = corsHeaders(req);

    try {
      if (!options.methods.includes(req.method as HttpMethod)) {
        throw methodNotAllowed(options.methods);
      }

      const auth = requireAuth
        ? await requireUser(req)
        : await getOptionalUser(req);

      const result = await handler({
        request: req,
        url: new URL(req.url),
        auth: auth as HandlerContext<RequireAuth>["auth"],
      });

      if (result instanceof Response) {
        // Copy into a new Response: some Response headers are immutable.
        const headers = new Headers(result.headers);
        for (const [key, value] of Object.entries(cors)) {
          if (!headers.has(key)) headers.set(key, value);
        }
        return new Response(result.body, {
          status: result.status,
          statusText: result.statusText,
          headers,
        });
      }

      return ok(result ?? null, options.successStatus ?? 200, cors);
    } catch (err) {
      return fail(normalizeError(err), cors);
    }
  };
}
