import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { getFeed } from '@/lib/api/community';
import { buildAlternateLanguages, buildCanonical, type Locale } from '@/lib/seo';
import type { FeedResponse } from '@/types/api';
import CommunityFeedClient from './CommunityFeedClient';
import { parseScope, parseSort } from './feedParams';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'community' });
  return {
    title: t('title'),
    description: t('description'),
    alternates: {
      canonical: buildCanonical(locale as Locale, '/community'),
      languages: buildAlternateLanguages('/community'),
    },
    openGraph: { title: t('title'), description: t('description'), type: 'website' },
  };
}

export default async function CommunityPage({
  searchParams,
}: {
  searchParams: Promise<{ scope?: string; sort?: string }>;
}) {
  const params = await searchParams;
  const scope = parseScope(params.scope);
  const sort = parseSort(params.sort);
  // First page for crawlers; on failure the client loads it itself. Following needs a
  // session the server does not have, so that tab always loads in the browser.
  let initial: FeedResponse = { items: [], next_cursor: null };
  let failed = false;
  if (scope === 'all') {
    try {
      initial = await getFeed({ scope, sort }, { anonymous: true });
    } catch (err) {
      console.error('community feed SSR failed', err);
      failed = true;
    }
  }
  return <CommunityFeedClient initial={initial} initialFailed={failed} initialScope={scope} initialSort={sort} />;
}
