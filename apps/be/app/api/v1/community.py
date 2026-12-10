import base64
import json
import logging
import uuid
from datetime import datetime, timedelta, timezone
from typing import List, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, status, Query, Request
from supabase import Client
from app.api.deps import get_supabase_client, get_current_user, get_optional_user
from app.core.rate_limit import limiter
from app.api.v1.visits import _as_tag_list
from app.services.coffee_logs import LOG_COLUMNS, blocked_user_ids, feed_logs, with_bean
from app.services import badges as badges_service
from app.models.social import (
    VoteRequest,
    VoteResponse,
    CommentCreate,
    CommentLikeResponse,
    CommentListResponse,
    LogComment,
    BadgeResponse,
    BadgeInfo,
    BADGE_DEFINITIONS,
    FeedLog,
    FeedResponse,
    TrustedUserResponse
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/community", tags=["community"])


# =========================================================
# Votes API
# =========================================================

# Bean drops at one cafe that make the author a returning customer there.
RETURN_DROPS = 2

def _feed_log(supabase: Client, visit_id: str, blocked: Optional[list] = None) -> dict:
    """The log row if the feed would show it, else 404."""
    try:
        uuid.UUID(visit_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Log not found") from None
    rows = feed_logs(supabase.table("cafe_visits").select("id, user_id, upvote_count, anonymous")) \
        .eq("id", visit_id).limit(1).execute().data or []
    if blocked is None:
        blocked = blocked_user_ids(supabase)
    if not rows or rows[0]["user_id"] in blocked:
        raise HTTPException(status_code=404, detail="Log not found")
    return rows[0]


def _visible_log(supabase: Client, visit_id: str, user_id: str) -> None:
    """404 unless the log is one the feed would show; 400 on your own."""
    if _feed_log(supabase, visit_id)["user_id"] == user_id:
        raise HTTPException(status_code=400, detail="Cannot vote on your own log")


def _retract_downvote(supabase: Client, visit_id: str, user_id: str) -> None:
    # Retract, never delete: the reason stays for admin tracking.
    now = datetime.now(timezone.utc).isoformat()
    supabase.table("visit_downvotes").update({"retracted_at": now, "updated_at": now}) \
        .eq("user_id", user_id).eq("visit_id", visit_id).is_("retracted_at", "null").execute()


@router.put("/visits/{visit_id}/vote", response_model=VoteResponse)
async def put_vote(
    visit_id: str,
    body: VoteRequest,
    current_user=Depends(get_current_user),
    supabase: Client = Depends(get_supabase_client),
):
    """Upvote or downvote a visible log. One vote per user per log; switching swaps it."""
    step = "check log"
    try:
        _visible_log(supabase, visit_id, current_user.id)
        # Write the new vote first, then remove the old one, so a failure never leaves no vote at all.
        step = "write new vote"
        if body.vote == "up":
            supabase.table("visit_likes").upsert(
                {"user_id": current_user.id, "visit_id": visit_id},
                on_conflict="user_id,visit_id", ignore_duplicates=True,
            ).execute()
            step = "retract old downvote"
            _retract_downvote(supabase, visit_id, current_user.id)
        else:
            now = datetime.now(timezone.utc).isoformat()
            supabase.table("visit_downvotes").upsert({
                "user_id": current_user.id, "visit_id": visit_id, "reason": body.reason,
                "comment": (body.comment or "").strip() or None,
                "retracted_at": None, "updated_at": now,
            }, on_conflict="user_id,visit_id").execute()
            step = "delete old upvote"
            supabase.table("visit_likes").delete().eq("user_id", current_user.id).eq("visit_id", visit_id).execute()
        # The trigger owns the count, so read it back.
        step = "read count"
        row = supabase.table("cafe_visits").select("upvote_count").eq("id", visit_id).limit(1).execute().data or []
        if not row:
            raise HTTPException(status_code=404, detail="Log not found")
        return VoteResponse(upvote_count=row[0]["upvote_count"], my_vote=body.vote)
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("Error saving vote at step %s (visit_id=%s user_id=%s)", step, visit_id, current_user.id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="An unexpected error occurred. Please try again."
        ) from e


@router.delete("/visits/{visit_id}/vote", status_code=status.HTTP_204_NO_CONTENT)
async def delete_vote(
    visit_id: str,
    current_user=Depends(get_current_user),
    supabase: Client = Depends(get_supabase_client),
):
    """Clear my vote. Fine if there is none."""
    try:
        uuid.UUID(visit_id)
    except ValueError:
        return None
    try:
        supabase.table("visit_likes").delete().eq("user_id", current_user.id).eq("visit_id", visit_id).execute()
        _retract_downvote(supabase, visit_id, current_user.id)
        return None
    except Exception as e:
        logger.exception("Error clearing vote")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="An unexpected error occurred. Please try again."
        ) from e


# =========================================================
# Badges API
# =========================================================

@router.get("/badges", response_model=List[BadgeInfo])
async def get_all_badges():
    """
    Get all available badge definitions.
    """
    return list(BADGE_DEFINITIONS.values())


@router.get("/users/{username}/badges", response_model=List[BadgeResponse])
async def get_user_badges(
    username: str,
    supabase: Client = Depends(get_supabase_client)
):
    """
    Get badges earned by a user.
    """
    try:
        # Get user ID by username
        user = supabase.table("users").select("id").eq("username", username).limit(1).execute()
        if not user.data:
            # User not found in public table
            return []
        
        user_id = user.data[0]["id"]
        
        # Get badges
        badges = supabase.table("user_badges").select("badge_code, awarded_at").eq("user_id", user_id).execute()
        
        return [BadgeResponse(**b) for b in badges.data] if badges.data else []
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("Error getting user badges")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="An unexpected error occurred. Please try again."
        ) from e


