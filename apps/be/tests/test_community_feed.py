"""The Users Feed: what it filters, how it pages, and what it never says."""

import sys
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient

from app.api.deps import get_current_user, get_optional_user
from app.api.v1 import community as community_api
from app.database.supabase import get_supabase_client
from app.main import app
from tests.test_visit_privacy import FakeQuery, FakeSupabase, FakeUser, _Negated

ME = "u-me"
VID = "11111111-2222-3333-4444-555555555555"


class Q(FakeQuery):
    def order(self, field, desc=False):
        self.filters.append(("order", field, desc))
        return self

    def limit(self, n):
        self.filters.append(("limit", n, None))
        return self

    def range(self, a, b):
        self.filters.append(("range", a, b))
        return self

    def is_(self, field, value):
        self.filters.append(("is", field, value))
        return self

    def execute(self):
        # Bean rows honour in/gte so a threshold or per-cafe mistake shows up in the answer.
        if self.table == "cafe_beans":
            for op, field, value in self.filters:
                if op == "in":
                    self.rows = [r for r in self.rows if r[field] in value]
                elif op == "gte":
                    self.rows = [r for r in self.rows if r[field] >= value]
        return super().execute()


class DB(FakeSupabase):
    def table(self, name):
        return Q(name, self.tables.get(name, []), self.queries)


def log(i, **kw):
    row = {
        "id": f"v{i}", "cafe_id": "c1", "user_id": "u-a", "visited_at": "2026-12-01T10:00:00+00:00",
        "created_at": "2026-12-01T10:00:00+00:00", "upvote_count": 2, "mode": "drink", "rating": 4,
        "comment": "nice", "photo_urls": [], "anonymous": False,
    }
    row.update(kw)
    return row


def client(test, tables, user=ME):
    db = DB(tables)
    app.dependency_overrides[get_supabase_client] = lambda: db
    app.dependency_overrides[get_optional_user] = lambda: FakeUser(user) if user else None
    app.dependency_overrides[get_current_user] = lambda: FakeUser(user)
    test.addCleanup(app.dependency_overrides.clear)
    return TestClient(app), db


BASE = {
    "cafe_visits": [log(1)],
    "users": [{"id": "u-a", "username": "ann", "display_name": "Ann", "avatar_url": None}],
    "cafes": [{"id": "c1", "name": "Cafe One"}],
}


def visit_filters(db):
    return db.queries_on("cafe_visits")[0].filters


