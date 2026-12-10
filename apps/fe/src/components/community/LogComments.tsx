'use client';

import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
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
  const { user, profile, isLoading: authLoading } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();
  const locale = useParams().locale as string;
  const [open, setOpen] = useState(false);
  // `?? 0`: Vercel can go live before Render, and the old API sends no comment_count.
  const [count, setCount] = useState(log.comment_count ?? 0);
  const [comments, setComments] = useState<LogComment[] | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [draft, setDraft] = useState('');
  const [posting, setPosting] = useState(false);
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Resync when the feed refetches, unless this card has already loaded its own list.
  useEffect(() => {
    if (comments === null) setCount(log.comment_count ?? 0);
  }, [log.comment_count]); // eslint-disable-line react-hooks/exhaustive-deps

  const promptSignIn = () =>
    showToast(t('comment_signin'), 'info', 6000, {
      label: t('sign_in'),
      onClick: () => router.push(signInHref(locale)),
    });

  // Shared failure path: sign-in for a missing session, "gone" for a log that left the feed.
  const fail = (err: unknown, fallback: string) => {
    if (err instanceof ApiError && (err.status === 401 || (err.status === 403 && !user))) {
      promptSignIn();
    } else if (err instanceof ApiError && err.status === 404) {
      showToast(t('vote_unavailable'), 'error');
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
      // A comment posted before "more" was pressed can come back in the next page.
      setComments((prev) => {
        const seen = new Set((after ? prev ?? [] : []).map((c) => c.id));
        return [...(after ? prev ?? [] : []), ...res.items.filter((c) => !seen.has(c.id))];
      });
      setCursor(res.next_cursor);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) fail(err, t('comments_load_failed'));
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  };

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next && comments === null && !loading) load();
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const body = draft.trim();
    if (!body || posting) return;
    if (authLoading) return;
    if (!user) return promptSignIn();
    setPosting(true);
    try {
      const created = await postComment(log.id, body);
      setComments((prev) => [...(prev ?? []), created]);
      setCount((n) => n + 1);
      setDraft('');
    } catch (err) {
      fail(err, t('comment_failed'));
    } finally {
      setPosting(false);
    }
  };

  const patch = (id: string, next: Partial<LogComment>) =>
    setComments((prev) => prev?.map((c) => (c.id === id ? { ...c, ...next } : c)) ?? prev);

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
      fail(err, t('comment_like_failed'));
    } finally {
      setBusy(c.id, false);
    }
  };

  const confirmDelete = async () => {
    if (!confirmId) return;
    setDeleting(true);
    try {
      await deleteComment(confirmId);
      setComments((prev) => prev?.filter((c) => c.id !== confirmId) ?? prev);
      setCount((n) => Math.max(n - 1, 0));
      setConfirmId(null);
    } catch (err) {
      fail(err, t('comment_delete_failed'));
    } finally {
      setDeleting(false);
    }
  };

  const myUsername = profile?.username;
  const panelId = `comments-${log.id}`;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-4">
          {children}
          <button type="button" onClick={toggle} aria-expanded={open} aria-controls={panelId} className={btn}>
            <MessageCircle className="h-4 w-4" aria-hidden />
            <span>{t('comments_toggle', { count })}</span>
          </button>
        </div>
        {trailing}
      </div>

      {open && (
        <section id={panelId} aria-label={t('comments_label')} className="space-y-3 border-t border-edge-rule pt-3">
          {comments && comments.length === 0 && !loading && (
            <p className="text-sm text-ink-secondary">{t('comments_empty')}</p>
          )}
          {comments && comments.length > 0 && (
            <ul className="space-y-3">
              {comments.map((c) => {
                const mine = !!myUsername && c.author_username === myUsername;
                return (
                  <li key={c.id} className="flex gap-2">
                    <Avatar src={c.author_avatar_url ?? undefined} alt={c.author_display_name} size="xs" className="mt-0.5 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm">
                        <span className="font-semibold">{c.author_display_name}</span>
                        {c.is_log_author && <span className="landing-micro ml-2 text-ink-secondary">{t('comment_author')}</span>}
                      </p>
                      <p className="whitespace-pre-line break-words text-sm">{c.body}</p>
                      <div className="mt-1 flex items-center gap-1">
                        {/* The count is part of the name, or a screen reader hears "Like" and never the number. */}
                        <button type="button" onClick={() => like(c)} disabled={busyIds.has(c.id) || authLoading}
                          aria-pressed={c.my_liked} aria-label={t('comment_like_label', { count: c.like_count })} className={iconBtn}>
                          <Heart className={`h-3.5 w-3.5 ${c.my_liked ? 'fill-current text-brand' : ''}`} aria-hidden />
                          <span aria-hidden>{c.like_count}</span>
                        </button>
                        {c.can_delete && (
                          <button type="button" onClick={() => setConfirmId(c.id)} aria-label={t('comment_delete')} title={t('comment_delete')} className={iconBtn}>
                            <Trash2 className="h-3.5 w-3.5" aria-hidden />
                          </button>
                        )}
                        {!mine && (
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
            <button type="button" className={btn} onClick={() => load(cursor ?? undefined)}>
              {t('comments_load_failed')}
            </button>
          )}
          {!loadFailed && cursor && (
            <button type="button" className={btn} disabled={loading} onClick={() => load(cursor)}>
              {t('comments_more')}
            </button>
          )}
          {loading && <p role="status" className="sr-only">{t('loading')}</p>}

          <form onSubmit={submit} className="space-y-2">
            <Input
              multiline
              rows={2}
              value={draft}
              maxLength={MAX}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={t('comment_placeholder')}
              aria-label={t('comment_placeholder')}
              helperText={draft.length > MAX - 100 ? t('comment_chars', { count: draft.length }) : undefined}
            />
            <div className="flex justify-end">
              <Button type="submit" size="sm" disabled={!draft.trim() || posting} loading={posting}>
                {t('comment_post')}
              </Button>
            </div>
          </form>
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
