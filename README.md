# Campus Connect API

Flask API for campus events and event registrations, backed by Supabase.

## API routes

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/events` | List events |
| GET | `/api/events/<id>` | Get one event |
| GET | `/api/registrations` | List registrations |
| POST | `/api/registrations` | Create a registration with `user_id` and `event_id` |
| GET | `/api/me/registrations?user_id=<uuid>` | List a user's registrations, including event data |
| GET | `/api/events/<id>/registrations` | List registrations for an event |

Registration request example:

```json
{
  "user_id": "00000000-0000-0000-0000-000000000000",
  "event_id": "00000000-0000-0000-0000-000000000000"
}
```

The API has no authentication or authorization and allows CORS from every origin. The `user_id` in the “me” route is supplied by the caller; it is not an authenticated identity. Do not put private or sensitive user data in these tables.

## Run locally

Use Python 3.11 or newer. From the repository root:

```powershell
py -3 -m venv backend/venv
backend/venv/Scripts/python.exe -m pip install -r requirements.txt
Copy-Item backend/.env.example backend/.env
```

Fill in `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in `backend/.env`, then start the server:

```powershell
backend/venv/Scripts/python.exe backend/app.py
```

The API is available at `http://localhost:5000`. The service also reads Render's `PORT` environment variable.

## Deploy to Render

Create a Render Web Service from this repository and use the included `render.yaml` blueprint. Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in Render's environment settings. Keep the local `.env` file out of GitHub.

Supabase table permissions and row level security policies must allow the operations this API performs. Render deployment does not change those database settings.
