/**
 * Reads and checks the frontend environment variables once, at startup.
 * If something is missing we fail immediately with a clear message, instead
 * of getting confusing network errors later.
 */

function required(name: keyof ImportMetaEnv): string {
  const value = import.meta.env[name];
  if (!value) {
    throw new Error(
      `Missing environment variable ${name}. ` +
        "Copy apps/web/.env.example to apps/web/.env.local and fill it in " +
        "(see docs/local-development.md).",
    );
  }
  return value;
}

export const env = {
  supabaseUrl: required("VITE_SUPABASE_URL"),
  supabasePublishableKey: required("VITE_SUPABASE_PUBLISHABLE_KEY"),
} as const;
