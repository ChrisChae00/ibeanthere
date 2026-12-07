"""Admin downvote endpoints: admin only, filterable by voter, ranked by recent volume."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient

from app.api.deps import get_current_user
from app.database.supabase import get_supabase_client
from app.main import app
from tests.test_community_feed import DB
from tests.test_visit_privacy import FakeUser

VOTER = "11111111-2222-3333-4444-555555555555"
ROW = {"id": "d1", "user_id": VOTER, "visit_id": "v1", "reason": "spam", "comment": None,
       "created_at": "2026-12-01T10:00:00+00:00", "updated_at": "2026-12-01T10:00:00+00:00", "retracted_at": None}
TABLES = {
    "visit_downvotes": [ROW],
    "downvote_voter_stats": [{"voter_id": VOTER, "total": 3, "active": 2, "last_30d": 3, "last_at": None}],
    "cafe_visits": [{"id": "v1", "cafe_id": "c1"}],
    "users": [{"id": VOTER, "username": "vera"}],
}


def client(test, role="admin"):
    db = DB(TABLES)
    user = FakeUser("u-admin")
    user.role = role
    app.dependency_overrides[get_supabase_client] = lambda: db
    app.dependency_overrides[get_current_user] = lambda: user
    test.addCleanup(app.dependency_overrides.clear)
    return TestClient(app), db


class AdminVotesTests(unittest.TestCase):
    def test_admin_downvotes_rejects_non_admin(self):
        c, _ = client(self, role="user")
        self.assertEqual(c.get("/api/v1/admin/downvotes").status_code, 403)
        self.assertEqual(c.get("/api/v1/admin/downvotes/voters").status_code, 403)

    def test_admin_downvotes_lists_with_username(self):
        c, db = client(self)
        r = c.get("/api/v1/admin/downvotes")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()[0]["username"], "vera")
        self.assertIn(("order", "created_at", True), db.queries_on("visit_downvotes")[0].filters)
        self.assertEqual(len(db.queries_on("users")), 1)
        self.assertEqual(r.json()[0]["cafe_id"], "c1")
        self.assertEqual(len(db.queries_on("cafe_visits")), 1)

    def test_admin_downvotes_filters_by_voter(self):
        c, db = client(self)
        self.assertEqual(c.get(f"/api/v1/admin/downvotes?voter_id={VOTER}").status_code, 200)
        self.assertIn(("eq", "user_id", VOTER), db.queries_on("visit_downvotes")[0].filters)

    def test_admin_downvotes_rejects_bad_voter_id(self):
        c, _ = client(self)
        self.assertEqual(c.get("/api/v1/admin/downvotes?voter_id=nope").status_code, 422)

    def test_admin_voters_sorted_by_recent_volume(self):
        c, db = client(self)
        r = c.get("/api/v1/admin/downvotes/voters")
        self.assertEqual(r.json()[0]["username"], "vera")
        self.assertIn(("order", "last_30d", True), db.queries_on("downvote_voter_stats")[0].filters)


if __name__ == "__main__":
    unittest.main()
