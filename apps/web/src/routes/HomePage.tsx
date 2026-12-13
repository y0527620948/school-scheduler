import { useEffect, useState } from "react";
import { ApiError, callFunction } from "../lib/api";

interface HealthResponse {
  status: string;
  service: string;
  time: string;
  authenticated: boolean;
  userId: string | null;
}

type HealthState =
  | { kind: "loading" }
  | { kind: "ok"; data: HealthResponse }
  | { kind: "error"; message: string };

/**
 * Temporary home page. It checks that the frontend can reach the Supabase
 * Edge Functions. The real screens (from the design system) come later.
 */
export function HomePage() {
  const [health, setHealth] = useState<HealthState>({ kind: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    callFunction<HealthResponse>("health", { method: "GET", signal: controller.signal })
      .then((data) => setHealth({ kind: "ok", data }))
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        const message =
          err instanceof ApiError ? `${err.code}: ${err.message}` : "לא ניתן להתחבר לשרת";
        setHealth({ kind: "error", message });
      });
    return () => controller.abort();
  }, []);

  return (
    <main className="page">
      <h1>School Scheduler</h1>
      <p>מערכת חכמה ליצירת מערכות שעות למוסדות לימוד</p>

      <section className="card">
        <h2>חיבור לשרת</h2>
        {health.kind === "loading" && <p>בודק חיבור…</p>}
        {health.kind === "ok" && (
          <p className="status-ok">
            השרת פעיל ✓ ({health.data.authenticated ? "מחובר/ת" : "לא מחובר/ת"})
          </p>
        )}
        {health.kind === "error" && <p className="status-error">{health.message}</p>}
      </section>
    </main>
  );
}
