# Scheduler Engine (future)

> **Not implemented yet.** This folder is reserved for the scheduling service.

An independent **Python + Google OR-Tools** service that receives a JSON
snapshot of an institution's data, solves the weekly timetable (hard
constraints must hold; soft constraints are optimized), and returns the
result to Supabase through a signed callback.

- Integration design and data contract: [docs/scheduler-integration.md](../../docs/scheduler-integration.md)
- It never receives Supabase database credentials.
- It must be runnable and testable on its own with JSON input files.

Suggested layout when implementation starts:

```
services/scheduler-engine/
├── pyproject.toml
├── src/scheduler_engine/
│   ├── api.py          HTTP endpoints (e.g. FastAPI): POST /jobs, GET /health
│   ├── contract.py     request/response models (matches the data contract)
│   ├── model.py        OR-Tools CP-SAT model: variables + hard constraints
│   ├── objectives.py   soft constraints / scoring
│   ├── validate.py     independent check of a solution
│   └── signing.py      HMAC signing and verification
├── tests/              fixtures (JSON) + solver tests
└── Dockerfile
```
