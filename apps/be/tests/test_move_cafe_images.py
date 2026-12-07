"""scripts/move_cafe_images.py without network or Storage."""
import importlib.util
import os
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "move_cafe_images.py"
spec = importlib.util.spec_from_file_location("move_cafe_images", SCRIPT)
move = importlib.util.module_from_spec(spec)
spec.loader.exec_module(move)
move.PAUSE_SECONDS = 0

UID = "38799577-75a2-439d-b59f-1349a05c0397"
UUID_RE = r"[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}"


def url(name, host="https://x.supabase.co"):
    return f"{host}/storage/v1/object/public/cafe-images/{name}"


class FakeDb:
    """Rows live in dicts; every query returns the current rows, updates write back."""

    def __init__(self, visits, cafes, after_rewrite=None):
        self.visits, self.cafes, self.log = visits, cafes, []
        self.after_rewrite = after_rewrite
        self.storage = Mock()
        self.storage.from_.return_value.copy.side_effect = lambda a, b: self.log.append(("copy", a, b))
        self.storage.from_.return_value.remove.side_effect = self.remove
        self.keep = set()  # names remove() silently fails to delete

    def remove(self, names):
        self.log.append(("remove", list(names)))
        return [{"name": n} for n in names if n not in self.keep]

    def rpc(self, name, params):
        self.log.append(("rpc", name, params))
        return SimpleNamespace(execute=lambda: SimpleNamespace(data=True))

    def table(self, table):
        rows = self.visits if table == "cafe_visits" else self.cafes
        q = Mock()
        for method in ("select", "order", "like", "range"):
            getattr(q, method).return_value = q
        q.not_.is_.return_value = q
        q.execute.return_value = SimpleNamespace(data=[{"id": k, **v} for k, v in rows.items()])

        def update(values):
            def eq(_, row_id):
                self.log.append(("update", table, row_id))
                rows[row_id].update(values)
                if self.after_rewrite:
                    self.after_rewrite(self)
                return SimpleNamespace(execute=lambda: None)
            return SimpleNamespace(eq=eq)
        q.update.side_effect = update
        return q