@router.post("/badges/check", status_code=status.HTTP_200_OK)
async def check_and_award_badges(
    current_user = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_client)
):
    """
    Check badge eligibility and award new badges.

    The rules live in `app/services/badges.py`, because three other places award
    badges too (dropping a bean, registering at a cafe that already exists, an
    auto-detected visit) and four copies of "which badges has this person earned"
    is four chances for them to disagree.
    """
    try:
        newly_awarded = badges_service.award_badges(supabase, current_user.id)
        return {
            "newly_awarded": newly_awarded,
            "badge_details": [BADGE_DEFINITIONS[code] for code in newly_awarded]
        }
    except Exception as e:
        logger.exception("Error checking badges")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to check badges"
        ) from e


# =========================================================
# Community Feed API
# =========================================================

def encode_cursor(created_at: str, visit_id: str) -> str:
    return base64.urlsafe_b64encode(json.dumps([created_at, visit_id]).encode()).decode()


def decode_cursor(cursor: str) -> tuple[str, str]:
    try:
        created_at, visit_id = json.loads(base64.urlsafe_b64decode(cursor.encode()))
        # Normalize both: only re-serialized values may reach the PostgREST `or` string.
        return datetime.fromisoformat(created_at).isoformat(), str(uuid.UUID(visit_id))
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid cursor") from None


_FEED_COLUMNS = LOG_COLUMNS + ", created_at, upvote_count, comment_count"
_RANGE_DAYS = {"week": 7, "month": 30}
_MAX_OFFSET = 10000


