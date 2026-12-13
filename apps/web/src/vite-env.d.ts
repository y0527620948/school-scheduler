/// <reference types="vite/client" />

/**
 * Environment variables available to the frontend.
 *
 * Only variables that start with VITE_ are exposed to the browser, and
 * EVERYTHING here is public: anyone can read it in the browser's dev tools.
 * Never add a service_role / secret key or any other secret here.
 */
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  /** The public "anon" / "publishable" key. Safe to expose: RLS protects the data. */
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