class MoveCafeImagesTests(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.mapping_path = Path(self.dir.name) / "m.json"
        self.backup_path = Path(self.dir.name) / "m.backup.json"

    def tearDown(self):
        self.dir.cleanup()

    def test_legacy_names_are_any_folder(self):
        self.assertTrue(move.is_legacy(f"{UID}/1_a.jpeg"))
        self.assertTrue(move.is_legacy(f"migrated/{UID}/1_a.png"))
        self.assertFalse(move.is_legacy("0b5e9f0e-1d1c-4b7e-9a51-1f2e3d4c5b6a.jpg"))

    def test_new_name_is_random_root_and_keeps_extension(self):
        name = move.new_name(f"{UID}/1789330676933_28eg4g.JPEG")
        self.assertRegex(name, rf"^{UUID_RE}\.jpeg$")
        self.assertNotIn(UID, name)
        self.assertNotEqual(name, move.new_name(f"{UID}/1789330676933_28eg4g.JPEG"))
        self.assertRegex(move.new_name(f"{UID}/noext"), rf"^{UUID_RE}$")
        self.assertRegex(move.new_name("a.b/c"), rf"^{UUID_RE}$")  # dot in folder is not an extension
        self.assertRegex(move.new_name(f"{UID}/x.jpé"), rf"^{UUID_RE}$")  # non-ASCII extension dropped

    def test_rewrite_keys_on_object_name_and_keeps_host_and_query(self):
        name_map = {f"{UID}/a.jpg": "n.jpg"}
        other_host = url(f"{UID}/a.jpg", "https://cdn.example.com")
        self.assertEqual(move.rewrite_url(other_host, name_map), url("n.jpg", "https://cdn.example.com"))
        self.assertEqual(move.rewrite_photo_urls([url(f"{UID}/a.jpg") + "?"], name_map), [url("n.jpg") + "?"])
        self.assertEqual(move.rewrite_url(url(f"{UID}%2Fa.jpg"), name_map), url("n.jpg"))  # percent-encoded
        keep = [url(f"{UID}/a.jpg.bak"), None, "https://maps.google.com/p.jpg"]
        self.assertIsNone(move.rewrite_photo_urls(keep, name_map))
        self.assertIsNone(move.rewrite_photo_urls(None, name_map))
        self.assertIsNone(move.rewrite_photo_urls([url("n.jpg")], name_map))  # re-running is a no-op

    def test_unparseable_cafe_images_urls_are_reported(self):
        signed = "https://x.supabase.co/storage/v1/object/sign/cafe-images/a.jpg?token=t"
        bad = move.unparseable_urls([{"photo_urls": [url("ok.jpg"), signed]}], [{"main_image": url("")}])
        self.assertEqual(bad, [signed, url("")])

    def test_unparseable_url_aborts_before_any_write(self):
        db = FakeDb({1: {"photo_urls": ["https://x/storage/v1/render/image/public/cafe-images/u/a.jpg"]}}, {})
        mapping = {"u/a.jpg": {"new": "n.jpg", "owner": "u", "copied": False}}
        with self.assertRaises(SystemExit):
            move.run(db, mapping, {"u/a.jpg"}, self.mapping_path, self.backup_path)
        self.assertEqual(db.log, [])
        self.assertFalse(self.mapping_path.exists())

    def test_copy_then_rewrite_then_delete(self):
        db = FakeDb({1: {"photo_urls": [url("u/a.jpg"), url("keep.jpg")]}}, {7: {"main_image": url("u/a.jpg") + "?"}})
        mapping = {"u/a.jpg": {"new": "n.jpg", "owner": "u", "copied": False}}
        move.run(db, mapping, {"u/a.jpg"}, self.mapping_path, self.backup_path)
        kinds = [entry[0] for entry in db.log]
        self.assertEqual(kinds, ["copy", "rpc", "update", "update", "remove"])
        self.assertEqual(db.log[1], ("rpc", "set_cafe_image_owner", {"object_name": "n.jpg", "new_owner": "u"}))
        self.assertEqual(db.visits[1]["photo_urls"], [url("n.jpg"), url("keep.jpg")])
        self.assertEqual(db.cafes[7]["main_image"], url("n.jpg") + "?")
        backup = move.load_json(self.backup_path, None)
        self.assertEqual(backup, {"cafe_visits": {"1": [url("u/a.jpg"), url("keep.jpg")]}, "cafes": {"7": url("u/a.jpg") + "?"}})
        for path in (self.mapping_path, self.backup_path):
            self.assertEqual(os.stat(path).st_mode & 0o777, 0o600)

    def test_no_delete_when_an_old_name_is_still_referenced(self):
        def edit_back(db):  # e.g. an admin save with a stale gallery right after the rewrite
            db.cafes[8] = {"main_image": url("u/a.jpg")}
            db.after_rewrite = None
        db = FakeDb({1: {"photo_urls": [url("u/a.jpg")]}}, {}, after_rewrite=edit_back)
        mapping = {"u/a.jpg": {"new": "n.jpg", "owner": "u", "copied": False}}
        with self.assertRaises(SystemExit):
            move.run(db, mapping, {"u/a.jpg"}, self.mapping_path, self.backup_path)
        self.assertNotIn("remove", [entry[0] for entry in db.log])
        # Re-running rewrites the straggler, then deletes; the copy is reused, not repeated.
        db.log.clear()
        move.run(db, move.load_json(self.mapping_path, None), {"u/a.jpg"}, self.mapping_path, self.backup_path)
        self.assertEqual([entry[0] for entry in db.log], ["update", "remove"])
        self.assertEqual(db.cafes[8]["main_image"], url("n.jpg"))

    def test_resume_reuses_existing_copy_and_skips_vanished_objects(self):
        db = FakeDb({}, {})
        db.storage.from_.return_value.copy.side_effect = RuntimeError("Duplicate")  # copied before a crash
        mapping = {
            "u/a.jpg": {"new": "n.jpg", "owner": "u", "copied": False},
            "u/gone.jpg": {"new": "g.jpg", "owner": "u", "copied": False},  # deleted by its user meanwhile
        }
        move.run(db, mapping, {"u/a.jpg"}, self.mapping_path, self.backup_path)
        saved = move.load_json(self.mapping_path, None)
        self.assertTrue(saved["u/a.jpg"]["copied"])
        self.assertFalse(saved["u/gone.jpg"]["copied"])
        self.assertEqual(db.log[-1], ("remove", ["u/a.jpg"]))

    def test_rerun_after_crash_between_copy_and_rewrite_does_not_copy_again(self):
        db = FakeDb({1: {"photo_urls": [url("u/a.jpg")]}}, {})
        mapping = {"u/a.jpg": {"new": "n.jpg", "owner": "u", "copied": True}}  # saved right after the copy
        move.run(db, mapping, {"u/a.jpg"}, self.mapping_path, self.backup_path)
        self.assertEqual([entry[0] for entry in db.log], ["update", "remove"])
        self.assertEqual(db.visits[1]["photo_urls"], [url("n.jpg")])

    def test_names_remove_did_not_delete_are_reported_and_fail_the_run(self):
        db = FakeDb({1: {"photo_urls": [url("u/a.jpg"), url("u/b.jpg")]}}, {})
        db.keep = {"u/b.jpg"}
        mapping = {
            "u/a.jpg": {"new": "n.jpg", "owner": "u", "copied": True},
            "u/b.jpg": {"new": "m.jpg", "owner": "u", "copied": True},
        }
        self.assertEqual(move.delete_old(db, mapping, {"u/a.jpg", "u/b.jpg"}), 1)
        with self.assertRaises(SystemExit) as raised:
            move.run(db, mapping, {"u/a.jpg", "u/b.jpg"}, self.mapping_path, self.backup_path)
        self.assertIn("1 old objects were not deleted", str(raised.exception.code))

    def test_missing_copy_stops_before_rewrite(self):
        db = FakeDb({1: {"photo_urls": [url("u/a.jpg")]}}, {})
        db.rpc = lambda name, params: SimpleNamespace(execute=lambda: SimpleNamespace(data=None))
        db.storage.from_.return_value.copy.side_effect = RuntimeError("storage down")
        mapping = {"u/a.jpg": {"new": "n.jpg", "owner": "u", "copied": False}}
        with self.assertRaises(RuntimeError):
            move.run(db, mapping, {"u/a.jpg"}, self.mapping_path, self.backup_path)
        self.assertEqual(db.visits[1]["photo_urls"], [url("u/a.jpg")])
        self.assertEqual(move.load_json(self.mapping_path, None)["u/a.jpg"]["new"], "n.jpg")


if __name__ == "__main__":
    unittest.main()
