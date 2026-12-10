'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Flag } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { ApiError } from '@/lib/api/client';
import { getFeed } from '@/lib/api/community';
import { ReportModal, useReportModal } from '@/features/report';
import CoffeeLogCard from '@/components/cafe/CoffeeLogCard';
import LogVoteBar from '@/components/community/LogVoteBar';
import LogComments from '@/components/community/LogComments';
import { signInHref } from '@/lib/utils/nextPath';
import type { FeedLog, FeedResponse } from '@/types/api';
import { SCOPES, SORTS, feedQuery, parseScope, parseSort, type Scope, type Sort } from './feedParams';

/*
  Two groups of different weight. Which logs (all or followed) is the bigger choice,
  so it is one joined control at full size; the order is a quieter row of small
  pills beside its own label. Both are `control-flat`, whose `aria-pressed` fill is
  the app's one vocabulary for "this one is chosen".
*/
const SCOPE_BTN =
  'control-flat relative min-h-11 px-5 text-sm font-medium first:rounded-l-(--radius-pill) last:-ml-px last:rounded-r-(--radius-pill) aria-pressed:z-10';
const SORT_BTN =
  "control-flat landing-micro relative h-8 rounded-(--radius-pill) px-3 before:absolute before:-inset-x-0.5 before:-inset-y-1.5 before:content-['']";

/* A card's outline with nothing in it yet. Still, not pulsing: nothing on this page moves. */
function SkeletonCard() {
  return (
    <div aria-hidden className="space-y-4 rounded-(--radius-card) border border-edge-default bg-surface-raised p-(--card-pad)">
      <div className="h-5 w-2/5 rounded-(--radius-pill) bg-surface-hover" />
      <div className="h-3 w-1/3 rounded-(--radius-pill) bg-surface-hover" />
      <div className="flex items-center gap-2">
        <div className="h-8 w-8 rounded-(--radius-pill) bg-surface-hover" />
        <div className="h-3 w-24 rounded-(--radius-pill) bg-surface-hover" />
      </div>
      <div className="h-3 w-4/5 rounded-(--radius-pill) bg-surface-hover" />
    </div>
  );
}

