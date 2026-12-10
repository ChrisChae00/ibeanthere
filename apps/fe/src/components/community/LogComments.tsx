'use client';

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Flag, Heart, MessageCircle, Trash2 } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/contexts/ToastContext';
import { ApiError } from '@/lib/api/client';
import { deleteComment, getComments, postComment, setCommentLike } from '@/lib/api/community';
import { signInHref } from '@/lib/utils/nextPath';
import { Avatar, Button, ConfirmDialog, Input } from '@/shared/ui';
import type { FeedLog, LogComment } from '@/types/api';

interface LogCommentsProps {
  log: FeedLog;
  /** The vote bar: sits on the left of the action row, before the comment toggle. */
  children: ReactNode;
  /** Right end of the action row (the log's report button). */
  trailing?: ReactNode;
  onReportComment: (commentId: string) => void;
}

const MAX = 500;

// Same 36px pill / 44px band as the vote buttons in LogVoteBar.
const btn =
  "control-flat relative inline-flex h-9 items-center gap-1.5 rounded-(--radius-pill) px-3 text-sm disabled:cursor-not-allowed disabled:opacity-50 before:absolute before:-inset-1 before:content-['']";
const iconBtn =
  "relative inline-flex h-9 min-w-9 items-center justify-center gap-1 rounded-(--radius-pill) px-2 text-xs text-ink-secondary transition-colors hover:text-ink-primary disabled:opacity-50 before:absolute before:-inset-1 before:content-['']";

