import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { getFeed } from '@/lib/api/community';
import { buildAlternateLanguages, buildCanonical, type Locale } from '@/lib/seo';
import type { FeedResponse } from '@/types/api';
import CommunityFeedClient from './CommunityFeedClient';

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

export default async function CommunityPage() {
  // First page for crawlers; on failure the client loads it itself.
  let initial: FeedResponse = { items: [], next_cursor: null };
  let failed = false;
  try {
    initial = await getFeed({ scope: 'all', sort: 'latest' }, { anonymous: true });
  } catch (err) {
    console.error('community feed SSR failed', err);
    failed = true;
  }
  return <CommunityFeedClient initial={initial} initialFailed={failed} />;
}
