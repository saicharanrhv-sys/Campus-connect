import os
from uuid import UUID

from dotenv import load_dotenv
from flask import Flask, jsonify, request
from postgrest import APIError
from supabase import Client, create_client


load_dotenv()

app = Flask(__name__)

supabase_url = os.environ.get("SUPABASE_URL")
supabase_key = os.environ.get("SUPABASE_PUBLISHABLE_KEY")
if not supabase_url or not supabase_key:
    raise RuntimeError("SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY must be set")

supabase: Client = create_client(supabase_url, supabase_key)


@app.after_request
def add_cors_headers(response):
    response.headers["Access-Control-Allow-Origin"] = "*"
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
    return response


def api_error(error, status=400):
    return jsonify({"error": str(getattr(error, "message", error))}), status


def valid_uuid(value, field):
    try:
        return str(UUID(str(value)))
    except (ValueError, TypeError, AttributeError):
        raise ValueError(f"{field} must be a valid UUID")


@app.route("/api/events", methods=["GET", "OPTIONS"])
def get_events():
    if request.method == "OPTIONS":
        return "", 204
    try:
        response = supabase.table("events").select("*").execute()
        return jsonify(response.data)
    except APIError as error:
        return api_error(error, 500)


@app.route("/api/events/<event_id>", methods=["GET", "OPTIONS"])
def get_event(event_id):
    if request.method == "OPTIONS":
        return "", 204
    try:
        event_id = valid_uuid(event_id, "event_id")
        response = supabase.table("events").select("*").eq("id", event_id).maybe_single().execute()
        if response.data is None:
            return jsonify({"error": "Event not found"}), 404
        return jsonify(response.data)
    except ValueError as error:
        return api_error(error, 400)
    except APIError as error:
        return api_error(error, 500)


@app.route("/api/registrations", methods=["GET", "POST", "OPTIONS"])
def registrations():
    if request.method == "OPTIONS":
        return "", 204
    try:
        table = supabase.table("registrations")
        if request.method == "GET":
            response = table.select("*").execute()
            return jsonify(response.data)

        payload = request.get_json(silent=True) or {}
        user_id = valid_uuid(payload.get("user_id"), "user_id")
        event_id = valid_uuid(payload.get("event_id"), "event_id")
        response = table.insert({"user_id": user_id, "event_id": event_id}).execute()
        return jsonify(response.data[0]), 201
    except ValueError as error:
        return api_error(error, 400)
    except APIError as error:
        return api_error(error, 400)


@app.route("/api/me/registrations", methods=["GET", "OPTIONS"])
def my_registrations():
    if request.method == "OPTIONS":
        return "", 204
    try:
        user_id = valid_uuid(request.args.get("user_id"), "user_id")
        response = (
            supabase.table("registrations")
            .select("*, events(*)")
            .eq("user_id", user_id)
            .execute()
        )
        return jsonify(response.data)
    except ValueError as error:
        return api_error(error, 400)
    except APIError as error:
        return api_error(error, 500)


@app.route("/api/events/<event_id>/registrations", methods=["GET", "OPTIONS"])
def event_registrations(event_id):
    if request.method == "OPTIONS":
        return "", 204
    try:
        event_id = valid_uuid(event_id, "event_id")
        response = (
            supabase.table("registrations")
            .select("*")
            .eq("event_id", event_id)
            .execute()
        )
        return jsonify(response.data)
    except ValueError as error:
        return api_error(error, 400)
    except APIError as error:
        return api_error(error, 500)


@app.route("/")
def index():
    return jsonify({"service": "campus connect API", "status": "ok"})


if __name__ == "__main__":
    app.run(
        host="0.0.0.0",
        port=int(os.environ.get("PORT", "5000")),
        debug=False,
    )
