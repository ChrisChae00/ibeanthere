'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ThumbsUp, ThumbsDown } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/contexts/ToastContext';
import { ApiError } from '@/lib/api/client';
import { clearVote, voteLog } from '@/lib/api/community';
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

const btn =
  'inline-flex items-center gap-1.5 rounded-full border border-edge-rule px-3 py-1.5 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50';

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
        router.push(`/${locale}/signin`);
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

  const requireUser = () => {
    if (authLoading) return false;
    if (user) return true;
    router.push(`/${locale}/signin`);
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

  const disabled = isOwn || busy || authLoading;
  const title = isOwn ? t('own_log') : undefined;

  return (
    <>
      <div className="flex items-center gap-2">
        <button type="button" onClick={onUp} disabled={disabled} title={title} aria-pressed={vote.my === 'up'}
          aria-label={t('vote_up')} className={`${btn} ${vote.my === 'up' ? 'bg-brand text-ink-on-brand' : 'text-ink-secondary hover:text-ink-primary'}`}>
          <ThumbsUp className="h-4 w-4" aria-hidden />
          <span>{vote.count}</span>
        </button>
        <button type="button" onClick={onDown} disabled={disabled} title={title} aria-pressed={vote.my === 'down'}
          aria-label={t('vote_down')} className={`${btn} ${vote.my === 'down' ? 'bg-brand text-ink-on-brand' : 'text-ink-secondary hover:text-ink-primary'}`}>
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
