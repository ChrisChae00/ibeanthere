"""Upvote / downvote API: who may vote, what gets written, what never leaks."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient

from app.database.supabase import get_supabase_client
from app.main import app
from tests.test_community_feed import BASE, DB, ME, VID, Q, client, log

URL = f"/api/v1/community/visits/{VID}/vote"
TABLES = {**BASE, "cafe_visits": [log(1, id=VID)]}


class UQ(Q):
    def upsert(self, payload, **kw):
        self.op, self.payload, self.kw = "upsert", payload, kw
        return self


class UDB(DB):
    def table(self, name):
        return UQ(name, self.tables.get(name, []), self.queries)


def vclient(test, tables=TABLES, user=ME):
    c, _ = client(test, tables, user)
    db = UDB(tables)
    app.dependency_overrides[get_supabase_client] = lambda: db
    return c, db


def ops(db, table):
    return [q for q in db.queries_on(table) if q.op != "select"]


def writes(db):
    return [(q.table, q.op) for q in db.queries if q.op != "select"]


class VoteTests(unittest.TestCase):
    def test_vote_requires_login(self):
        db = UDB(TABLES)
        app.dependency_overrides[get_supabase_client] = lambda: db
        self.addCleanup(app.dependency_overrides.clear)
        r = TestClient(app).put(URL, json={"vote": "up"})
        # HTTPBearer answers 403 for a missing header (401 for a bad token), project-wide.
        self.assertIn(r.status_code, (401, 403))
        self.assertEqual(ops(db, "visit_likes"), [])

    def test_vote_on_own_log_is_400(self):
        c, _ = vclient(self, {**TABLES, "cafe_visits": [log(1, id=VID, user_id=ME)]})
        self.assertEqual(c.put(URL, json={"vote": "up"}).status_code, 400)

    def test_vote_on_invisible_log_is_404(self):
        c, db = vclient(self, {**TABLES, "cafe_visits": []})
        self.assertEqual(c.put(URL, json={"vote": "up"}).status_code, 404)
        f = db.queries_on("cafe_visits")[0].filters
        self.assertIn(("eq", "is_public", True), f)
        self.assertIn(("eq", "has_content", True), f)
        self.assertEqual(ops(db, "visit_likes"), [])

    def test_vote_on_bad_id_is_404(self):
        c, db = vclient(self)
        self.assertEqual(c.put("/api/v1/community/visits/abc/vote", json={"vote": "up"}).status_code, 404)
        self.assertEqual(db.queries_on("cafe_visits"), [])

    def test_vote_on_blocked_authors_log_is_404(self):
        c, db = vclient(self, {**TABLES, "user_blacklist": [{"user_id": "u-a"}]})
        self.assertEqual(c.put(URL, json={"vote": "up"}).status_code, 404)
        self.assertEqual(ops(db, "visit_likes"), [])

    def test_downvote_without_reason_is_422(self):
        c, _ = vclient(self)
        self.assertEqual(c.put(URL, json={"vote": "down"}).status_code, 422)

    def test_downvote_other_without_comment_is_422(self):
        c, _ = vclient(self)
        for comment in (None, "   "):
            body = {"vote": "down", "reason": "other", "comment": comment}
            self.assertEqual(c.put(URL, json=body).status_code, 422)

    def test_downvote_comment_too_long_is_422(self):
        c, _ = vclient(self)
        body = {"vote": "down", "reason": "low_effort", "comment": "x" * 501}
        self.assertEqual(c.put(URL, json=body).status_code, 422)

    def test_upvote_retracts_downvote(self):
        c, db = vclient(self)
        r = c.put(URL, json={"vote": "up", "reason": "other", "comment": "ignored"})
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["my_vote"], "up")
        (d,) = ops(db, "visit_downvotes")
        self.assertEqual(d.op, "update")
        self.assertIn("retracted_at", d.payload)
        self.assertIn(("is", "retracted_at", "null"), d.filters)
        (u,) = ops(db, "visit_likes")
        self.assertEqual(u.op, "upsert")
        self.assertEqual(u.payload, {"user_id": ME, "visit_id": VID})
        self.assertEqual(u.kw, {"on_conflict": "user_id,visit_id", "ignore_duplicates": True})
        # New vote first, so a failed retract never leaves the user with no vote.
        self.assertEqual(writes(db), [("visit_likes", "upsert"), ("visit_downvotes", "update")])
        self.assertIn("updated_at", d.payload)

    def test_downvote_removes_upvote_and_keeps_reason(self):
        c, db = vclient(self)
        r = c.put(URL, json={"vote": "down", "reason": "other", "comment": "  spam  "})
        self.assertEqual(r.json()["my_vote"], "down")
        (like,) = ops(db, "visit_likes")
        self.assertEqual(like.op, "delete")
        (d,) = ops(db, "visit_downvotes")
        self.assertEqual(d.op, "upsert")
        self.assertEqual(d.kw, {"on_conflict": "user_id,visit_id"})
        self.assertEqual(
            {k: d.payload[k] for k in ("user_id", "visit_id", "reason", "comment", "retracted_at")},
            {"user_id": ME, "visit_id": VID, "reason": "other", "comment": "spam", "retracted_at": None},
        )
        self.assertIn("updated_at", d.payload)
        self.assertEqual(writes(db), [("visit_downvotes", "upsert"), ("visit_likes", "delete")])

    def test_vote_on_log_deleted_mid_vote_is_404(self):
        class Vanishing(UDB):  # the log passes the visibility check, then is gone at read-back
            def table(self, name):
                q = super().table(name)
                if name == "cafe_visits" and len(self.queries_on("cafe_visits")) >= 1:
                    q.rows = []
                return q
        db = Vanishing(TABLES)
        c, _ = vclient(self)
        app.dependency_overrides[get_supabase_client] = lambda: db
        r = c.put(URL, json={"vote": "up"})
        self.assertEqual(r.status_code, 404)
        self.assertEqual(r.json()["detail"], "Log not found")

    def test_downvote_blank_comment_stored_as_none(self):
        c, db = vclient(self)
        c.put(URL, json={"vote": "down", "reason": "low_effort", "comment": "  "})
        self.assertIsNone(ops(db, "visit_downvotes")[0].payload["comment"])

    def test_clear_vote_retracts_not_deletes(self):
        c, db = vclient(self)
        self.assertEqual(c.delete(URL).status_code, 204)
        self.assertEqual(ops(db, "visit_likes")[0].op, "delete")
        (d,) = ops(db, "visit_downvotes")
        self.assertEqual(d.op, "update")
        self.assertIn("retracted_at", d.payload)
        self.assertIn("updated_at", d.payload)  # a later re-downvote counts as recent in the stats

    def test_vote_response_has_no_downvote_count(self):
        c, _ = vclient(self)
        for body in ({"vote": "up"}, {"vote": "down", "reason": "off_topic"}):
            r = c.put(URL, json=body)
            self.assertEqual(set(r.json()), {"upvote_count", "my_vote"})
            self.assertEqual(r.json()["upvote_count"], 2)


class CorsTests(unittest.TestCase):
    def test_browser_preflight_allows_put(self):
        # The vote endpoint is a PUT; a CORS list without it fails only in a real browser.
        from app.config import settings
        r = TestClient(app).options(URL, headers={
            "Origin": settings.cors_origins_list[0],
            "Access-Control-Request-Method": "PUT",
            "Access-Control-Request-Headers": "authorization,content-type",
        })
        self.assertEqual(r.status_code, 200)
        self.assertIn("PUT", r.headers.get("access-control-allow-methods", ""))


if __name__ == "__main__":
    unittest.main()