@router.get("/feed", response_model=FeedResponse)
async def get_community_feed(
    scope: Literal["all", "following"] = "all",
    sort: Literal["latest", "week", "month"] = "latest",
    cursor: Optional[str] = None,
    page_size: int = Query(20, ge=1, le=50),
    current_user=Depends(get_optional_user),
    supabase: Client = Depends(get_supabase_client),
):
    """Public Users Feed. No downvote data leaves here, only the caller's own `my_vote`."""
    if scope == "following" and current_user is None:
        raise HTTPException(status_code=401, detail="Login required")
    # Validate the cursor before any query runs.
    offset = after = None
    if cursor:
        if sort == "latest":
            after = decode_cursor(cursor)
        elif cursor.isascii() and cursor.isdigit() and len(cursor) <= 5 and int(cursor) <= _MAX_OFFSET:
            offset = int(cursor)
        else:
            raise HTTPException(status_code=400, detail="Invalid cursor")
    try:
        query = feed_logs(supabase.table("cafe_visits").select(_FEED_COLUMNS))

        if scope == "following":
            trusts = supabase.table("user_trust").select("trustee_id").eq("truster_id", current_user.id).execute()
            trustee_ids = [t["trustee_id"] for t in trusts.data or []]
            if not trustee_ids:
                return FeedResponse(items=[], next_cursor=None)
            # Following feed hides anonymous logs: showing them under a trusted user's id would reveal the author.
            query = query.in_("user_id", trustee_ids).eq("anonymous", False)

        blocked = blocked_user_ids(supabase)
        if blocked:
            query = query.not_.in_("user_id", blocked)

        if sort == "latest":
            if after:
                ts, vid = after
                query = query.or_(f'created_at.lt."{ts}",and(created_at.eq."{ts}",id.lt.{vid})')
            rows = query.order("created_at", desc=True).order("id", desc=True).limit(page_size + 1).execute().data or []
        else:
            since = datetime.now(timezone.utc) - timedelta(days=_RANGE_DAYS[sort])
            offset = offset or 0
            rows = (
                query.gte("created_at", since.isoformat())
                .order("upvote_count", desc=True).order("created_at", desc=True).order("id", desc=True)
                .range(offset, offset + page_size).execute().data or []
            )

        has_more = len(rows) > page_size
        rows = rows[:page_size]
        if not rows:
            return FeedResponse(items=[], next_cursor=None)
        if not has_more:
            next_cursor = None
        elif sort == "latest":
            next_cursor = encode_cursor(rows[-1]["created_at"], rows[-1]["id"])
        elif offset + page_size > _MAX_OFFSET:
            next_cursor = None  # the parser above would reject it
        else:
            next_cursor = str(offset + page_size)

        visit_ids = [r["id"] for r in rows]
        author_ids = list({r["user_id"] for r in rows if not r.get("anonymous")})
        authors = {}
        if author_ids:
            res = supabase.table("users").select("id, username, display_name, avatar_url").in_("id", author_ids).execute()
            authors = {u["id"]: u for u in res.data or []}
        cafes = supabase.table("cafes").select("id, name, slug").in_("id", list({r["cafe_id"] for r in rows})).execute()
        cafe_by_id = {c["id"]: c for c in cafes.data or []}

        # Returning = the author has dropped a bean here more than once. Skipped for
        # anonymous logs: "came back to this cafe" narrows down who wrote it.
        returned = set()
        if author_ids:
            # A label, not content: if this read fails the feed still loads, just unmarked.
            try:
                beans = supabase.table("cafe_beans").select("user_id, cafe_id").in_("user_id", author_ids) \
                    .in_("cafe_id", list(cafe_by_id)).gte("drop_count", RETURN_DROPS).execute()
                returned = {(b["user_id"], b["cafe_id"]) for b in beans.data or []}
            except Exception:
                logger.warning("Feed returning-customer lookup failed; showing no labels", exc_info=True)

        my_votes = {}
        if current_user is not None:
            downs = supabase.table("visit_downvotes").select("visit_id").eq("user_id", current_user.id) \
                .in_("visit_id", visit_ids).is_("retracted_at", "null").execute()
            ups = supabase.table("visit_likes").select("visit_id").eq("user_id", current_user.id) \
                .in_("visit_id", visit_ids).execute()
            my_votes = {d["visit_id"]: "down" for d in downs.data or []}
            my_votes.update({u["visit_id"]: "up" for u in ups.data or []})

        items = []
        for r in rows:
            author = authors.get(r["user_id"]) or {}
            anon = bool(r.get("anonymous"))
            items.append(FeedLog(**with_bean({
                **r,
                "photo_urls": r.get("photo_urls") or [],
                "atmosphere_tags": _as_tag_list(r.get("atmosphere_tags")),
                "cafe_name": (cafe_by_id.get(r["cafe_id"]) or {}).get("name", "Unknown Cafe"),
                "cafe_slug": (cafe_by_id.get(r["cafe_id"]) or {}).get("slug"),
                "author_display_name": "Anonymous" if anon else (author.get("display_name") or author.get("username") or "User"),
                "author_username": None if anon else author.get("username"),
                "author_avatar_url": None if anon else author.get("avatar_url"),
                "my_vote": my_votes.get(r["id"]),
                "author_returned": not anon and (r["user_id"], r["cafe_id"]) in returned,
            })))
        return FeedResponse(items=items, next_cursor=next_cursor)
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("Error getting community feed")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="An unexpected error occurred. Please try again."
        ) from e


# =========================================================
# Comments API
# =========================================================
# Comments belong to the feed only: cafe pages read LOG_COLUMNS, which carries no comment data.