class FeedTests(unittest.TestCase):
    def test_feed_applies_public_and_content_filters(self):
        c, db = client(self, BASE)
        self.assertEqual(c.get("/api/v1/community/feed").status_code, 200)
        f = visit_filters(db)
        self.assertIn(("eq", "is_public", True), f)
        self.assertIn(("or", "rating.not.is.null,mode.eq.purchase", None), f)
        self.assertIn(("eq", "has_content", True), f)

    def test_feed_following_excludes_anonymous(self):
        c, db = client(self, {**BASE, "user_trust": [{"trustee_id": "u-a"}]})
        self.assertEqual(c.get("/api/v1/community/feed?scope=following").status_code, 200)
        f = visit_filters(db)
        self.assertIn(("eq", "anonymous", False), f)
        self.assertIn(("in", "user_id", ("u-a",)), f)

    def test_feed_following_with_no_trustees_is_empty(self):
        c, db = client(self, {**BASE, "user_trust": []})
        r = c.get("/api/v1/community/feed?scope=following")
        self.assertEqual(r.json(), {"items": [], "next_cursor": None})
        self.assertEqual(db.queries_on("cafe_visits"), [])

    def test_feed_following_requires_login(self):
        c, _ = client(self, BASE, user=None)
        self.assertEqual(c.get("/api/v1/community/feed?scope=following").status_code, 401)

    def test_feed_hides_blocked_authors(self):
        c, db = client(self, {**BASE, "user_blacklist": [{"user_id": "u-blocked"}]})
        c.get("/api/v1/community/feed")
        self.assertIn(("not.in", "user_id", ("u-blocked",)), visit_filters(db))
        self.assertIn(("eq", "status", "blocked"), db.queries_on("user_blacklist")[0].filters)

    def test_feed_week_orders_by_upvotes(self):
        c, db = client(self, BASE)
        c.get("/api/v1/community/feed?sort=week")
        f = visit_filters(db)
        self.assertTrue(any(x[0] == "gte" and x[1] == "created_at" for x in f))
        self.assertEqual(
            [x for x in f if x[0] == "order"],
            [("order", "upvote_count", True), ("order", "created_at", True), ("order", "id", True)],
        )

    def test_week_cursor_is_offset(self):
        c, db = client(self, {**BASE, "cafe_visits": [log(i) for i in range(3)]})
        r = c.get("/api/v1/community/feed?sort=week&page_size=2&cursor=4")
        self.assertIn(("range", 4, 6), visit_filters(db))
        self.assertEqual(r.json()["next_cursor"], "6")
        self.assertEqual(c.get("/api/v1/community/feed?sort=week&cursor=abc").status_code, 400)
        self.assertEqual(c.get("/api/v1/community/feed?sort=week&cursor=-1").status_code, 400)

    def test_ranked_cursor_stops_at_offset_cap(self):
        c, _ = client(self, {**BASE, "cafe_visits": [log(i) for i in range(3)]})
        r = c.get("/api/v1/community/feed?sort=week&page_size=2&cursor=9998")
        self.assertEqual(r.json()["next_cursor"], "10000")
        r = c.get("/api/v1/community/feed?sort=week&page_size=2&cursor=9999")
        self.assertIsNone(r.json()["next_cursor"])  # 10001 would be rejected as 400

    def test_page_two_keeps_both_or_params(self):
        # The fakes record or_ as a list; the real builder must not let the keyset `or` replace the public-log one.
        from postgrest import SyncPostgrestClient
        from postgrest._sync.request_builder import SyncSelectRequestBuilder
        c, fake = client(self, BASE)
        real = SyncPostgrestClient("http://localhost:1")  # never contacted: execute is patched

        class Mixed:
            def table(self, name):
                return real.from_(name) if name == "cafe_visits" else fake.table(name)
        app.dependency_overrides[get_supabase_client] = lambda: Mixed()
        seen = []

        def execute(q):
            seen.append(q.params)
            return mock.Mock(data=[])
        ts = "2026-12-01T10:00:00+00:00"
        with mock.patch.object(SyncSelectRequestBuilder, "execute", execute):
            r = c.get(f"/api/v1/community/feed?cursor={community_api.encode_cursor(ts, VID)}")
        self.assertEqual(r.status_code, 200)
        (params,) = seen
        self.assertEqual(sorted(params.get_list("or")), sorted([
            "(rating.not.is.null,mode.eq.purchase)",
            f'(created_at.lt."{ts}",and(created_at.eq."{ts}",id.lt.{VID}))',
        ]))
        self.assertEqual(params["is_public"], "eq.True")
        self.assertEqual(params["has_content"], "eq.True")

    def test_cursor_round_trip_with_offset_timestamp(self):
        ts = "2026-12-01T10:00:00+00:00"
        self.assertEqual(community_api.decode_cursor(community_api.encode_cursor(ts, VID)), (ts, VID))
        c, db = client(self, BASE)
        cur = community_api.encode_cursor(ts, VID)
        c.get(f"/api/v1/community/feed?cursor={cur}")
        self.assertIn(
            ("or", f'created_at.lt."{ts}",and(created_at.eq."{ts}",id.lt.{VID})', None),
            visit_filters(db),
        )

    def test_feed_bad_cursor_is_400(self):
        c, _ = client(self, BASE)
        self.assertEqual(c.get("/api/v1/community/feed?cursor=!!!").status_code, 400)

    def test_cursor_injection_and_bad_id_are_400(self):
        c, db = client(self, BASE)
        for ts, vid in [('2026-12-01T10:00:00+00:00",id.gt.0', VID), ("2026-12-01T10:00:00+00:00", "abc"),
                        ("2026-12-01T10:00:00+00:00", VID + ",id.gt.0")]:
            cur = community_api.base64.urlsafe_b64encode(
                community_api.json.dumps([ts, vid]).encode()).decode()
            self.assertEqual(c.get(f"/api/v1/community/feed?cursor={cur}").status_code, 400)
        self.assertEqual(db.queries_on("cafe_visits"), [])

    def test_ranked_cursor_rejects_unicode_digits_and_huge_offsets(self):
        c, _ = client(self, BASE)
        for cur in ("%C2%B2", "10001"):
            self.assertEqual(c.get(f"/api/v1/community/feed?sort=month&cursor={cur}").status_code, 400)

    def test_feed_rejects_huge_numeric_cursor(self):
        c, _ = client(self, BASE)
        self.assertEqual(c.get("/api/v1/community/feed?sort=week&cursor=" + "9" * 5000).status_code, 400)

    def test_feed_item_has_no_downvote_fields(self):
        c, db = client(self, {**BASE, "visit_downvotes": [{"visit_id": "v1", "reason": "spam"}]})
        r = c.get("/api/v1/community/feed")
        self.assertEqual(r.json()["items"][0]["my_vote"], "down")
        self.assertIn(("is", "retracted_at", "null"), db.queries_on("visit_downvotes")[0].filters)
        body = r.text.lower()
        self.assertNotIn("downvote", body)
        self.assertNotIn("reason", body)

    def test_my_vote_up(self):
        c, _ = client(self, {**BASE, "visit_likes": [{"visit_id": "v1"}]})
        self.assertEqual(c.get("/api/v1/community/feed").json()["items"][0]["my_vote"], "up")

    def test_feed_anonymous_item_has_no_author(self):
        c, _ = client(self, {**BASE, "cafe_visits": [log(1, anonymous=True)]})
        r = c.get("/api/v1/community/feed")
        item = r.json()["items"][0]
        self.assertNotIn("user_id", item)
        self.assertNotIn("u-a", r.text)
        self.assertIsNone(item["author_username"])
        self.assertEqual(item["author_display_name"], "Anonymous")
        self.assertEqual(item["cafe_name"], "Cafe One")

    def test_feed_marks_returning_authors_but_never_anonymous_ones(self):
        beans = [{"user_id": "u-a", "cafe_id": "c1", "drop_count": 2}]
        c, db = client(self, {**BASE, "cafe_beans": beans})
        self.assertTrue(c.get("/api/v1/community/feed").json()["items"][0]["author_returned"])
        self.assertIn(("gte", "drop_count", community_api.RETURN_DROPS), db.queries_on("cafe_beans")[0].filters)

        c, db = client(self, {**BASE, "cafe_beans": beans, "cafe_visits": [log(1, anonymous=True)]})
        self.assertFalse(c.get("/api/v1/community/feed").json()["items"][0]["author_returned"])
        self.assertEqual(db.queries_on("cafe_beans"), [])

    def test_feed_returning_never_spills_onto_the_same_authors_anonymous_log(self):
        beans = [{"user_id": "u-a", "cafe_id": "c1", "drop_count": 5}]
        visits = [log(1), log(2, anonymous=True)]
        c, _ = client(self, {**BASE, "cafe_beans": beans, "cafe_visits": visits})
        items = {i["id"]: i for i in c.get("/api/v1/community/feed").json()["items"]}
        self.assertTrue(items["v1"]["author_returned"])
        self.assertFalse(items["v2"]["author_returned"])

    def test_feed_one_drop_is_not_returning(self):
        c, _ = client(self, {**BASE, "cafe_beans": [{"user_id": "u-a", "cafe_id": "c1", "drop_count": 1}]})
        self.assertFalse(c.get("/api/v1/community/feed").json()["items"][0]["author_returned"])

    def test_feed_returning_is_per_cafe(self):
        c, _ = client(self, {**BASE, "cafe_beans": [{"user_id": "u-a", "cafe_id": "c-other", "drop_count": 5}]})
        self.assertFalse(c.get("/api/v1/community/feed").json()["items"][0]["author_returned"])

    def test_feed_survives_a_failed_returning_lookup(self):
        c, _ = client(self, BASE)
        real = Q.execute
        def boom(q):
            if q.table == "cafe_beans":
                raise RuntimeError("db down")
            return real(q)
        with mock.patch.object(Q, "execute", boom), self.assertLogs(community_api.logger, "WARNING"):
            r = c.get("/api/v1/community/feed")
        self.assertEqual(r.status_code, 200)
        self.assertFalse(r.json()["items"][0]["author_returned"])

    def test_feed_next_cursor_none_on_last_page(self):
        c, _ = client(self, {**BASE, "cafe_visits": [log(1), log(2)]})
        r = c.get("/api/v1/community/feed?page_size=2")
        self.assertIsNone(r.json()["next_cursor"])
        self.assertEqual(len(r.json()["items"]), 2)

    def test_feed_next_cursor_set_and_extra_row_dropped(self):
        c, _ = client(self, {**BASE, "cafe_visits": [log(1), log(2, id=VID), log(3)]})
        r = c.get("/api/v1/community/feed?page_size=2").json()
        self.assertEqual(len(r["items"]), 2)
        self.assertEqual(community_api.decode_cursor(r["next_cursor"])[1], VID)


if __name__ == "__main__":
    unittest.main()