export default function CommunityFeedClient({
  initial,
  initialFailed,
  initialScope,
  initialSort,
}: {
  initial: FeedResponse;
  initialFailed: boolean;
  initialScope: Scope;
  initialSort: Sort;
}) {
  const t = useTranslations('community');
  const tNav = useTranslations('navigation');
  const locale = useParams().locale as string;
  const router = useRouter();
  const { user, profile, isLoading: authLoading } = useAuth();
  const { modalState, openReviewReport, openCommentReport, closeModal } = useReportModal();

  /*
    The address is the truth, not the server's props. A filter change only rewrites
    the URL, so coming Back to this page can bring a cached render whose props still
    name the old list; its first page is used only when it is the list the URL asks for.
  */
  const searchParams = useSearchParams();
  const urlScope = parseScope(searchParams.get('scope'));
  const urlSort = parseSort(searchParams.get('sort'));
  const serverMatches = !initialFailed && urlScope === initialScope && urlSort === initialSort;

  const [scope, setScope] = useState<Scope>(urlScope);
  const [sort, setSort] = useState<Sort>(urlSort);
  const [items, setItems] = useState<FeedLog[]>(serverMatches ? initial.items : []);
  const [cursor, setCursor] = useState<string | null>(serverMatches ? initial.next_cursor : null);
  const skipInitial = useRef(serverMatches && urlScope === 'all'); // server data already covers this list, signed out
  // Which load is running: page one ('reset') or the next page ('more'). Set from the start when
  // the browser fetches the first page, so the list opens on skeletons rather than on "no logs".
  const [loading, setLoading] = useState<false | 'reset' | 'more'>(skipInitial.current ? false : 'reset');
  const [error, setError] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false); // the API answered 401 for following
  const reqId = useRef(0); // a newer request (or tab change) invalidates older responses
  const loadingRef = useRef(false);
  const sentinel = useRef<HTMLDivElement>(null);

  // Not while auth is still answering: a signed-in reader opening ?scope=following would see the sign-in prompt flash first.
  const needsSignIn = scope === 'following' && !authLoading && (!user || sessionExpired);

  useEffect(() => setSessionExpired(false), [user?.id]);

  const load = useCallback(
    async (reset: boolean, from: string | null) => {
      const id = ++reqId.current;
      loadingRef.current = true;
      setLoading(reset ? 'reset' : 'more');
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
    if (skipInitial.current && !user && scope === 'all') {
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
    setLoading('reset'); // the effect starts the request; skeletons until it answers
    setScope(nextScope);
    setSort(nextSort);
    // Replace, not push: a filter is not a page, and Back should leave the feed.
    window.history.replaceState(null, '', `${window.location.pathname}${feedQuery(nextScope, nextSort)}`);
  };

  const username = profile?.username;
  const firstLoad = !!loading && items.length === 0;
  // One live region for the list's state, announced as it changes and shown below the cards.
  const status = loading
    ? t(loading === 'more' ? 'loading_more' : 'loading')
    : !error && !cursor && items.length > 0
      ? t('end')
      : '';

  return (
    <div className="mx-auto max-w-2xl px-4 pb-16 pt-10 sm:px-6">
      {/*
        The masthead every page opens with: what this is, its name, and in one line
        what the list holds and how the top lists are ranked.
      */}
      <header className="border-b border-edge-rule pb-6">
        <p className="landing-micro text-ink-secondary">{tNav('community')}</p>
        <h1 className="mt-2 text-[clamp(2rem,5vw,3rem)] text-balance text-ink-primary">{t('title')}</h1>
        <p className="mt-3 text-pretty break-keep text-ink-secondary">{t('intro')}</p>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 pt-6 pb-6">
        <div role="group" aria-label={t('scope_label')} className="inline-flex">
          {SCOPES.map((s) => (
            <button key={s} type="button" aria-pressed={scope === s} className={SCOPE_BTN} onClick={() => change(s, sort)}>
              {t(`tab_${s}`)}
            </button>
          ))}
        </div>
        <div role="group" aria-labelledby="feed-sort-label" className="flex flex-wrap items-center gap-2">
          <span id="feed-sort-label" className="landing-micro mr-1 text-ink-secondary">
            {t('sort_label')}
          </span>
          {SORTS.map((s) => (
            <button key={s} type="button" aria-pressed={sort === s} className={SORT_BTN} onClick={() => change(scope, s)}>
              {t(`sort_${s}`)}
            </button>
          ))}
        </div>
      </div>

      {needsSignIn ? (
        <div className="py-12 text-center">
          <p className="mb-4 text-ink-secondary">{t('following_signin')}</p>
          <button
            type="button"
            className="btn-fill btn-shade inline-flex min-h-11 items-center justify-center rounded-(--btn-radius) px-8 font-semibold"
            onClick={() => router.push(signInHref(locale))}
          >
            {t('sign_in')}
          </button>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-4" aria-busy={!!loading}>
            {firstLoad && [0, 1, 2].map((i) => <SkeletonCard key={i} />)}
            {items.map((log) => {
              const isOwn = !!user && !!log.author_username && log.author_username === username;
              const report = () => openReviewReport(log.id, log.cafe_id);
              return (
                <CoffeeLogCard
                  key={log.id}
                  log={log}
                  cafeName={log.cafe_name}
                  cafeSlug={log.cafe_slug}
                  variant="feed"
                  footer={
                    <LogComments
                      log={log}
                      onReportComment={openCommentReport}
                      trailing={
                        /* 36px of icon, 44px of target, same band as the vote pair. */
                        <button
                          type="button"
                          onClick={report}
                          aria-label={t('report')}
                          title={t('report')}
                          className="relative inline-flex h-9 w-9 items-center justify-center rounded-(--radius-pill) text-ink-secondary transition-colors hover:text-ink-primary active:text-ink-primary before:absolute before:-inset-1 before:content-['']"
                        >
                          <Flag className="h-4 w-4" aria-hidden />
                        </button>
                      }
                    >
                      <LogVoteBar log={log} isOwn={isOwn} onReport={report} />
                    </LogComments>
                  }
                />
              );
            })}
          </div>

          {/* Empty says why and offers the next step: log a cup, or widen to everyone. */}
          {!loading && !error && items.length === 0 && (
            <div className="space-y-5 py-12 text-center">
              <p className="text-ink-secondary">{t(scope === 'all' ? 'empty_all' : 'empty_following')}</p>
              {scope === 'all' ? (
                <Link
                  href={`/${locale}/discover/dropbean`}
                  className="btn-fill btn-shade inline-flex min-h-11 items-center justify-center rounded-(--btn-radius) px-8 font-semibold"
                >
                  {t('empty_all_action')}
                </Link>
              ) : (
                <button
                  type="button"
                  className="control-flat min-h-11 rounded-(--radius-pill) px-5 text-sm font-medium"
                  onClick={() => change('all', sort)}
                >
                  {t('empty_following_action')}
                </button>
              )}
            </div>
          )}
          {error && (
            <div className="py-6 text-center">
              <p className="mb-3 text-ink-secondary">{t('load_failed')}</p>
              <button
                type="button"
                className="control-flat min-h-11 rounded-(--radius-pill) px-5 text-sm font-medium"
                onClick={() => load(items.length === 0, cursor)}
              >
                {t('retry')}
              </button>
            </div>
          )}
          <div ref={sentinel} className="h-px" />
          <p role="status" className={firstLoad ? 'sr-only' : 'landing-micro py-6 text-center text-ink-secondary'}>
            {status}
          </p>
        </>
      )}

      <ReportModal
        isOpen={modalState.isOpen}
        onClose={closeModal}
        targetType={modalState.targetType}
        targetId={modalState.targetId}
        targetUrl={modalState.targetUrl}
      />
    </div>
  );
}