def _comment_items(supabase: Client, rows: list, log: dict, user_id: Optional[str]) -> List[LogComment]:
    author_ids = list({r["user_id"] for r in rows})
    authors = {}
    if author_ids:
        res = supabase.table("users").select("id, username, display_name, avatar_url").in_("id", author_ids).execute()
        authors = {u["id"]: u for u in res.data or []}
    liked = set()
    if user_id and rows:
        res = supabase.table("visit_comment_likes").select("comment_id").eq("user_id", user_id) \
            .in_("comment_id", [r["id"] for r in rows]).execute()
        liked = {x["comment_id"] for x in res.data or []}
    items = []
    for r in rows:
        is_author = r["user_id"] == log["user_id"]
        # On an anonymous log the author's own replies must not name them.
        hidden = is_author and bool(log.get("anonymous"))
        author = authors.get(r["user_id"]) or {}
        items.append(LogComment(
            id=r["id"],
            body=r["body"],
            created_at=r["created_at"],
            like_count=r.get("like_count") or 0,
            my_liked=r["id"] in liked,
            is_mine=user_id is not None and r["user_id"] == user_id,
            author_display_name=None if hidden else (author.get("display_name") or author.get("username")),
            author_username=None if hidden else author.get("username"),
            author_avatar_url=None if hidden else author.get("avatar_url"),
            is_log_author=is_author,
            can_delete=user_id is not None and user_id in (r["user_id"], log["user_id"]),
        ))
    return items


