/**
 * health: a tiny public endpoint to confirm the backend is running.
 *
 *   GET /functions/v1/health
 *
 * Works without logging in. If a valid user token is sent, it also reports
 * who you are, which is a quick way to test that authentication works end to end.
 */

// Type definitions for the Supabase Edge Runtime.
import "@supabase/functions-js/edge-runtime.d.ts";
import { createHandler } from "../_shared/handler.ts";

Deno.serve(
  createHandler({ methods: ["GET"], requireAuth: false }, ({ auth }) => ({
    status: "ok",
    service: "school-scheduler",
    time: new Date().toISOString(),
    authenticated: auth !== null,
    userId: auth?.userId ?? null,
  })),
);
