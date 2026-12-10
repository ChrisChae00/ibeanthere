from pydantic import BaseModel, Field, model_validator
from typing import Optional, List, Literal
from datetime import datetime

from app.models.visit import CafeLogPublicResponse


class UserTrustCreate(BaseModel):
    """Request model for trusting a user"""
    trustee_id: str = Field(..., description="ID of the user to trust")


class UserTrustResponse(BaseModel):
    """Response model for trust relationship"""
    id: str
    truster_id: str
    trustee_id: str
    created_at: datetime


class TrustedUserResponse(BaseModel):
    """Response model for a trusted user (Taste Mate)"""
    id: str
    username: str
    display_name: str
    avatar_url: Optional[str] = None
    trust_count: int = 0
    trusted_at: datetime


class BadgeResponse(BaseModel):
    """Response model for a badge"""
    badge_code: str
    awarded_at: datetime


class BadgeInfo(BaseModel):
    """Badge metadata"""
    code: str
    name: str
    description: str
    icon_url: Optional[str] = None


# Badge Definitions
BADGE_DEFINITIONS = {
    "bean_sprout": BadgeInfo(
        code="bean_sprout",
        name="Bean Sprout",
        description="Recorded your first coffee log"
    ),
    "cafe_explorer": BadgeInfo(
        code="cafe_explorer",
        name="Cafe Explorer",
        description="Contributed to cafe verification 5 times"
    ),
    "coffee_connoisseur": BadgeInfo(
        code="coffee_connoisseur",
        name="Coffee Connoisseur",
        description="Trusted by 10 other users"
    ),
    "second_home": BadgeInfo(
        code="second_home",
        name="Second Home",
        description="Logged 5 visits at the same cafe on different days"
    ),
    # Coming back, at three cafes' worth of scale and up. Earned once and kept: these
    # rank nobody against anybody, they just mark that you went back.
    "regular_1": BadgeInfo(
        code="regular_1",
        name="Regular",
        description="Went back to a cafe"
    ),
    "regular_5": BadgeInfo(
        code="regular_5",
        name="Regular · 5 cafes",
        description="Went back to 5 different cafes"
    ),
    "regular_15": BadgeInfo(
        code="regular_15",
        name="Regular · 15 cafes",
        description="Went back to 15 different cafes"
    )
}


class FeedLog(CafeLogPublicResponse):
    """A public log in the Users Feed. Carries upvotes only: downvotes stay admin-side."""
    cafe_name: str
    cafe_slug: Optional[str] = None
    created_at: datetime
    upvote_count: int = 0
    my_vote: Optional[Literal["up", "down"]] = None
    author_returned: bool = False
    comment_count: int = 0


class FeedResponse(BaseModel):
    items: List[FeedLog]
    next_cursor: Optional[str] = None


class VoteRequest(BaseModel):
    vote: Literal["up", "down"]
    reason: Optional[Literal["low_effort", "inaccurate", "off_topic", "other"]] = None
    comment: Optional[str] = Field(None, max_length=500)

    @model_validator(mode="after")
    def check_downvote(self):
        if self.vote == "up":
            self.reason = self.comment = None
        elif self.reason is None:
            raise ValueError("reason is required for a downvote")
        elif self.reason == "other" and not (self.comment or "").strip():
            raise ValueError("comment is required when the reason is other")
        return self


class VoteResponse(BaseModel):
    """No downvote count, ever: it is admin-only."""
    upvote_count: int
    my_vote: Optional[Literal["up", "down"]] = None


class CommentCreate(BaseModel):
    body: str = Field(..., max_length=2000)

    @model_validator(mode="after")
    def check_body(self):
        # Trim, then count. Stricter than the table CHECK: strip() drops all whitespace, btrim() only spaces.
        self.body = self.body.strip()
        if not 1 <= len(self.body) <= 500:
            raise ValueError("comment must be 1 to 500 characters")
        return self


class LogComment(BaseModel):
    """
    A comment under a feed log. On an anonymous log the author's own comments carry no identity:
    all three author fields are null and the client names them in its own language.
    """
    id: str
    body: str
    created_at: datetime
    like_count: int = 0
    my_liked: bool = False
    is_mine: bool = False
    author_display_name: Optional[str] = None
    author_username: Optional[str] = None
    author_avatar_url: Optional[str] = None
    is_log_author: bool = False
    can_delete: bool = False


class CommentListResponse(BaseModel):
    items: List[LogComment]
    next_cursor: Optional[str] = None


class CommentLikeResponse(BaseModel):
    like_count: int
    liked: bool
