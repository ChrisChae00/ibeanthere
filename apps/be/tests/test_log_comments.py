"""Feed comments: who may comment, delete and like, and what an anonymous log never says."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient

from app.database.supabase import get_supabase_client
from app.main import app
from app.api.v1.community import decode_cursor, encode_cursor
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
        self.assertIsNone(item["author_display_name"])
        self.assertNotIn("user_id", item)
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

    def test_queries_are_scoped(self):
        # The fakes do not filter on eq, so a dropped scope filter would pass every other test.
        c, db = vclient(self, TABLES)
        c.get(LIST_URL)
        self.assertIn(("eq", "visit_id", VID), db.queries_on("visit_comments")[0].filters)
        likes = db.queries_on("visit_comment_likes")[0].filters
        self.assertIn(("eq", "user_id", ME), likes)

        c, db = vclient(self, {**TABLES, "visit_comments": [comment(user_id=ME)]})
        c.delete(DEL_URL)
        self.assertIn(("eq", "id", CID), ops(db, "visit_comments")[0].filters)

        c, db = vclient(self, TABLES)
        c.delete(LIKE_URL)
        f = ops(db, "visit_comment_likes")[0].filters
        self.assertIn(("eq", "user_id", ME), f)
        self.assertIn(("eq", "comment_id", CID), f)

    def test_pagination_cursor(self):
        rows = [comment(id=f"99999999-8888-7777-6666-00000000000{i}", created_at=f"2026-12-0{i + 1}T10:00:00+00:00")
                for i in range(3)]
        c, db = vclient(self, {**TABLES, "visit_comments": rows})
        r = c.get(f"{LIST_URL}?page_size=2").json()
        self.assertEqual(len(r["items"]), 2)
        ts, cid = decode_cursor(r["next_cursor"])
        self.assertEqual(cid, rows[1]["id"])

        c, db = vclient(self, {**TABLES, "visit_comments": rows[:1]})
        r = c.get(f"{LIST_URL}?cursor={encode_cursor(ts, cid)}").json()
        self.assertIsNone(r["next_cursor"])
        expr = [x for x in db.queries_on("visit_comments")[0].filters if x[0] == "or"][0][1]
        self.assertIn(f'created_at.gt."{ts}"', expr)
        self.assertIn(f"id.gt.{cid}", expr)
        self.assertEqual(c.get(f"{LIST_URL}?cursor=garbage").status_code, 400)

    def test_viewer_flags(self):
        c, _ = vclient(self, {**TABLES, "visit_comment_likes": [{"user_id": ME, "comment_id": CID}]})
        item = c.get(LIST_URL).json()["items"][0]
        self.assertTrue(item["my_liked"])
        self.assertFalse(item["is_mine"])

        c, _ = vclient(self, {**TABLES, "cafe_visits": [log(1, id=VID, user_id=ME)]})
        self.assertTrue(c.get(LIST_URL).json()["items"][0]["can_delete"])

        c, _ = vclient(self, TABLES, user=None)
        item = c.get(LIST_URL).json()["items"][0]
        self.assertFalse(item["can_delete"] or item["is_mine"] or item["my_liked"])

    def test_like_on_blocked_commenter_is_404(self):
        c, db = vclient(self, {**TABLES, "user_blacklist": [{"user_id": "u-b"}]})
        self.assertEqual(c.put(LIKE_URL).status_code, 404)
        self.assertEqual(ops(db, "visit_comment_likes"), [])

    def test_anonymous_author_post_hides_identity(self):
        tables = {**TABLES, "cafe_visits": [log(1, id=VID, user_id=ME, anonymous=True)]}
        c, _ = vclient(self, tables)
        item = c.post(LIST_URL, json={"body": "thanks"}).json()
        self.assertIsNone(item["author_display_name"])
        self.assertIsNone(item["author_username"])
        self.assertTrue(item["is_log_author"] and item["is_mine"])

    def test_delete_after_log_is_gone(self):
        c, _ = vclient(self, {**TABLES, "cafe_visits": [], "visit_comments": [comment(user_id=ME)]})
        self.assertEqual(c.delete(DEL_URL).status_code, 204)
        c, _ = vclient(self, {**TABLES, "cafe_visits": []})
        self.assertEqual(c.delete(DEL_URL).status_code, 403)


if __name__ == "__main__":
    unittest.main()
