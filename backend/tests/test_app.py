import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock

from backend import app as api_app


EVENT_ID = "11111111-1111-4111-8111-111111111111"
USER_ID = "22222222-2222-4222-8222-222222222222"


class ApiRouteTests(unittest.TestCase):
    def setUp(self):
        self.database = MagicMock()
        self.original = api_app.supabase
        api_app.supabase = self.database
        self.client = api_app.app.test_client()

    def tearDown(self):
        api_app.supabase = self.original

    def test_health_endpoint_identifies_current_api(self):
        response = self.client.get("/api/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json(), {"service": "campus-connect-api", "status": "ok", "api_version": 1})

    def test_registration_calls_atomic_rpc(self):
        self.database.rpc.return_value.execute.return_value = SimpleNamespace(data={"available_seats": 0})
        response = self.client.post("/api/registrations", json={"user_id": USER_ID, "event_id": EVENT_ID})
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.get_json()["available_seats"], 0)
        self.database.rpc.assert_called_once_with("cc_register_for_event", {"p_event_id": EVENT_ID, "p_user_id": USER_ID})

    def test_deregistration_calls_atomic_rpc(self):
        self.database.rpc.return_value.execute.return_value = SimpleNamespace(data={"available_seats": 1})
        response = self.client.delete("/api/registrations", json={"user_id": USER_ID, "event_id": EVENT_ID})
        self.assertEqual(response.status_code, 200)
        self.database.rpc.assert_called_once_with("cc_deregister_from_event", {"p_event_id": EVENT_ID, "p_user_id": USER_ID})

    def test_invalid_uuid_is_rejected_before_database_call(self):
        response = self.client.post("/api/registrations", json={"user_id": "not-a-uuid", "event_id": EVENT_ID})
        self.assertEqual(response.status_code, 400)
        self.database.rpc.assert_not_called()

    def test_event_update_uses_capacity_safe_rpc(self):
        event = {"id": EVENT_ID, "organizer_id": USER_ID, "title": "Updated", "capacity": 5, "status": "open"}
        self.database.rpc.return_value.execute.return_value = SimpleNamespace(data=event)
        registrations = MagicMock()
        registrations.select.return_value.in_.return_value.execute.return_value.data = []
        organizers = MagicMock()
        organizers.select.return_value.in_.return_value.execute.return_value.data = []
        self.database.table.side_effect = lambda name: registrations if name == "registrations" else organizers
        response = self.client.patch(f"/api/events/{EVENT_ID}", json={"title": "Updated", "capacity": 5, "status": "open"})
        self.assertEqual(response.status_code, 200)
        self.database.rpc.assert_called_once_with("cc_update_event", {"p_event_id": EVENT_ID, "p_title": "Updated", "p_capacity": 5, "p_status": "open"})

    def test_event_creation_uses_public_rpc(self):
        event = {"id": EVENT_ID, "organizer_id": USER_ID, "title": "Demo", "capacity": 10, "status": "open"}
        self.database.rpc.return_value.execute.return_value = SimpleNamespace(data=event)
        registrations = MagicMock()
        registrations.select.return_value.in_.return_value.execute.return_value.data = []
        organizers = MagicMock()
        organizers.select.return_value.in_.return_value.execute.return_value.data = [{"id": USER_ID, "email": "organizer@example.edu", "role": "organizer"}]
        self.database.table.side_effect = lambda name: registrations if name == "registrations" else organizers
        response = self.client.post("/api/events", json={"organizer_id": USER_ID, "title": "Demo", "capacity": 10})
        self.assertEqual(response.status_code, 201)
        self.database.rpc.assert_called_once_with("cc_create_event", {"p_organizer_id": USER_ID, "p_title": "Demo", "p_capacity": 10, "p_status": "open"})

    def test_event_delete_uses_database_cleanup_rpc(self):
        self.database.rpc.return_value.execute.return_value = SimpleNamespace(data=True)
        response = self.client.delete(f"/api/events/{EVENT_ID}")
        self.assertEqual(response.status_code, 200)
        self.database.rpc.assert_called_once_with("cc_delete_event", {"p_event_id": EVENT_ID})

    def test_fractional_capacity_is_rejected(self):
        response = self.client.post("/api/events", json={"organizer_id": USER_ID, "title": "Demo", "capacity": 1.5})
        self.assertEqual(response.status_code, 400)
        self.database.rpc.assert_not_called()
    def test_migration_serializes_seat_operations(self):
        migration = Path(__file__).parents[1] / "migrations" / "001_atomic_event_registrations.sql"
        sql = migration.read_text(encoding="utf-8")
        self.assertGreaterEqual(sql.count("pg_advisory_xact_lock"), 4)
        self.assertIn("already_registered", sql)
        self.assertIn("event_full", sql)
        self.assertIn("capacity_below_registration_count", sql)


if __name__ == "__main__":
    unittest.main()

