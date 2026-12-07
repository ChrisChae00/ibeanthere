"""Give every folder-style cafe-images object ({user_id}/x.jpg, migrated/{user_id}/x.jpg) a random
bucket-root name and rewrite the URLs in cafe_visits.photo_urls and cafes.main_image.
Folder names are user ids, so the old URLs let anyone link an anonymous log to its author.

Needs migration 029. Dry-run by default (no writes); pass --apply to run.
Run from apps/be:  .venv/bin/python scripts/move_cafe_images.py [--apply] [--mapping PATH]

Copy, rewrite, then delete, so no photo is ever broken:
 1. back up affected rows, 2. copy each object to its new name and restore its owner,
 3. rewrite stored URLs, 4. verify no row still names an old object, 5. delete the old objects.
Re-running at any point converges: the mapping file keeps each planned name, and an old object
is deleted only once its copy exists and verification shows no row still references it
(enforced in run(), not delete_old).
"""
import argparse
import json
import os
import sys
import time
import uuid
from pathlib import Path
from urllib.parse import unquote

BUCKET = "cafe-images"
MARKER = f"/object/public/{BUCKET}/"
DEFAULT_MAPPING = Path(__file__).resolve().parent / "out" / "cafe_images_moves.json"
BATCH = 20
PAUSE_SECONDS = 0.5
PAGE = 1000


class Unparseable(Exception):
    pass


def is_legacy(name: str) -> bool:
    return "/" in name


def new_name(old: str) -> str:
    _, dot, ext = old.rsplit("/", 1)[-1].rpartition(".")
    ext = ext.lower()
    ok = dot and ext.isascii() and ext.isalnum() and len(ext) <= 5
    return f"{uuid.uuid4()}.{ext}" if ok else str(uuid.uuid4())


def object_name(url):
    """Object name in a stored cafe-images URL, None for other URLs. Raises Unparseable."""
    if not isinstance(url, str) or BUCKET not in url:
        return None
    if MARKER not in url:
        raise Unparseable(url)
    name = unquote(url.split(MARKER, 1)[1].partition("?")[0])
    if not name:
        raise Unparseable(url)
    return name


def rewrite_url(url, name_map: dict):
    # Must match the name extraction in detach_cafe_images (029). The row's own host and any "?..." suffix are kept.
    new = name_map.get(object_name(url))
    if not new:
        return url
    prefix, rest = url.split(MARKER, 1)
    _, sep, query = rest.partition("?")
    return f"{prefix}{MARKER}{new}{sep}{query}"


def rewrite_photo_urls(urls, name_map: dict):
    """Return the rewritten list, or None when nothing changes."""
    if not isinstance(urls, list):
        return None
    new = [rewrite_url(u, name_map) for u in urls]
    return new if new != urls else None


def load_json(path: Path, default):
    return json.loads(path.read_text()) if path.exists() else default


def save_json(path: Path, data) -> None:
    # Owner-only, written then renamed so a crash never leaves a half-written file.
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as f:
        json.dump(data, f, indent=1, sort_keys=True)
    os.chmod(tmp, 0o600)
    os.replace(tmp, path)


def fetch_all(query_factory):
    rows, start = [], 0
    while True:
        page = query_factory().range(start, start + PAGE - 1).execute().data or []
        rows += page
        if len(page) < PAGE:
            return rows
        start += PAGE


def fetch_rows(db):
    visits = fetch_all(lambda: db.table("cafe_visits").select("id, photo_urls").not_.is_("photo_urls", "null").order("id"))
    cafes = fetch_all(lambda: db.table("cafes").select("id, main_image").like("main_image", f"%{BUCKET}%").order("id"))
    return visits, cafes


def stored_urls(visits, cafes):
    for v in visits:
        yield from (v["photo_urls"] if isinstance(v["photo_urls"], list) else [])
    for c in cafes:
        yield c["main_image"]


def unparseable_urls(visits, cafes) -> list:
    bad = []
    for url in stored_urls(visits, cafes):
        try:
            object_name(url)
        except Unparseable:
            bad.append(url)
    return bad


def referenced_names(visits, cafes) -> set:
    return {n for u in stored_urls(visits, cafes) if (n := object_name(u))}


def plan_updates(visits, cafes, name_map: dict):
    visit_updates = [(v["id"], {"photo_urls": new}) for v in visits
                     if (new := rewrite_photo_urls(v["photo_urls"], name_map)) is not None]
    cafe_updates = [(c["id"], {"main_image": new}) for c in cafes
                    if (new := rewrite_url(c["main_image"], name_map)) != c["main_image"]]
    return visit_updates, cafe_updates


def backup_rows(path: Path, visits, cafes, visit_updates, cafe_updates) -> None:
    # Keep the first value seen per row, so a re-run never overwrites the original with a rewritten one.
    backup = load_json(path, {"cafe_visits": {}, "cafes": {}})
    changed_visits = {row_id for row_id, _ in visit_updates}
    changed_cafes = {row_id for row_id, _ in cafe_updates}
    for v in visits:
        if v["id"] in changed_visits:
            backup["cafe_visits"].setdefault(str(v["id"]), v["photo_urls"])
    for c in cafes:
        if c["id"] in changed_cafes:
            backup["cafes"].setdefault(str(c["id"]), c["main_image"])
    save_json(path, backup)


