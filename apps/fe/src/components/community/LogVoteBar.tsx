'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ThumbsUp, ThumbsDown } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/contexts/ToastContext';
import { ApiError } from '@/lib/api/client';
import { clearVote, voteLog } from '@/lib/api/community';
import { signInHref } from '@/lib/utils/nextPath';
import type { DownvoteReason, FeedLog, VoteKind } from '@/types/api';
import DownvoteModal from './DownvoteModal';

interface LogVoteBarProps {
  log: FeedLog;
  isOwn: boolean;
  /** Opens the report flow for this log; shown as a link inside the downvote modal. */
  onReport?: () => void;
}

// Must match the backend's own-log detail in community.py.
const OWN_LOG_DETAIL = 'Cannot vote on your own log';

/*
  36px of visible pill, 44px of target: the band above and below restores the touch
  size without inflating the control, the same way CAFE_ACTION_CLASS does. The pair
  sits 16px apart so the two bands never meet and a thumb cannot land on both.
*/
const btn =
  "control-flat relative inline-flex h-9 items-center gap-1.5 rounded-(--radius-pill) px-3 text-sm disabled:cursor-not-allowed disabled:opacity-50 before:absolute before:-inset-1 before:content-['']";

export default function LogVoteBar({ log, isOwn, onReport }: LogVoteBarProps) {
  const t = useTranslations('community');
  const { user, isLoading: authLoading } = useAuth();
  const { showToast } = useToast();
  const router = useRouter();
  const locale = useParams().locale as string;
  const [vote, setVote] = useState<{ my: VoteKind | null; count: number }>({
    my: log.my_vote,
    count: log.upvote_count,
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  // Resync when the feed refetches (e.g. my_vote arrives after sign-in), never mid-request.
  useEffect(() => {
    if (!busy) setVote({ my: log.my_vote, count: log.upvote_count });
  }, [log.my_vote, log.upvote_count]); // eslint-disable-line react-hooks/exhaustive-deps

  // Optimistic: apply `next`, run the request, roll back and toast on failure.
  const apply = async (next: { my: VoteKind | null; count: number }, request: () => Promise<{ upvote_count: number; my_vote: VoteKind | null } | void>) => {
    const prev = vote;
    setVote(next);
    setBusy(true);
    try {
      const res = await request();
      if (res) setVote({ my: res.my_vote, count: res.upvote_count });
      return true;
    } catch (err) {
      setVote(prev);
      if (err instanceof ApiError && (err.status === 401 || (err.status === 403 && !user))) {
        promptSignIn();
      } else if (err instanceof ApiError && err.status === 400 && err.message === OWN_LOG_DETAIL) {
        showToast(t('own_log'), 'error');
      } else if (err instanceof ApiError && err.status === 404) {
        showToast(t('vote_unavailable'), 'error');
      } else {
        console.error('vote failed', err);
        showToast(t('vote_failed'), 'error');
      }
      return false;
    } finally {
      setBusy(false);
    }
  };

  /*
    Said, not done: a tap that silently swapped the page for a sign-in form read as
    the vote button being broken. The toast names why and offers the way, and the
    sign-in page brings the reader back here afterwards.
  */
  const promptSignIn = () =>
    showToast(t('vote_signin'), 'info', 6000, {
      label: t('sign_in'),
      onClick: () => router.push(signInHref(locale)),
    });

  const requireUser = () => {
    if (authLoading) return false;
    if (user) return true;
    promptSignIn();
    return false;
  };

  const onUp = () => {
    if (!requireUser()) return;
    if (vote.my === 'up') {
      apply({ my: null, count: vote.count - 1 }, () => clearVote(log.id));
    } else {
      apply({ my: 'up', count: vote.count + 1 }, () => voteLog(log.id, { vote: 'up' }));
    }
  };

  const onDown = () => {
    if (!requireUser()) return;
    if (vote.my === 'down') {
      apply({ my: null, count: vote.count }, () => clearVote(log.id));
    } else {
      setModalOpen(true);
    }
  };

  const submitDown = async (reason: DownvoteReason, comment?: string) => {
    const wasUp = vote.my === 'up';
    const ok = await apply({ my: 'down', count: wasUp ? vote.count - 1 : vote.count }, () =>
      voteLog(log.id, { vote: 'down', reason, comment }),
    );
    if (ok) setModalOpen(false);
  };

  /*
    Your own log shows its count and says whose it is. Two greyed buttons with the
    reason in a tooltip told a phone, which has no hover, nothing at all.
  */
  if (isOwn) {
    return (
      <div className="flex items-center gap-3 text-ink-secondary">
        <span className="inline-flex items-center gap-1.5 text-sm">
          <ThumbsUp className="h-4 w-4" aria-hidden />
          <span aria-hidden>{vote.count}</span>
          <span className="sr-only">{t('upvote_count', { count: vote.count })}</span>
        </span>
        <span className="landing-micro">{t('your_log')}</span>
      </div>
    );
  }

  const disabled = busy || authLoading;

  return (
    <>
      <div className="flex items-center gap-4">
        {/* The count is part of the name, or a screen reader hears "Upvote" and never the number. */}
        <button type="button" onClick={onUp} disabled={disabled} aria-pressed={vote.my === 'up'}
          aria-label={t('vote_up_label', { count: vote.count })} className={btn}>
          <ThumbsUp className="h-4 w-4" aria-hidden />
          <span>{vote.count}</span>
        </button>
        <button type="button" onClick={onDown} disabled={disabled} aria-pressed={vote.my === 'down'}
          aria-label={t('vote_down')} className={btn}>
          <ThumbsDown className="h-4 w-4" aria-hidden />
        </button>
      </div>
      <DownvoteModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmit={submitDown}
        isSubmitting={busy}
        onReport={onReport && (() => { setModalOpen(false); onReport(); })}
      />
    </>
  );
}