/*
  Comments live in the feed only. The cafe page renders the same log card without
  this footer, so a cafe never shows strangers talking under its logs.
*/
export default function LogComments({ log, children, trailing, onReportComment }: LogCommentsProps) {
  const t = useTranslations('community');
  const { user, isLoading: authLoading } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();
  const locale = useParams().locale as string;
  const [open, setOpen] = useState(false);
  // `?? 0`: tolerate an API that predates comment_count.
  const [count, setCount] = useState(log.comment_count ?? 0);
  const [comments, setComments] = useState<LogComment[] | null>(null);
  // Posted here but not yet reached by paging: shown after the loaded pages, so older
  // comments that "more" brings in still land above them.
  const [posted, setPosted] = useState<LogComment[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [draft, setDraft] = useState('');
  const [posting, setPosting] = useState(false);
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [status, setStatus] = useState('');

  // Resync when the feed refetches, unless this card has already loaded its own list.
  useEffect(() => {
    if (comments === null) setCount(log.comment_count ?? 0);
  }, [log.comment_count]); // eslint-disable-line react-hooks/exhaustive-deps

  const promptSignIn = () =>
    showToast(t('comment_signin'), 'info', 6000, {
      label: t('sign_in'),
      onClick: () => router.push(signInHref(locale)),
    });

  // Shared failure path: sign-in for a missing session, "gone" for a log or comment that left, "slow down" for the rate limit.
  const fail = (err: unknown, fallback: string, gone = t('vote_unavailable')) => {
    if (err instanceof ApiError && (err.status === 401 || (err.status === 403 && !user))) {
      promptSignIn();
    } else if (err instanceof ApiError && err.status === 404) {
      showToast(gone, 'error');
    } else if (err instanceof ApiError && err.status === 429) {
      showToast(t('comment_rate_limited'), 'error');
    } else {
      console.error('comment action failed', err);
      showToast(fallback, 'error');
    }
  };

  const load = async (after?: string) => {
    setLoading(true);
    setLoadFailed(false);
    try {
      const res = await getComments(log.id, after);
      const base = after ? comments ?? [] : [];
      const seen = new Set(base.map((c) => c.id));
      const next = [...base, ...res.items.filter((c) => !seen.has(c.id))];
      setComments(next);
      setCursor(res.next_cursor);
      // The stored count includes comments from blocked accounts; once every page is here, trust the list.
      if (!res.next_cursor) {
        const ids = new Set(next.map((c) => c.id));
        setCount(next.length + posted.filter((c) => !ids.has(c.id)).length);
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        fail(err, t('comments_load_failed'));
        setOpen(false);
        return;
      }
      console.error('comments load failed', err);
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  };

  // Delete rights and "liked" are per viewer, so a sign-in or sign-out reloads an open list.
  const viewer = user?.id ?? null;
  const lastViewer = useRef(viewer);
  useEffect(() => {
    if (lastViewer.current === viewer) return;
    lastViewer.current = viewer;
    setPosted([]);
    if (comments !== null) load();
  }, [viewer]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next && comments === null && !loading) load();
  };

  const submit = async (e: FormEvent | KeyboardEvent) => {
    e.preventDefault();
    const body = draft.trim();
    if (!body || posting) return;
    if (authLoading) return;
    if (!user) return promptSignIn();
    setPosting(true);
    try {
      const created = await postComment(log.id, body);
      setPosted((prev) => [...prev, created]);
      setStatus(t('comment_posted'));
      setCount((n) => n + 1);
      setDraft('');
    } catch (err) {
      fail(err, t('comment_failed'));
    } finally {
      setPosting(false);
    }
  };

  const patch = (id: string, next: Partial<LogComment>) => {
    const apply = (c: LogComment) => (c.id === id ? { ...c, ...next } : c);
    setComments((prev) => prev?.map(apply) ?? prev);
    setPosted((prev) => prev.map(apply));
  };

  const remove = (id: string) => {
    setComments((prev) => prev?.filter((c) => c.id !== id) ?? prev);
    setPosted((prev) => prev.filter((c) => c.id !== id));
    setCount((n) => Math.max(n - 1, 0));
  };

  const setBusy = (id: string, on: boolean) =>
    setBusyIds((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  // Optimistic: flip now, take the server's count, roll back and toast on failure.
  const like = async (c: LogComment) => {
    if (authLoading) return;
    if (!user) return promptSignIn();
    const liked = !c.my_liked;
    patch(c.id, { my_liked: liked, like_count: c.like_count + (liked ? 1 : -1) });
    setBusy(c.id, true);
    try {
      const res = await setCommentLike(c.id, liked);
      patch(c.id, { my_liked: res.liked, like_count: res.like_count });
    } catch (err) {
      patch(c.id, { my_liked: c.my_liked, like_count: c.like_count });
      fail(err, t('comment_like_failed'), t('comment_gone'));
    } finally {
      setBusy(c.id, false);
    }
  };

  const confirmDelete = async () => {
    if (!confirmId) return;
    setDeleting(true);
    try {
      await deleteComment(confirmId);
      remove(confirmId);
      setConfirmId(null);
    } catch (err) {
      // Already gone is what the reader asked for.
      if (err instanceof ApiError && err.status === 404) {
        remove(confirmId);
        setConfirmId(null);
        return;
      }
      fail(err, t('comment_delete_failed'));
    } finally {
      setDeleting(false);
    }
  };

  // Minutes and hours matter under a comment; past a week the date reads better than "40 days ago".
  const ago = (iso: string) => {
    const secs = (Date.now() - new Date(iso).getTime()) / 1000;
    const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto', style: 'short' });
    if (secs < 60) return rtf.format(0, 'second');
    if (secs < 3600) return rtf.format(-Math.floor(secs / 60), 'minute');
    if (secs < 86400) return rtf.format(-Math.floor(secs / 3600), 'hour');
    if (secs < 7 * 86400) return rtf.format(-Math.floor(secs / 86400), 'day');
    return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(iso));
  };

  const loadedIds = new Set((comments ?? []).map((c) => c.id));
  const shown = comments === null ? [] : [...comments, ...posted.filter((c) => !loadedIds.has(c.id))];
  const panelId = `comments-${log.id}`;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-4">
          {children}
          {/*
            Open is shown by the panel and a filled icon, not a filled pill: the composer's
            Post button is the one fill this card may carry.
          */}
          <button type="button" onClick={toggle} aria-expanded={open} aria-controls={panelId}
            className={`${btn} aria-expanded:not-hover:not-active:border-edge-rule! aria-expanded:not-hover:not-active:bg-surface-raised! aria-expanded:not-hover:not-active:text-ink-primary!`}>
            <MessageCircle className={`h-4 w-4 ${open ? 'fill-current' : ''}`} aria-hidden />
            <span>{t('comments_toggle', { count })}</span>
          </button>
        </div>
        {trailing}
      </div>

      {open && (
        <section id={panelId} aria-label={t('comments_label')} className="space-y-4 border-t border-edge-rule pt-3">
          {comments === null && loading && (
            <p className="text-sm text-ink-secondary">{t('comments_loading')}</p>
          )}
          {comments !== null && shown.length === 0 && !loading && (
            <p className="text-sm text-ink-secondary">{t('comments_empty')}</p>
          )}
          {shown.length > 0 && (
            <ul className="space-y-4">
              {shown.map((c) => {
                const name = c.author_display_name ?? (c.is_log_author ? t('comment_anonymous') : t('comment_user_fallback'));
                return (
                  <li key={c.id} className="flex gap-2.5">
                    <Avatar src={c.author_avatar_url ?? undefined} alt="" size="xs" className="mt-0.5 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="flex min-w-0 items-baseline gap-2 text-sm">
                        <span className="truncate font-semibold" title={name}>{name}</span>
                        {c.is_log_author && <span className="landing-micro shrink-0 text-ink-secondary">{t('comment_author')}</span>}
                        <time dateTime={c.created_at} className="landing-micro shrink-0 text-ink-secondary" suppressHydrationWarning>
                          {ago(c.created_at)}
                        </time>
                      </p>
                      <p className="whitespace-pre-line break-words text-sm">{c.body}</p>
                      {/* 16px apart, like the vote pair, so the 44px tap bands never meet. */}
                      <div className="mt-1 -ml-2 flex items-center gap-4">
                        {/* The count is part of the name, or a screen reader hears "Like" and never the number. */}
                        <button type="button" onClick={() => like(c)} disabled={busyIds.has(c.id) || authLoading}
                          aria-pressed={c.my_liked} aria-label={t('comment_like_label', { count: c.like_count })} className={iconBtn}>
                          <Heart className={`h-3.5 w-3.5 ${c.my_liked ? 'fill-current text-brand' : ''}`} aria-hidden />
                          {c.like_count > 0 && <span className="landing-micro" aria-hidden>{c.like_count}</span>}
                        </button>
                        {c.can_delete && (
                          <button type="button" onClick={() => setConfirmId(c.id)} aria-label={t('comment_delete')} title={t('comment_delete')} className={iconBtn}>
                            <Trash2 className="h-3.5 w-3.5" aria-hidden />
                          </button>
                        )}
                        {!c.is_mine && (
                          <button type="button" onClick={() => onReportComment(c.id)} aria-label={t('comment_report')} title={t('comment_report')} className={iconBtn}>
                            <Flag className="h-3.5 w-3.5" aria-hidden />
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {loadFailed && (
            <button type="button" className={btn} onClick={() => load(comments === null ? undefined : cursor ?? undefined)}>
              {t('comments_retry')}
            </button>
          )}
          {!loadFailed && cursor && (
            <button type="button" className={btn} disabled={loading} onClick={() => load(cursor)}>
              {t('comments_more')}
            </button>
          )}
          <p role="status" className="sr-only">{status}</p>

          {/* Signed out, a composer would take words the sign-in detour then throws away. */}
          {!authLoading && !user ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-ink-secondary">{t('comment_signin')}</p>
              <Button type="button" size="sm" variant="outline" onClick={() => router.push(signInHref(locale))}>
                {t('sign_in')}
              </Button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-2">
              <Input
                multiline
                rows={2}
                value={draft}
                maxLength={MAX}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit(e);
                }}
                placeholder={t('comment_placeholder')}
                aria-label={t('comment_placeholder')}
                helperText={draft.length > MAX - 100 ? t('comment_chars', { count: draft.length }) : undefined}
              />
              <div className="flex justify-end">
                {/* Outline until there is something to post, so an empty composer adds no fill. */}
                <Button type="submit" size="sm" variant={draft.trim() ? 'primary' : 'outline'}
                  disabled={!draft.trim() || posting || authLoading} loading={posting}>
                  {t('comment_post')}
                </Button>
              </div>
            </form>
          )}
        </section>
      )}

      <ConfirmDialog
        isOpen={confirmId !== null}
        onClose={() => setConfirmId(null)}
        onConfirm={confirmDelete}
        title={t('comment_delete_title')}
        body={t('comment_delete_body')}
        confirmLabel={t('comment_delete')}
        cancelLabel={t('cancel')}
        confirmVariant="danger"
        loading={deleting}
      />
    </div>
  );
}
