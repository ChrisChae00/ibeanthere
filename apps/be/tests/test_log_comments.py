"""Feed comments: who may comment, delete and like, and what an anonymous log never says."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient

from app.database.supabase import get_supabase_client
from app.main import app
from tests.test_community_feed import BASE, ME, VID, log
from tests.test_log_votes import UDB, ops, vclient

CID = "99999999-8888-7777-6666-555555555555"
LIST_URL = f"/api/v1/community/visits/{VID}/comments"
DEL_URL = f"/api/v1/community/comments/{CID}"
LIKE_URL = f"{DEL_URL}/like"


def comment(**kw):
    row = {"id": CID, "visit_id": VID, "user_id": "u-b", "body": "hi", "like_count": 1,
           "created_at": "2026-12-02T10:00:00+00:00"}
    row.update(kw)
    return row


USERS = BASE["users"] + [
    {"id": "u-b", "username": "bo", "display_name": "Bo", "avatar_url": None},
    {"id": ME, "username": "me", "display_name": "Me", "avatar_url": None},
]
TABLES = {**BASE, "users": USERS, "cafe_visits": [log(1, id=VID)], "visit_comments": [comment()]}


class CommentTests(unittest.TestCase):
    def test_writes_require_login(self):
        db = UDB(TABLES)
        app.dependency_overrides[get_supabase_client] = lambda: db
        self.addCleanup(app.dependency_overrides.clear)
        c = TestClient(app)
        self.assertIn(c.post(LIST_URL, json={"body": "x"}).status_code, (401, 403))
        self.assertIn(c.delete(DEL_URL).status_code, (401, 403))
        self.assertIn(c.put(LIKE_URL).status_code, (401, 403))
        self.assertEqual([q for q in db.queries if q.op != "select"], [])

    def test_list_uses_feed_filters_and_oldest_first(self):
        c, db = vclient(self, TABLES)
        r = c.get(LIST_URL)
        self.assertEqual(r.status_code, 200)
        f = db.queries_on("cafe_visits")[0].filters
        self.assertIn(("eq", "is_public", True), f)
        self.assertIn(("eq", "has_content", True), f)
        self.assertEqual([x for x in db.queries_on("visit_comments")[0].filters if x[0] == "order"],
                         [("order", "created_at", False), ("order", "id", False)])
        item = r.json()["items"][0]
        self.assertEqual((item["author_username"], item["is_log_author"], item["can_delete"]), ("bo", False, False))

    def test_invisible_log_is_404(self):
        c, db = vclient(self, {**TABLES, "cafe_visits": []})
        self.assertEqual(c.get(LIST_URL).status_code, 404)
        self.assertEqual(c.post(LIST_URL, json={"body": "x"}).status_code, 404)
        self.assertEqual(ops(db, "visit_comments"), [])

    def test_blocked_author_log_is_404(self):
        c, _ = vclient(self, {**TABLES, "user_blacklist": [{"user_id": "u-a"}]})
        self.assertEqual(c.get(LIST_URL).status_code, 404)

    def test_blocked_commenters_are_filtered(self):
        c, db = vclient(self, {**TABLES, "user_blacklist": [{"user_id": "u-x"}]})
        c.get(LIST_URL)
        self.assertIn(("not.in", "user_id", ("u-x",)), db.queries_on("visit_comments")[0].filters)

    def test_blocked_caller_cannot_post(self):
        c, db = vclient(self, {**TABLES, "user_blacklist": [{"user_id": ME}]})
        self.assertEqual(c.post(LIST_URL, json={"body": "x"}).status_code, 403)
        self.assertEqual(ops(db, "visit_comments"), [])

    def test_body_is_trimmed_and_bounded(self):
        c, db = vclient(self, TABLES)
        self.assertEqual(c.post(LIST_URL, json={"body": "   "}).status_code, 422)
        self.assertEqual(c.post(LIST_URL, json={"body": "x" * 501}).status_code, 422)
        r = c.post(LIST_URL, json={"body": "  ok  "})
        self.assertEqual(r.status_code, 201)
        self.assertEqual(ops(db, "visit_comments")[0].payload, {"visit_id": VID, "user_id": ME, "body": "ok"})

    def test_can_comment_on_own_log(self):
        c, _ = vclient(self, {**TABLES, "cafe_visits": [log(1, id=VID, user_id=ME)]})
        self.assertEqual(c.post(LIST_URL, json={"body": "thanks"}).status_code, 201)

    def test_anonymous_log_author_stays_anonymous(self):
        tables = {**TABLES, "cafe_visits": [log(1, id=VID, anonymous=True)],
                  "visit_comments": [comment(user_id="u-a")]}
        c, _ = vclient(self, tables)
        item = c.get(LIST_URL).json()["items"][0]
        self.assertEqual(item["author_display_name"], "Anonymous")
        self.assertIsNone(item["author_username"])
        self.assertIsNone(item["author_avatar_url"])
        self.assertTrue(item["is_log_author"])

    def test_delete_by_commenter_or_log_author_only(self):
        c, db = vclient(self, {**TABLES, "visit_comments": [comment(user_id=ME)]})
        self.assertEqual(c.delete(DEL_URL).status_code, 204)
        self.assertEqual([q.op for q in ops(db, "visit_comments")], ["delete"])

        c, db = vclient(self, {**TABLES, "cafe_visits": [log(1, id=VID, user_id=ME)]})
        self.assertEqual(c.delete(DEL_URL).status_code, 204)

        c, db = vclient(self, TABLES)
        self.assertEqual(c.delete(DEL_URL).status_code, 403)
        self.assertEqual(ops(db, "visit_comments"), [])

    def test_delete_missing_is_404(self):
        c, _ = vclient(self, {**TABLES, "visit_comments": []})
        self.assertEqual(c.delete(DEL_URL).status_code, 404)
        self.assertEqual(c.delete("/api/v1/community/comments/not-a-uuid").status_code, 404)

    def test_like_reads_count_back(self):
        c, db = vclient(self, TABLES)
        r = c.put(LIKE_URL)
        self.assertEqual(r.json(), {"like_count": 1, "liked": True})
        self.assertEqual([q.op for q in ops(db, "visit_comment_likes")], ["upsert"])
        r = c.delete(LIKE_URL)
        self.assertEqual(r.json(), {"like_count": 1, "liked": False})

    def test_like_on_hidden_log_is_404(self):
        c, db = vclient(self, {**TABLES, "cafe_visits": []})
        self.assertEqual(c.put(LIKE_URL).status_code, 404)
        self.assertEqual(ops(db, "visit_comment_likes"), [])

    def test_feed_carries_comment_count(self):
        c, _ = vclient(self, {**TABLES, "cafe_visits": [log(1, comment_count=3)]})
        self.assertEqual(c.get("/api/v1/community/feed").json()["items"][0]["comment_count"], 3)


if __name__ == "__main__":
    unittest.main()
