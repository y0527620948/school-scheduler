# Scheduler engine integration (future phase)

> Status: **design only**. Nothing here is implemented yet.

The scheduling engine is a separate **Python + Google OR-Tools** service. This
document describes how it will communicate with Supabase Edge Functions.

## Why a separate, asynchronous service?

- Solving a timetable can take seconds to minutes. Edge Functions have
  execution-time limits, so the solving cannot happen inside a function.
- OR-Tools is a Python (and C++) library and does not run on Deno.
- PRD section 9 requires generation to be asynchronous with progress updates,
  and never to save an invalid schedule as valid.

## Flow

```
 Browser            Edge Fn: generate-schedule        Python engine         Edge Fn: scheduler-callback
    │  POST {institutionId}   │                              │                          │
    │  Idempotency-Key: ...   │                              │                          │
    │────────────────────────►│ 1. requireUser + check admin │                          │
    │                         │    of institution            │                          │
    │                         │ 2. insert schedules row      │                          │
    │                         │    status = 'queued'         │                          │
    │                         │    (unique idempotency key → │                          │
    │                         │     no duplicate jobs)       │                          │
    │                         │ 3. build data snapshot (JSON)│                          │
    │                         │ 4. POST /jobs  (signed) ────►│                          │
    │◄─────── 202 {scheduleId}│                              │ 5. validate + solve      │
    │                         │                              │    (status updates)      │
    │                         │                              │ 6. POST result (signed)─►│
    │                         │                              │                          │ 7. verify signature
    │                         │                              │                          │ 8. re-check hard
    │                         │                              │                          │    constraints
    │                         │                              │                          │ 9. save lessons +
    │                         │                              │                          │    final status
    │◄──────────── Supabase Realtime / polling: status change ──────────────────────────┤
```

## Key design decisions

1. **The engine never receives database credentials.** It gets a complete
   JSON snapshot of the input and returns a JSON result. Only the Edge
   Function (with the admin client, after checking permissions) touches the
   database. That means fewer secrets and less to secure.
2. **The engine is stateless and independently testable.** It can be run and
   tested with JSON files, with no Supabase at all.
3. **Results are validated twice.** The engine validates its own solution;
   the callback function re-checks hard constraints before saving. A partial
   or invalid result is saved with status `infeasible` / `failed`, never
   as an active schedule.
4. **Saving is atomic.** Lessons are inserted and the schedule status updated
   in one database transaction (a PostgreSQL function called via RPC), so a
   crash cannot leave a half-saved schedule.
5. **Idempotency.** `generate-schedule` requires an `Idempotency-Key` header
   (the frontend generates a UUID per click). A unique index prevents
   duplicate jobs (PRD section 8: protection against duplicate requests).

## Authentication between services

Both directions use a shared secret, `SCHEDULER_ENGINE_SECRET`, stored only in:
- Supabase secrets (`supabase secrets set`), and
- the Python service's environment.

Each request carries:
```
X-Scheduler-Timestamp: <unix seconds>
X-Scheduler-Signature: hex(HMAC_SHA256(secret, timestamp + "." + rawBody))
```
The receiver rejects requests whose signature does not match, or whose
timestamp is more than 5 minutes old (this prevents replaying old requests).

The callback function `scheduler-callback` is configured with
`verify_jwt: false` in `supabase/config.jsonc`, because the engine has no
user JWT; it is protected by the HMAC signature instead.

## Draft data contract (v1)

### Request: `POST {SCHEDULER_ENGINE_URL}/jobs`

```json
{
  "contractVersion": 1,
  "jobId": "uuid (= schedules.id)",
  "callbackUrl": "https://<project>.supabase.co/functions/v1/scheduler-callback",
  "timeLimitSeconds": 120,
  "institution": { "id": "uuid", "lessonDurationMinutes": 45 },
  "days": [0, 1, 2, 3, 4],
  "timeSlots": [
    { "id": "uuid", "day": 0, "start": "08:00", "end": "08:45", "type": "lesson" }
  ],
  "classes":  [{ "id": "uuid", "name": "א1", "availableSlotIds": ["..."] }],
  "teachers": [{ "id": "uuid", "name": "...", "maxWeeklyLessons": 24,
                 "maxDailyLessons": 6, "unavailableSlotIds": ["..."] }],
  "requirements": [
    { "classId": "uuid", "subjectId": "uuid", "teacherId": "uuid",
      "weeklyLessons": 5, "allowDouble": true }
  ],
  "softConstraints": [{ "type": "minimize_gaps", "weight": 10 }]
}
```

Response: `202 Accepted` `{ "jobId": "uuid", "status": "queued" }`

### Callback: `POST {callbackUrl}`

```json
{
  "contractVersion": 1,
  "jobId": "uuid",
  "status": "solved | infeasible | timeout | failed",
  "score": 0.92,
  "lessons": [
    { "classId": "uuid", "subjectId": "uuid", "teacherId": "uuid", "timeSlotId": "uuid" }
  ],
  "diagnostics": {
    "message": "Teacher X needs 30 lessons but is available for only 24 slots",
    "conflicts": []
  },
  "stats": { "solveSeconds": 12.4 }
}
```

`lessons` is present only when `status = "solved"`. For `infeasible`,
`diagnostics` explains the cause (PRD section 4.8).

### Progress (optional)

The engine may send intermediate callbacks with `"status": "running"` and a
`"progress": 0..1` field. The callback function updates `schedules.progress`,
and the browser receives it through Supabase Realtime.

## Local development (when implemented)

- Run the engine locally on port 8000 (e.g. FastAPI + uvicorn).
- Edge Functions run inside Docker, so they reach the host machine as
  `http://host.docker.internal:8000`. Set that as `SCHEDULER_ENGINE_URL` in
  `supabase/functions/.env`.
- The engine reaches the callback at `http://127.0.0.1:54321/functions/v1/scheduler-callback`.

## Hosting options (decide later)

Any container host works: Google Cloud Run, Fly.io, Railway, Render. It needs
HTTPS, the shared secret, and outbound access to the Supabase callback URL.
