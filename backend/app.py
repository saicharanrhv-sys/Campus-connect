import os
from collections import Counter
from uuid import UUID

from dotenv import load_dotenv
from flask import Flask, jsonify, request
from postgrest import APIError
from supabase import Client, create_client
from werkzeug.exceptions import HTTPException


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
    response.headers["Access-Control-Allow-Methods"] = "GET, POST, PATCH, DELETE, OPTIONS"
    response.headers["Access-Control-Allow-Headers"] = "Content-Type"
    return response


@app.errorhandler(Exception)
def handle_unexpected_error(error):
    if isinstance(error, HTTPException):
        return jsonify({"error": error.description}), error.code
    app.logger.exception("Unhandled API error")
    return jsonify({"error": "Internal server error"}), 500

def api_error(error, status=400):
    return jsonify({"error": str(getattr(error, "message", error))}), status


def rpc_error(error):
    message = str(getattr(error, "message", error))
    status = 409
    if any(key in message for key in ("event_not_found", "user_not_found", "organizer_not_found", "student_not_found")):
        status = 404
    elif "invalid_" in message:
        status = 400
    return jsonify({"error": message}), status


def valid_uuid(value, field):
    try:
        return str(UUID(str(value)))
    except (ValueError, TypeError, AttributeError):
        raise ValueError(f"{field} must be a valid UUID")


def read_event_fields(payload, partial=False):
    fields = {}
    if not partial or "title" in payload:
        title = str(payload.get("title", "")).strip()
        if not title:
            raise ValueError("title is required")
        fields["title"] = title
    if not partial or "capacity" in payload:
        raw_capacity = payload.get("capacity")
        if isinstance(raw_capacity, bool) or (isinstance(raw_capacity, float) and not raw_capacity.is_integer()):
            raise ValueError("capacity must be a whole number")
        try:
            capacity = int(raw_capacity)
        except (TypeError, ValueError):
            raise ValueError("capacity must be a whole number")
        if capacity < 1:
            raise ValueError("capacity must be at least 1")
        fields["capacity"] = capacity
    if not partial or "status" in payload:
        status = str(payload.get("status", "open")).strip().lower()
        if not status:
            raise ValueError("status cannot be empty")
        fields["status"] = status
    return fields


def enrich_events(events):
    if not events:
        return []
    event_ids = [event["id"] for event in events]
    organizer_ids = list({event["organizer_id"] for event in events if event.get("organizer_id")})
    registrations = supabase.table("registrations").select("event_id").in_("event_id", event_ids).execute().data
    counts = Counter(row["event_id"] for row in registrations)
    organizers = {}
    if organizer_ids:
        users = supabase.table("users").select("id,email,role").in_("id", organizer_ids).execute().data
        organizers = {user["id"]: user for user in users}
    enriched = []
    for event in events:
        item = dict(event)
        item["registration_count"] = counts[item["id"]]
        item["available_seats"] = max(0, int(item["capacity"]) - counts[item["id"]])
        item["organizer"] = organizers.get(item.get("organizer_id"))
        enriched.append(item)
    return enriched


@app.route("/api/users", methods=["GET", "OPTIONS"])
def get_users():
    if request.method == "OPTIONS":
        return "", 204
    try:
        response = supabase.table("users").select("id,email,role").order("email").execute()
        return jsonify(response.data)
    except APIError as error:
        return api_error(error, 500)


@app.route("/api/events", methods=["GET", "POST", "OPTIONS"])
def events():
    if request.method == "OPTIONS":
        return "", 204
    try:
        table = supabase.table("events")
        if request.method == "GET":
            response = table.select("*").order("title").execute()
            return jsonify(enrich_events(response.data))

        payload = request.get_json(silent=True) or {}
        organizer_id = valid_uuid(payload.get("organizer_id"), "organizer_id")
        fields = read_event_fields(payload)
        fields["organizer_id"] = organizer_id
        response = supabase.rpc(
            "cc_create_event",
            {"p_organizer_id": organizer_id, "p_title": fields["title"], "p_capacity": fields["capacity"], "p_status": fields["status"]},
        ).execute()
        created = response.data if isinstance(response.data, dict) else response.data[0]
        return jsonify(enrich_events([created])[0]), 201
    except ValueError as error:
        return api_error(error, 400)
    except APIError as error:
        return api_error(error, 400)


@app.route("/api/events/<event_id>", methods=["GET", "PATCH", "DELETE", "OPTIONS"])
def event_detail(event_id):
    if request.method == "OPTIONS":
        return "", 204
    try:
        event_id = valid_uuid(event_id, "event_id")
        if request.method == "GET":
            response = supabase.table("events").select("*").eq("id", event_id).maybe_single().execute()
            if response.data is None:
                return jsonify({"error": "Event not found"}), 404
            return jsonify(enrich_events([response.data])[0])
        if request.method == "DELETE":
            supabase.rpc("cc_delete_event", {"p_event_id": event_id}).execute()
            return jsonify({"deleted": True})

        payload = request.get_json(silent=True) or {}
        fields = read_event_fields(payload, partial=True)
        response = supabase.rpc(
            "cc_update_event",
            {
                "p_event_id": event_id,
                "p_title": fields.get("title"),
                "p_capacity": fields.get("capacity"),
                "p_status": fields.get("status"),
            },
        ).execute()
        updated = response.data if isinstance(response.data, dict) else response.data[0]
        return jsonify(enrich_events([updated])[0])
    except ValueError as error:
        return api_error(error, 400)
    except APIError as error:
        return rpc_error(error)


@app.route("/api/registrations", methods=["GET", "POST", "DELETE", "OPTIONS"])
def registrations():
    if request.method == "OPTIONS":
        return "", 204
    try:
        if request.method == "GET":
            response = supabase.table("registrations").select("*, users(id,email,role)").execute()
            return jsonify(response.data)

        payload = request.get_json(silent=True) or {}
        user_id = valid_uuid(payload.get("user_id"), "user_id")
        event_id = valid_uuid(payload.get("event_id"), "event_id")
        if request.method == "POST":
            response = supabase.rpc(
                "cc_register_for_event", {"p_event_id": event_id, "p_user_id": user_id}
            ).execute()
            return jsonify(response.data), 201

        response = supabase.rpc(
            "cc_deregister_from_event", {"p_event_id": event_id, "p_user_id": user_id}
        ).execute()
        return jsonify(response.data)
    except ValueError as error:
        return api_error(error, 400)
    except APIError as error:
        return rpc_error(error)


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
            .order("created_at", desc=True)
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
            .select("id,user_id,event_id,created_at,users(id,email,role)")
            .eq("event_id", event_id)
            .order("created_at")
            .execute()
        )
        return jsonify(response.data)
    except ValueError as error:
        return api_error(error, 400)
    except APIError as error:
        return api_error(error, 500)


@app.route("/")
def index():
    return jsonify({"service": "campus-connect-api", "status": "ok", "api_version": 1})


@app.route("/api/health")
def health():
    return jsonify({"service": "campus-connect-api", "status": "ok", "api_version": 1})


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", "5000")), debug=False)
