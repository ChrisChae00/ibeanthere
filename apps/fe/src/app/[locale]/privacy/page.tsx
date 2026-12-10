import { getTranslations } from 'next-intl/server';

export const revalidate = 86400;

/* Sections that name a third party owe the reader that party's own policy. Second one
   of these, so it stops being an `if` on a literal section name. */
const POLICY_LINKS: Record<string, string> = {
  google_maps: 'https://policies.google.com/privacy',
  analytics: 'https://posthog.com/privacy',
};

export default async function PrivacyPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'legal.privacy' });
  const tLegal = await getTranslations({ locale, namespace: 'legal' });

  const sections = [
    'intro',
    'collection',
    'public_info',
    'use',
    'sharing',
    'third_party_info',
    'anti_spam',
    'children',
    'international',
    'security',
    'retention',
    'rights',
    'changes',
    'google_maps',
    'analytics',
    'contact'
  ];

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <h1 className="text-3xl font-bold mb-6">{t('title')}</h1>
      
      <div className="prose prose-slate dark:prose-invert max-w-none">
        
        {/* Helper for non-English users */}
        <div className="bg-background p-4 rounded-sm border border-border mb-8 text-sm text-ink-secondary">
          <p>{tLegal('disclaimer_translation')}</p>
          <p className="mt-2 text-xs opacity-70">
            {tLegal('last_updated', { date: '2026-12-09' })}
          </p>
        </div>

        <div className="bg-surface-raised p-8 rounded-lg shadow-xs border border-border space-y-8">
          {/* Introduction */}
          <div>
            <h2 className="text-xl font-semibold mb-3">{t('intro.title')}</h2>
            <p>{t('intro.content')}</p>
          </div>

          {/* Special Section for Collection (has subsections) */}
          <div>
            <h2 className="text-xl font-semibold mb-3">{t('collection.title')}</h2>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                <strong>{t('collection.sections.personal_label')}</strong>{' '}
                {t('collection.sections.personal_text')}
              </li>
              <li>
                <strong>{t('collection.sections.location_label')}</strong>{' '}
                {t('collection.sections.location_text')}
              </li>
              <li>
                <strong>{t('collection.sections.usage_label')}</strong>{' '}
                {t('collection.sections.usage_text')}
              </li>
            </ul>
          </div>

          {/* Standard Sections */}
          {sections.slice(2).map((section) => (
            <div key={section}>
              <h2 className="text-xl font-semibold mb-3">{t(`${section}.title`)}</h2>
              <p className="whitespace-pre-wrap">{t(`${section}.content`)}</p>
              {POLICY_LINKS[section] ? (
                <a
                  href={POLICY_LINKS[section]}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-block underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  {t(`${section}.link_label`)}
                </a>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
