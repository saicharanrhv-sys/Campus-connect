# CampusConnect

Campus event discovery and management using React, Flask and Supabase. The app deliberately has no sign-in: visitors can switch between existing student and organizer rows in the `users` table.

## Data model

The app uses the existing `users`, `events` and `registrations` tables. Event data is limited to the schema fields shown in the project design: title, organizer, status and capacity. Student and organizer identity choices come from the actual `users` rows; the UI has no seeded event or user data.

## One-time Supabase setup

Before running the updated API, run [`backend/migrations/001_atomic_event_registrations.sql`](backend/migrations/001_atomic_event_registrations.sql) in the Supabase SQL Editor. It enables public read access needed by this no-sign-in app and creates RPC functions for event mutations and registration changes. Those functions serialize changes per event so simultaneous registrations cannot exceed capacity. Organizer controls and student data remain publicly accessible because this app has no authentication.

## Run locally

Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in `backend/.env` using `backend/.env.example` as a template. Start the API from the repository root:

```powershell
backend/venv/Scripts/python.exe backend/app.py
```

In a second terminal, copy `frontend/.env.example` to `frontend/.env`, then install and run the frontend:

```powershell
cd frontend
npm ci
npm run dev
```

The frontend defaults to `http://localhost:5000` for the API. Override `VITE_API_BASE_URL` when the backend is hosted elsewhere.

## Tests

From the repository root:

```powershell
backend/venv/Scripts/python.exe -m unittest discover -s backend/tests -v
cd frontend
npm ci
npm test
npm run build
```

Frontend workflow tests mock the API. The backend tests mock Supabase, so they do not change live database records. The seat-lock migration itself needs to be applied and exercised against a Supabase project to validate database permissions and concurrent requests there.

## Render

The root `render.yaml` defines the Flask API and React static site. Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` on the API service. The frontend uses the API service URL from the Blueprint and also has a same-origin `/api/*` rewrite to the Flask service, so missing frontend environment configuration does not send API requests to the static site's React fallback. If the API service has a different Render hostname, update the `/api/*` rewrite destination to that service URL. Keep local `.env` files out of GitHub.
