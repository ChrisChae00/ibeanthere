'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Flag } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { ApiError } from '@/lib/api/client';
import { getFeed } from '@/lib/api/community';
import { ReportModal, useReportModal } from '@/features/report';
import CoffeeLogCard from '@/components/cafe/CoffeeLogCard';
import LogVoteBar from '@/components/community/LogVoteBar';
import type { FeedLog, FeedResponse } from '@/types/api';

type Scope = 'all' | 'following';
type Sort = 'latest' | 'week' | 'month';

const SORTS: Sort[] = ['latest', 'week', 'month'];
const pill = (on: boolean) =>
  `rounded-full border border-edge-rule px-3 py-1.5 text-sm transition-colors ${
    on ? 'bg-brand text-ink-on-brand' : 'text-ink-secondary hover:text-ink-primary'
  }`;

export default function CommunityFeedClient({
  initial,
  initialFailed,
}: {
  initial: FeedResponse;
  initialFailed: boolean;
}) {
  const t = useTranslations('community');
  const locale = useParams().locale as string;
  const router = useRouter();
  const { user, profile, isLoading: authLoading } = useAuth();
  const { modalState, openReviewReport, closeModal } = useReportModal();

  const [scope, setScope] = useState<Scope>('all');
  const [sort, setSort] = useState<Sort>('latest');
  const [items, setItems] = useState<FeedLog[]>(initial.items);
  const [cursor, setCursor] = useState<string | null>(initial.next_cursor);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false); // the API answered 401 for following
  const reqId = useRef(0); // a newer request (or tab change) invalidates older responses
  const loadingRef = useRef(false);
  const skipInitial = useRef(!initialFailed); // server data already covers all/latest, signed out
  const sentinel = useRef<HTMLDivElement>(null);

  const needsSignIn = scope === 'following' && (!user || sessionExpired);

  useEffect(() => setSessionExpired(false), [user?.id]);

  const load = useCallback(
    async (reset: boolean, from: string | null) => {
      const id = ++reqId.current;
      loadingRef.current = true;
      setLoading(true);
      setError(false);
      let restart = false;
      try {
        const res = await getFeed({ scope, sort, cursor: reset ? undefined : (from ?? undefined) });
        if (id !== reqId.current) return;
        setItems((prev) => (reset ? res.items : [...prev, ...res.items.filter((i) => !prev.some((p) => p.id === i.id))]));
        setCursor(res.next_cursor);
      } catch (err) {
        if (id !== reqId.current) return;
        if (err instanceof ApiError && err.status === 401 && scope === 'following') {
          setSessionExpired(true);
        } else if (err instanceof ApiError && err.status === 400 && !reset) {
          // The cursor went stale; retrying it would fail the same way, so start over from page one.
          restart = true;
        } else {
          console.error('community feed load failed', err);
          setError(true);
        }
      } finally {
        if (id === reqId.current) {
          loadingRef.current = false;
          setLoading(false);
        }
      }
      if (restart) await load(true, null);
    },
    [scope, sort],
  );

  // First page for the current tab/sort. Signed-in users refetch so my_vote is filled.
  useEffect(() => {
    if (authLoading) return;
    if (needsSignIn) {
      reqId.current++;
      loadingRef.current = false;
      setLoading(false);
      return;
    }
    if (skipInitial.current && !user && scope === 'all' && sort === 'latest') {
      skipInitial.current = false;
      return;
    }
    skipInitial.current = false;
    load(true, null);
  }, [authLoading, user?.id, scope, sort, needsSignIn, load]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const el = sentinel.current;
    if (!el || !cursor || error || needsSignIn) return;
    const io = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && !loadingRef.current) load(false, cursor);
    });
    io.observe(el);
    return () => io.disconnect();
  }, [cursor, error, needsSignIn, load, items.length]);

  const change = (nextScope: Scope, nextSort: Sort) => {
    if (nextScope === scope && nextSort === sort) return;
    reqId.current++;
    setItems([]);
    setCursor(null);
    setError(false);
    setSessionExpired(false);
    setScope(nextScope);
    setSort(nextSort);
  };

  const username = profile?.username;

  return (
    <main className="mx-auto max-w-2xl px-4 pb-16 pt-24 sm:px-6">
      <h1 className="mb-4 text-2xl font-semibold text-ink-primary">{t('title')}</h1>

      <div className="mb-3 flex gap-2">
        {(['all', 'following'] as Scope[]).map((s) => (
          <button key={s} type="button" aria-pressed={scope === s} className={pill(scope === s)} onClick={() => change(s, sort)}>
            {t(`tab_${s}`)}
          </button>
        ))}
      </div>
      <div className="mb-6 flex flex-wrap gap-2">
        {SORTS.map((s) => (
          <button key={s} type="button" aria-pressed={sort === s} className={pill(sort === s)} onClick={() => change(scope, s)}>
            {t(`sort_${s}`)}
          </button>
        ))}
      </div>

      {needsSignIn ? (
        <div className="py-12 text-center">
          <p className="mb-4 text-ink-secondary">{t('following_signin')}</p>
          <button type="button" className={pill(true)} onClick={() => router.push(`/${locale}/signin`)}>
            {t('sign_in')}
          </button>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-4">
            {items.map((log) => {
              const isOwn = !!user && !!log.author_username && log.author_username === username;
              const report = () => openReviewReport(log.id, log.cafe_id);
              return (
                <CoffeeLogCard
                  key={log.id}
                  log={log}
                  cafeName={log.cafe_name}
                  cafeSlug={log.cafe_slug}
                  footer={
                    <div className="flex items-center justify-between gap-2 pt-3">
                      <LogVoteBar log={log} isOwn={isOwn} onReport={report} />
                      <button
                        type="button"
                        onClick={report}
                        aria-label={t('report')}
                        title={t('report')}
                        className="rounded-full p-2 text-ink-secondary transition-colors hover:text-ink-primary"
                      >
                        <Flag className="h-4 w-4" aria-hidden />
                      </button>
                    </div>
                  }
                />
              );
            })}
          </div>

          {!loading && !error && items.length === 0 && (
            <p className="py-12 text-center text-ink-secondary">
              {t(scope === 'all' ? 'empty_all' : 'empty_following')}
            </p>
          )}
          {error && (
            <div className="py-6 text-center">
              <p className="mb-3 text-ink-secondary">{t('load_failed')}</p>
              <button type="button" className={pill(false)} onClick={() => load(items.length === 0, cursor)}>
                {t('retry')}
              </button>
            </div>
          )}
          <div ref={sentinel} className="h-px" />
        </>
      )}

      <ReportModal
        isOpen={modalState.isOpen}
        onClose={closeModal}
        targetType={modalState.targetType}
        targetId={modalState.targetId}
        targetUrl={modalState.targetUrl}
      />
    </main>
  );
}
