import Link from 'next/link';
import { ChevronDown } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import type { CoffeeCategory, CoffeeDrink, Locale } from '@/data/coffee/types';
import { brewingRecipes } from '@/data/coffee/recipes';
import MapPrompt from './MapPrompt';
import RevealSection from './RevealSection';
import BrewingIntro from './BrewingIntro';
import BrewingSteps from './BrewingSteps';
import { getGuidePhoto, GuidePhoto, GuidePhotoCredit } from './GuidePhoto';
import { DrinkList, SourceNote, TEXT_LINK, formatDay } from './GuideParts';
import sourceStyles from './ParagraphSources.module.css';

/*
  One drink, readable from a cold start: the answer first, the facts that define it,
  then one section per question the page answers. Content stays in the server HTML;
  brewing paragraphs reveal individually, with the heading on the first paragraph.
*/
export default async function CoffeeDrinkDetail({
  drink,
  category,
  related,
  locale,
}: {
  drink: CoffeeDrink;
  category: CoffeeCategory;
  related: CoffeeDrink[];
  locale: string;
}) {
  const t = await getTranslations({ locale, namespace: 'learn.coffee' });
  const loc = locale as Locale;
  const copy = drink.content[loc];
  const guideHref = `/${locale}/learn/coffee`;
  const sourceLabel = (count: number) => (count > 1 ? t('sources') : t('source'));
  const isBrewing = category.id === 'brewing';
  const Intro = isBrewing ? BrewingIntro : PlainIntro;
  const recipe = brewingRecipes[drink.slug];
  let photoCount = 0;

  return (
    <article className="paper-grain mx-auto max-w-3xl break-keep px-4 pb-20 pt-8 sm:px-6">
      <Intro key={drink.slug}>
      <nav aria-label={t('breadcrumbRoot')}>
        <ol className="landing-micro flex flex-wrap items-center gap-x-2 gap-y-1 text-ink-secondary">
          <li>
            <Link href={guideHref} className={`${TEXT_LINK} text-ink-secondary`}>
              {t('breadcrumbRoot')}
            </Link>
          </li>
          <li aria-hidden>/</li>
          <li>
            <Link href={`${guideHref}#${category.id}`} className={`${TEXT_LINK} text-ink-secondary`}>
              {category.content[loc].name}
            </Link>
          </li>
        </ol>
      </nav>

      <header className="mt-8">
        <h1 className="landing-display text-[clamp(2.75rem,9vw,5rem)] text-ink-primary">{copy.name}</h1>
        {copy.aka && <p className="mt-4 text-sm text-ink-secondary">{copy.aka}</p>}
        <p className="mt-6 text-xl leading-relaxed text-ink-primary">{copy.summary}</p>
        {!!copy.summarySources?.length && (
          <ParagraphSources collapsible={isBrewing} label={t('sources')}>
            <SourceNote ids={copy.summarySources} label={isBrewing ? undefined : sourceLabel(copy.summarySources.length)} className="" />
          </ParagraphSources>
        )}
      </header>
      </Intro>

      <RevealSection enabled={category.id === 'brewing'} aria-labelledby="at-a-glance" className="mt-10">
        <h2 id="at-a-glance" className="landing-micro text-ink-secondary">
          {t('atAGlance')}
        </h2>
        <dl className="mt-3 divide-y divide-edge-rule border-y border-edge-rule">
          {copy.facts.map(fact => (
            <div key={fact.label} className="grid gap-x-6 gap-y-0.5 py-3 sm:grid-cols-[11rem_1fr]">
              <dt className="text-sm text-ink-secondary">{fact.label}</dt>
              <dd className="text-ink-primary">{fact.value}</dd>
            </div>
          ))}
        </dl>
      </RevealSection>

      {copy.sections.map(section => (
        <section key={`${drink.slug}-${section.id}`} id={section.id} aria-labelledby={`${section.id}-heading`} className="mt-14 scroll-mt-[calc(var(--nav-h)+2rem)]">
          {section.body.map((paragraph, i) => {
            const photo = getGuidePhoto(drink.slug, section.id, i);
            const numberedPhoto = photo ? { photo, number: ++photoCount } : undefined;
            return (
            <RevealSection key={i} enabled={category.id === 'brewing'} className={i > 0 ? 'mt-4' : ''}>
              {i === 0 && (
                <h2 id={`${section.id}-heading`} className="font-display text-2xl leading-snug text-ink-primary sm:text-3xl">
                  {section.heading}
                </h2>
              )}
              <div className={`flow-root ${i === 0 ? 'mt-4' : ''}`}>
                {numberedPhoto && <GuidePhoto {...numberedPhoto} locale={locale} />}
                <p className="max-w-[65ch] text-[1.0625rem] leading-[1.75] text-ink-primary">{paragraph.text}</p>
                {(paragraph.sources?.length || numberedPhoto) ? (
                  <ParagraphSources collapsible={isBrewing} label={t('sources')}>
                    <SourceNote ids={paragraph.sources} label={isBrewing ? undefined : sourceLabel(paragraph.sources?.length ?? 0)} className="" />
                    {numberedPhoto && <GuidePhotoCredit {...numberedPhoto} locale={locale} />}
                  </ParagraphSources>
                ) : null}
              </div>
            </RevealSection>
            );
          })}
        </section>
      ))}

      {recipe && (
        <RevealSection className="mt-14">
          <BrewingSteps key={drink.slug} slug={drink.slug} locale={loc} recipe={recipe} />
        </RevealSection>
      )}

      {related.length > 0 && (
        <section aria-labelledby="read-next" className="mt-16">
          <h2 id="read-next" className="landing-micro mb-3 text-ink-secondary">
            {t('readNext')}
          </h2>
          <DrinkList drinks={related} locale={locale} />
        </section>
      )}

      <MapPrompt
        locale={locale}
        text={category.cta === 'beans' ? t('ctaBeans') : t('ctaCafe')}
        button={t('ctaButton')}
        cta={category.cta}
        page="drink"
      />

      <footer className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-secondary">
        <p>
          {t.rich('checked', {
            date: formatDay(drink.reviewed, locale),
            time: chunks => <time dateTime={drink.reviewed}>{chunks}</time>,
          })}
        </p>
        <Link href={guideHref} className={`${TEXT_LINK} text-ink-secondary`}>
          {t('backToGuide')}
        </Link>
      </footer>
    </article>
  );
}

function PlainIntro({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

function ParagraphSources({
  children,
  collapsible,
  label,
}: {
  children: React.ReactNode;
  collapsible: boolean;
  label: string;
}) {
  if (!collapsible) return <div className="mt-2 space-y-2">{children}</div>;

  return (
    <details className={`group mt-2 ${sourceStyles.accordion}`}>
      <summary className="flex w-fit cursor-pointer list-none items-center gap-1 rounded-sm py-1 text-xs font-semibold text-ink-secondary hover:text-ink-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand [&::-webkit-details-marker]:hidden">
        {label}
        <ChevronDown aria-hidden className="size-3 motion-safe:transition-transform group-open:rotate-180" />
      </summary>
      <div className={`mt-1 space-y-2 border-s border-edge-rule ps-3 ${sourceStyles.panel}`}>{children}</div>
    </details>
  );
}