def copy_objects(db, mapping: dict, listed: set, path: Path) -> None:
    pending = [(old, e) for old, e in mapping.items() if not e.get("copied") and old in listed]
    for i, (old, e) in enumerate(pending, 1):
        try:
            db.storage.from_(BUCKET).copy(old, e["new"])
            copy_error = None
        except Exception as error:  # a crash after a copy leaves it in place; reuse it below
            copy_error = error
        exists = db.rpc("set_cafe_image_owner", {"object_name": e["new"], "new_owner": e["owner"]}).execute().data
        if not exists:
            raise RuntimeError(f"copy of {old} to {e['new']} not found") from copy_error
        e["copied"] = True
        save_json(path, mapping)
        if i % BATCH == 0:
            print(f"copied {i}/{len(pending)}")
            time.sleep(PAUSE_SECONDS)


def apply_updates(db, table: str, updates) -> None:
    for i, (row_id, values) in enumerate(updates, 1):
        db.table(table).update(values).eq("id", row_id).execute()
        if i % BATCH == 0:
            time.sleep(PAUSE_SECONDS)


def delete_old(db, mapping: dict, listed: set) -> int:
    # Only copied objects: one whose copy failed keeps serving its old URL.
    old = [name for name, e in mapping.items() if e.get("copied") and name in listed]
    deleted = 0
    for i in range(0, len(old), 100):
        batch = old[i:i + 100]
        # remove() answers with the objects it actually deleted; a name missing from it was not removed.
        removed = {o.get("name") for o in db.storage.from_(BUCKET).remove(batch) or []}
        missing = [name for name in batch if name not in removed]
        if missing:
            print(f"not removed ({len(missing)}): {missing}")
        deleted += len(batch) - len(missing)
        time.sleep(PAUSE_SECONDS)
    return deleted


def run(db, mapping: dict, listed: set, mapping_path: Path, backup_path: Path) -> None:
    visits, cafes = fetch_rows(db)
    bad = unparseable_urls(visits, cafes)
    if bad:
        raise SystemExit(f"refusing to run: {len(bad)} cafe-images URLs cannot be parsed: {bad[:10]}")
    name_map = {old: e["new"] for old, e in mapping.items()}
    backup_rows(backup_path, visits, cafes, *plan_updates(visits, cafes, name_map))
    save_json(mapping_path, mapping)

    copy_objects(db, mapping, listed, mapping_path)

    # Re-read rows so edits made during the copies are not overwritten with stale arrays.
    visits, cafes = fetch_rows(db)
    name_map = {old: e["new"] for old, e in mapping.items() if e.get("copied")}
    visit_updates, cafe_updates = plan_updates(visits, cafes, name_map)
    backup_rows(backup_path, visits, cafes, visit_updates, cafe_updates)
    apply_updates(db, "cafe_visits", visit_updates)
    apply_updates(db, "cafes", cafe_updates)

    visits, cafes = fetch_rows(db)
    still = referenced_names(visits, cafes) & set(name_map)
    if still or unparseable_urls(visits, cafes):
        raise SystemExit(f"verification failed, nothing deleted; re-run to retry. Old names still referenced: {sorted(still)[:10]}")
    to_delete = sum(1 for name, e in mapping.items() if e.get("copied") and name in listed)
    deleted = delete_old(db, mapping, listed)
    print(f"done: {len(name_map)} copied, {len(visit_updates)} logs and {len(cafe_updates)} cafes rewritten, {deleted} old objects deleted")
    if deleted < to_delete:
        raise SystemExit(f"{to_delete - deleted} old objects were not deleted; re-run to retry")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--apply", action="store_true", help="copy, rewrite and delete (default: dry-run)")
    parser.add_argument("--mapping", type=Path, default=DEFAULT_MAPPING, help=f"plan file (default {DEFAULT_MAPPING}); the row backup goes next to it")
    args = parser.parse_args()
    backup_path = args.mapping.with_name(args.mapping.stem + ".backup.json")

    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
    from app.database.supabase import supabase as db

    mapping = load_json(args.mapping, {})
    objects = fetch_all(lambda: db.rpc("cafe_images_to_move", {}))
    listed = {o["name"] for o in objects}
    for o in objects:
        mapping.setdefault(o["name"], {"new": new_name(o["name"]), "owner": o["new_owner"], "copied": False})
    visits, cafes = fetch_rows(db)
    bad = unparseable_urls(visits, cafes)
    referenced = set() if bad else referenced_names(visits, cafes)
    visit_updates, cafe_updates = ([], []) if bad else plan_updates(visits, cafes, {old: e["new"] for old, e in mapping.items()})

    print(f"legacy objects in bucket: {len(objects)}")
    print(f"  with NULL owner_id: {sum(o['owner_id'] is None for o in objects)}")
    print(f"  NULL owner_id and no user folder (stay ownerless): {sum(o['new_owner'] is None for o in objects)}")
    print(f"  referenced by no row (copied and deleted anyway): {len(listed - referenced)}")
    print(f"copies pending (incl. resumed): {sum(not e.get('copied') and old in listed for old, e in mapping.items())}")
    print(f"old objects to delete after verification: {len(listed)}")
    print(f"cafe_visits rows to rewrite: {len(visit_updates)}")
    print(f"cafes rows to rewrite: {len(cafe_updates)}")
    print(f"unparseable cafe-images URLs (must be 0 for --apply): {len(bad)}")
    for url in bad[:10]:
        print(f"  {url}")
    for old in sorted(listed)[:5]:
        print(f"  {old} -> {mapping[old]['new']} (owner {mapping[old]['owner']})")

    if not args.apply:
        print("dry-run: nothing written. Re-run with --apply.")
        return 0
    run(db, mapping, listed, args.mapping, backup_path)
    return 0


if __name__ == "__main__":
    sys.exit(main())