def _visible_comment(supabase: Client, comment_id: str) -> dict:
    """The comment row if it sits on a feed log and neither author is blocked, else 404."""
    try:
        uuid.UUID(comment_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Comment not found") from None
    rows = supabase.table("visit_comments").select("id, visit_id, user_id") \
        .eq("id", comment_id).limit(1).execute().data or []
    blocked = blocked_user_ids(supabase)
    if not rows or rows[0]["user_id"] in blocked:
        raise HTTPException(status_code=404, detail="Comment not found")
    _feed_log(supabase, rows[0]["visit_id"], blocked)
    return rows[0]


_COMMENT_COLUMNS = "id, user_id, body, like_count, created_at"


@router.get("/visits/{visit_id}/comments", response_model=CommentListResponse)
async def get_comments(
    visit_id: str,
    cursor: Optional[str] = None,
    page_size: int = Query(20, ge=1, le=50),
    current_user=Depends(get_optional_user),
    supabase: Client = Depends(get_supabase_client),
):
    """Comments on a feed log, oldest first."""
    after = decode_cursor(cursor) if cursor else None
    try:
        blocked = blocked_user_ids(supabase)
        log = _feed_log(supabase, visit_id, blocked)
        query = supabase.table("visit_comments").select(_COMMENT_COLUMNS).eq("visit_id", visit_id)
        if blocked:
            query = query.not_.in_("user_id", blocked)
        if after:
            ts, cid = after
            query = query.or_(f'created_at.gt."{ts}",and(created_at.eq."{ts}",id.gt.{cid})')
        rows = query.order("created_at").order("id").limit(page_size + 1).execute().data or []
        has_more = len(rows) > page_size
        rows = rows[:page_size]
        user_id = current_user.id if current_user else None
        return CommentListResponse(
            items=_comment_items(supabase, rows, log, user_id),
            next_cursor=encode_cursor(rows[-1]["created_at"], rows[-1]["id"]) if has_more else None,
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("Error getting comments (visit_id=%s)", visit_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="An unexpected error occurred. Please try again."
        ) from e


@router.post("/visits/{visit_id}/comments", response_model=LogComment, status_code=status.HTTP_201_CREATED)
@limiter.limit("10/minute")
async def post_comment(
    request: Request,
    visit_id: str,
    body: CommentCreate,
    current_user=Depends(get_current_user),
    supabase: Client = Depends(get_supabase_client),
):
    """Comment on a feed log. Your own log is fine."""
    step = "check log"
    try:
        blocked = blocked_user_ids(supabase)
        if current_user.id in blocked:
            raise HTTPException(status_code=403, detail="Your account cannot comment")
        log = _feed_log(supabase, visit_id, blocked)
        step = "insert comment"
        rows = supabase.table("visit_comments").insert(
            {"visit_id": visit_id, "user_id": current_user.id, "body": body.body}
        ).execute().data or []
        if not rows:
            raise RuntimeError("insert returned no row")
        return _comment_items(supabase, rows, log, current_user.id)[0]
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("Error posting comment at step %s (visit_id=%s user_id=%s)", step, visit_id, current_user.id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="An unexpected error occurred. Please try again."
        ) from e


@router.delete("/comments/{comment_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_comment(
    comment_id: str,
    current_user=Depends(get_current_user),
    supabase: Client = Depends(get_supabase_client),
):
    """Delete a comment: its author, or the author of the log it sits on."""
    try:
        uuid.UUID(comment_id)
    except ValueError:
        raise HTTPException(status_code=404, detail="Comment not found") from None
    try:
        rows = supabase.table("visit_comments").select("id, visit_id, user_id") \
            .eq("id", comment_id).limit(1).execute().data or []
        if not rows:
            raise HTTPException(status_code=404, detail="Comment not found")
        # No feed filter here: a log author can still clean up after making the log private.
        logs = supabase.table("cafe_visits").select("user_id").eq("id", rows[0]["visit_id"]).limit(1).execute().data or []
        log_author = logs[0]["user_id"] if logs else None
        if current_user.id not in (rows[0]["user_id"], log_author):
            raise HTTPException(status_code=403, detail="Not allowed to delete this comment")
        supabase.table("visit_comments").delete().eq("id", comment_id).execute()
        return None
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("Error deleting comment (comment_id=%s)", comment_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="An unexpected error occurred. Please try again."
        ) from e


def _set_comment_like(supabase: Client, comment_id: str, user_id: str, liked: bool) -> CommentLikeResponse:
    step = "check comment"
    try:
        _visible_comment(supabase, comment_id)
        step = "write like"
        likes = supabase.table("visit_comment_likes")
        if liked:
            likes.upsert({"user_id": user_id, "comment_id": comment_id},
                         on_conflict="user_id,comment_id", ignore_duplicates=True).execute()
        else:
            likes.delete().eq("user_id", user_id).eq("comment_id", comment_id).execute()
        # The trigger owns the count, so read it back.
        step = "read count"
        row = supabase.table("visit_comments").select("like_count").eq("id", comment_id).limit(1).execute().data or []
        if not row:
            raise HTTPException(status_code=404, detail="Comment not found")
        return CommentLikeResponse(like_count=row[0]["like_count"], liked=liked)
    except HTTPException:
        raise
    except Exception as e:
        logger.exception("Error saving comment like at step %s (comment_id=%s user_id=%s)", step, comment_id, user_id)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="An unexpected error occurred. Please try again."
        ) from e


@router.put("/comments/{comment_id}/like", response_model=CommentLikeResponse)
async def like_comment(
    comment_id: str,
    current_user=Depends(get_current_user),
    supabase: Client = Depends(get_supabase_client),
):
    return _set_comment_like(supabase, comment_id, current_user.id, True)


@router.delete("/comments/{comment_id}/like", response_model=CommentLikeResponse)
async def unlike_comment(
    comment_id: str,
    current_user=Depends(get_current_user),
    supabase: Client = Depends(get_supabase_client),
):
    return _set_comment_like(supabase, comment_id, current_user.id, False)


@router.get("/taste-mates", response_model=List[TrustedUserResponse])
async def get_taste_mates(
    current_user = Depends(get_current_user),
    supabase: Client = Depends(get_supabase_client)
):
    """
    Get list of my Taste Mates (users I trust).
    """
    try:
        user_id = current_user.id
        
        # Get trust relationships with user details
        # One line, no newlines. PostgREST cannot parse a `select` containing them and
        # falls back to every column *silently* -- the embed simply is not there, the
        # `if user_data` below skips every row, and the endpoint answers `[]` with a 200.
        # "Who do I follow" was empty everywhere it was asked because of this.
        trusts = supabase.table("user_trust").select(
            "trustee_id, created_at, users!user_trust_trustee_id_fkey(id, username, display_name, avatar_url)"
        ).eq("truster_id", user_id).order("created_at", desc=True).execute()
        
        if not trusts.data:
            return []
        
        result = []
        for t in trusts.data:
            user_data = t.get("users", {})
            if user_data:
                # Get trust count for this user
                trust_count = supabase.table("user_trust").select("id", count="exact").eq("trustee_id", t["trustee_id"]).execute()
                
                result.append(TrustedUserResponse(
                    id=user_data["id"],
                    username=user_data["username"],
                    display_name=user_data.get("display_name") or user_data["username"],
                    avatar_url=user_data.get("avatar_url"),
                    trust_count=trust_count.count if trust_count.count else 0,
                    trusted_at=t["created_at"]
                ))
        
        return result
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to get taste mates"
        ) from e
