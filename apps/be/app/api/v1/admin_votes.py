"""Admin-only downvote history and per-voter stats. Reasons and counts never leave this router."""
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from app.api.deps import require_admin_role
from app.database.supabase import get_supabase_client

router = APIRouter(prefix="/admin/downvotes", dependencies=[Depends(require_admin_role)])


def with_usernames(db, rows, key):
    ids = list({r[key] for r in rows})
    names = {}
    if ids:
        names = {u["id"]: u.get("username") for u in db.table("users").select("id, username").in_("id", ids).execute().data or []}
    return [{**r, "username": names.get(r[key])} for r in rows]


@router.get("")
def downvotes(page: int = Query(1, ge=1), voter_id: Optional[UUID] = None, db=Depends(get_supabase_client)):
    q = db.table("visit_downvotes").select("*")
    if voter_id:
        q = q.eq("user_id", str(voter_id))
    rows = q.order("created_at", desc=True).range((page-1)*50, page*50-1).execute().data or []
    visit_ids = list({r["visit_id"] for r in rows})
    cafes = {}
    if visit_ids:
        cafes = {v["id"]: v.get("cafe_id") for v in db.table("cafe_visits").select("id, cafe_id").in_("id", visit_ids).execute().data or []}
    return [{**r, "cafe_id": cafes.get(r["visit_id"])} for r in with_usernames(db, rows, "user_id")]


@router.get("/voters")
def voters(page: int = Query(1, ge=1), db=Depends(get_supabase_client)):
    rows = db.table("downvote_voter_stats").select("*").order("last_30d", desc=True).range((page-1)*50, page*50-1).execute().data or []
    return with_usernames(db, rows, "voter_id")
