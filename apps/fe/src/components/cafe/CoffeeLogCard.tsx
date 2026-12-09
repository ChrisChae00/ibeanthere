'use client';

import { useState, useEffect, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { CoffeeLog } from '@/types/api';
import { Card } from '@/shared/ui';
import dynamic from 'next/dynamic';
import { StarRating } from '@/shared/ui';
import { Avatar, CoffeeBean, LocationIcon } from '@/shared/ui';

const ImageLightbox = dynamic(() => import('@/shared/ui/ImageLightbox'), { ssr: false });
import { useAuth } from '@/hooks/useAuth';
import { getCafeDetail } from '@/lib/api/cafes';
import { getCafePath } from '@/lib/utils/slug';

// Feed logs carry no user_id / is_public / anonymous, so the card treats them as optional.
type CardLog = Omit<CoffeeLog, 'user_id' | 'is_public' | 'anonymous'> & Partial<Pick<CoffeeLog, 'user_id' | 'anonymous'>>;

interface CoffeeLogCardProps<L extends CardLog> {
  log: L;
  onEdit?: (log: L) => void;
  onDelete?: (logId: string) => void;
  cafeName?: string;
  cafeSlug?: string | null;
  hideCafeName?: boolean;
  hideUserInfo?: boolean;
  footer?: ReactNode;
  /** `feed` leads with the cup, then the cafe, the author and what they wrote. */
  variant?: 'default' | 'feed';
}

export default function CoffeeLogCard<L extends CardLog>({ log, onEdit, onDelete, cafeName, cafeSlug, hideCafeName = false, hideUserInfo = false, footer, variant = 'default' }: CoffeeLogCardProps<L>) {
  const t = useTranslations('cafe.log');
  const params = useParams();
  const locale = params.locale as string;
  const { user } = useAuth();
  const isOwner = !!log.user_id && user?.id === log.user_id;
  const [cafe, setCafe] = useState<{ name: string; slug?: string } | null>(
    cafeName ? { name: cafeName, slug: cafeSlug ?? undefined } : null
  );
  const [isLoadingCafe, setIsLoadingCafe] = useState(!cafeName);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  
  /*
    Only the taste sliders are foldable now. The workspace block and its two JSON
    parsers are gone with the columns that fed them -- wifi and outlets described a
    place to sit, which is not what this app remembers.
  */
  const TASTE_FIELDS = [
    ['overall_taste', log.overall_taste_rating],
    ['aroma', log.aroma_rating],
    ['acidity', log.acidity_rating],
    ['sweetness', log.sweetness_rating],
    ['bitterness', log.bitterness_rating],
    ['body', log.body_rating],
    ['aftertaste', log.aftertaste_rating],
  ] as const;

  const tasteNotes = TASTE_FIELDS.filter(([, value]) => value !== undefined && value !== null);

  useEffect(() => {
    if (cafeName || !log.cafe_id) {
      if (cafeName) {
        setCafe({ name: cafeName, slug: cafeSlug ?? undefined });
        setIsLoadingCafe(false);
      }
      return;
    }

    const fetchCafe = async () => {
      try {
        setIsLoadingCafe(true);
        const cafeData = await getCafeDetail(log.cafe_id);
        setCafe({ name: cafeData.name, slug: cafeData.slug });
      } catch (error) {
        console.error('Failed to fetch cafe:', error);
        setCafe({ name: t('unknown_cafe') });
      } finally {
        setIsLoadingCafe(false);
      }
    };

    fetchCafe();
  }, [log.cafe_id, cafeName, cafeSlug]); // eslint-disable-line react-hooks/exhaustive-deps

  const formatRelativeDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) {
      return t('today');
    } else if (diffDays === 1) {
      return t('yesterday');
    } else if (diffDays < 7) {
      return t('days_ago', { count: diffDays });
    } else {
      // The reader's own calendar and clock, not the UTC day the ISO string carries.
      return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(date);
    }
  };

  // The server renders in its own timezone and clock, so the browser's answer may differ.
  const visitDate = (
    <time dateTime={log.visited_at} className="text-xs text-ink-secondary" suppressHydrationWarning>
      {formatRelativeDate(log.visited_at)}
    </time>
  );

  const cafePath = cafe ? getCafePath({ id: log.cafe_id, slug: cafe.slug }, locale) : null;

  const formatPrice = (price: number | undefined, currency?: string) => {
    if (price === undefined || price === null) return null;
    
    const currencySymbols: Record<string, string> = {
      'USD': '$',
      'KRW': '₩',
      'EUR': '€',
      'JPY': '¥',
      'GBP': '£',
      'CNY': '¥',
      'AUD': '$',
      'CAD': '$'
    };
    
    // If currency is provided, use it
    if (currency && currencySymbols[currency]) {
      return `${currencySymbols[currency]}${price}`;
    }
    
    // If currency is provided but not in our list, use it as-is
    if (currency) {
      return `${currency} ${price}`;
    }
    
    /* No stored currency: the bare number. Guessing from the reader's browser put a
       Seoul cafe's 5000 in dollars for anybody reading in English. */
    return price.toString();
  };

  const authorName = log.anonymous ? null : (log.author_display_name || null);
  const photoCount = log.photo_urls?.length ?? 0;
  const photoAlt = (index: number) => {
    const values = { author: authorName ?? '', cafe: cafe?.name ?? '', n: index + 1, total: photoCount };
    if (authorName && cafe) return t('photo_alt_by_at', values);
    if (cafe) return t('photo_alt_at', values);
    if (authorName) return t('photo_alt_by', values);
    return t('photo_alt', values);
  };

  // Parse atmosphere_tags if it's a string (JSONB from database)
  let tags = log.atmosphere_tags;
  if (typeof tags === 'string') {
    try {
      tags = JSON.parse(tags);
    } catch {
      tags = [];
    }
  }
  const tagList = Array.isArray(tags) ? tags : [];

  const cupIcon = (
    <svg 
      width="14" 
      height="14" 
      viewBox="0 0 142 96" 
      fill="none" 
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0"
      aria-hidden
    >
      <path d="M27.15 88.25 c-3.50 -1.50 -4.10 -6.45 -1.10 -8.95 l1.55 -1.30 45.45 0 c48.90 0 47.60 -0.05 48.95 2.45 1 1.95 0.60 4.90 -0.95 6.65 l-1.45 1.65 -45.45 0.10 c-38.30 0.10 -45.65 0 -47 -0.60z" fill="currentColor"/>
      <path d="M53.65 72 c-4.05 -0.85 -8.30 -3.65 -10.40 -7 -2.60 -4.15 -2.75 -5.55 -2.75 -27.80 0 -12.20 0.20 -21.15 0.50 -21.90 0.25 -0.70 1.20 -1.75 2.10 -2.30 1.60 -0.95 2.55 -1 35.40 -1 19 0 35 0.20 36.65 0.50 16.30 2.65 23.90 21.55 13.90 34.65 -4.25 5.60 -9.45 8.15 -17.70 8.75 l-5.10 0.35 -0.35 2.40 c-0.90 6.50 -6.45 12.10 -13.10 13.30 -3.50 0.65 -35.95 0.65 -39.15 0.05z m61.05 -27.55 c4.70 -1.20 7.80 -5.45 7.80 -10.80 0 -6.30 -5.05 -10.65 -12.30 -10.65 l-3.65 0 -0.15 10.80 c-0.10 5.95 -0.05 10.90 0.05 11 0.45 0.40 6.20 0.20 8.25 -0.35z" fill="currentColor"/>
    </svg>
  );

  /*
    Only a purchase says so. Drinking is what almost every log is, and a chip
    on all of them labels the ordinary -- it reads as noise and pushes the
    rating and the tags along. A drink log already looks like one: it has
    stars and a coffee type. What needs saying is the exception.
  */
  const modeChip = log.mode === 'purchase' && (
    <span className="landing-micro rounded-(--radius-pill) border border-edge-rule px-2 py-1 text-ink-secondary">
      {t('mode_purchase')}
    </span>
  );

  /* No stars at all on a log with no rating: an empty five would read as
     "rated zero", and a purchase is not a bad cup. No plate behind them either:
     a filled chip inside the card was a panel inside a panel. */
  const ratingEl = log.rating ? <StarRating rating={log.rating} size="sm" /> : null;

  const wantAgainEl = log.want_again !== undefined && log.want_again !== null && (
    <span className="inline-block rounded-(--radius-pill) border border-edge-rule px-2 py-1 text-xs text-ink-secondary">
      {t(log.want_again ? 'want_again_yes_label' : 'want_again_no_label')}
    </span>
  );

  /* Beside the author's name in the feed. Having already come back outranks saying
     they would: only the feed knows the first, and never for anonymous logs. */
  const returned = 'author_returned' in log && log.author_returned === true;
  const authorChip = variant === 'feed' && (returned || (log.want_again !== undefined && log.want_again !== null)) && (
    <span className="inline-block rounded-(--radius-pill) border border-edge-rule px-1.5 py-0.5 text-xs text-ink-secondary">
      {t(returned ? 'returning_customer' : log.want_again ? 'want_again_yes_label' : 'want_again_no_label')}
    </span>
  );

  // Hashtags, not chips: the form a feed search can later file and find logs by.
  const tagsEl = tagList.length > 0 && (
    <div className="flex flex-wrap gap-x-2 gap-y-1">
      {tagList.map((tag) => (
        <span key={tag} className="text-sm text-ink-secondary">
          #{t(`atmosphere_${tag}`).replace(/\s+/g, '')}
        </span>
      ))}
    </div>
  );

  // Ink, not a brand slab: the one fill on a view belongs to its primary action.
  const coffeeTypeEl = log.coffee_type && (
    <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-primary">
      {cupIcon}
      {log.coffee_type}
    </span>
  );

  const priceEl = log.price !== undefined && log.price !== null && (
    <span className="text-sm font-medium text-ink-primary">
      {formatPrice(log.price, log.price_currency) ?? log.price}
    </span>
  );

  /* Which bean. The catalogue name when the reader linked one, otherwise what
     they wrote off the bag -- a smaller claim, still worth showing. Labelled,
     because a roaster's bean name alone reads like a second cafe. */
  const beanEl = (log.bean || log.bean_name_raw) && (
    <p className="flex items-center gap-1.5 text-sm text-ink-primary">
      <span aria-hidden className="shrink-0 text-ink-secondary"><CoffeeBean size="inherit" className="size-3.5" /></span>
      <span className="sr-only">{t('bean_label')}</span>
      {log.bean
        ? `${log.bean.name}${log.bean.roaster_name ? ` · ${log.bean.roaster_name}` : ''}`
        : log.bean_name_raw}
    </p>
  );

  const dessertEl = log.dessert && (
    <p className="text-xs text-ink-secondary">
      {t('dessert')}: {log.dessert}
    </p>
  );

  // Body text, not a boxed quote: a bordered box here was a card inside the card.
  const commentEl = log.comment && (
    <p className="whitespace-pre-wrap text-pretty leading-relaxed text-ink-primary">
      {log.comment}
    </p>
  );

  /*
    Three tiles at most, the last one saying how many more there are. The old strip
    scrolled sideways with its scrollbar hidden, so nothing said there was more to
    see past the edge; the lightbox is where the rest are browsed.
  */
  const shownPhotos = log.photo_urls?.slice(0, 3) ?? [];
  const morePhotos = photoCount - shownPhotos.length;
  const photosEl = shownPhotos.length > 0 && (
    <div className="grid max-w-lg grid-cols-3 gap-2">
      {shownPhotos.map((url, index) => {
        const more = index === shownPhotos.length - 1 && morePhotos > 0;
        return (
          <button
            key={index}
            type="button"
            onClick={() => {
              setLightboxIndex(index);
              setLightboxOpen(true);
            }}
            aria-label={more ? `${photoAlt(index)}, ${t('photos_more', { count: morePhotos })}` : undefined}
            className="relative aspect-square overflow-hidden rounded-(--radius-control) cursor-pointer focus:outline-hidden focus-visible:ring-2 focus-visible:ring-brand"
          >
            {/* Lazy and off the main thread: a feed page holds twenty cards of full-size uploads. */}
            <img
              src={url}
              alt={photoAlt(index)}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover"
            />
            {more && (
              <span
                aria-hidden
                className="absolute inset-0 flex items-center justify-center bg-scrim-media/80 text-xl font-semibold text-ink-on-media"
              >
                +{morePhotos}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );

  const cafeLine = cafe && (
    <p className="flex items-center gap-1.5 text-sm text-ink-secondary">
      <LocationIcon size={16} strokeWidth={1.75} className="shrink-0" />
      {cafePath ? (
        <Link href={cafePath} className="font-medium text-ink-primary underline-offset-4 hover:underline active:underline">
          {cafe.name}
        </Link>
      ) : (
        <span className="font-medium text-ink-primary">{cafe.name}</span>
      )}
    </p>
  );

  const lightbox = photoCount > 0 && (
    <ImageLightbox
      images={log.photo_urls!.map((url, index) => ({ url, alt: photoAlt(index) }))}
      initialIndex={lightboxIndex}
      isOpen={lightboxOpen}
      onClose={() => setLightboxOpen(false)}
    />
  );

  const tastingEl = tasteNotes.length > 0 && (
    <div className="mt-4 border-t border-edge-rule pt-4">
      <button
        type="button"
        onClick={() => setShowAdvanced(!showAdvanced)}
        className="flex w-full items-center justify-between text-sm text-ink-secondary transition-colors hover:text-ink-primary"
        aria-expanded={showAdvanced}
      >
        <span>{t('tasting_notes')}</span>
        <svg
          className={`h-4 w-4 transition-transform ${showAdvanced ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {showAdvanced && (
        <dl className="mt-4 space-y-1 pl-2 text-sm text-ink-secondary">
          {tasteNotes.map(([key, value]) => (
            <div key={key} className="flex gap-2">
              <dt>{t(key)}</dt>
              <dd className="text-ink-primary">{value}/10</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );

  const hasMeta = modeChip || wantAgainEl || tagsEl || priceEl || dessertEl;

  // Who wrote it and when, and the owner's edit and delete.
  const authorRow = (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2">
        {!hideUserInfo && (
          log.anonymous || !log.author_username ? (
            <>
              <Avatar
                alt={log.anonymous ? t('anonymous') : (log.author_display_name || t('unknown_user'))}
                size="sm"
              />
              <div className="flex flex-col">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="text-sm font-medium text-ink-primary">
                    {log.anonymous ? t('anonymous') : (log.author_display_name || t('unknown_user'))}
                  </p>
                  {authorChip}
                </div>
                {variant !== 'feed' && visitDate}
              </div>
            </>
          ) : (
            <>
              <Link href={`/${locale}/profile/${log.author_username}`}>
                <Avatar
                  src={log.author_avatar_url}
                  alt={log.author_display_name || t('unknown_user')}
                  size="sm"
                  className="cursor-pointer hover:ring-2 hover:ring-brand transition-all"
                />
              </Link>
              <div className="flex flex-col items-start">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Link 
                    href={`/${locale}/profile/${log.author_username}`}
                    className="text-sm font-medium text-ink-primary hover:text-ink-primary transition-colors"
                  >
                    {log.author_display_name || t('unknown_user')}
                  </Link>
                  {authorChip}
                </div>
                {variant !== 'feed' && visitDate}
              </div>
            </>
          )
        )}
        {hideUserInfo && visitDate}
      </div>
      {isOwner && (onEdit || onDelete) && (
        <div className="flex items-center gap-2">
          {onEdit && (
            <button
              onClick={() => onEdit(log)}
              className="text-sm text-ink-primary hover:text-ink-primary hover:underline transition-colors"
            >
              {t('edit')}
            </button>
          )}
          {onDelete && (
            <button
              onClick={() => onDelete(log.id)}
              className="text-sm text-state-danger hover:underline"
            >
              {t('delete')}
            </button>
          )}
        </div>
      )}
    </div>
  );

  /*
    The feed leads with the place and when, then one line of rating, cup, bean and
    price, then who and what they said, then the pictures. The cafe page and My Logs
    keep their own order -- the cafe or the author is already given there, and their
    readers came for a different first line.
  */
  if (variant === 'feed') {
    return (
      <Card>
        <div className="space-y-1.5">
          <div className="flex items-start justify-between gap-3">
            {cafe ? (
              <p className="flex min-w-0 items-start gap-1.5 text-lg font-semibold text-ink-primary">
                <LocationIcon size={18} strokeWidth={1.75} className="mt-1 shrink-0 text-ink-secondary" />
                {cafePath ? (
                  <Link href={cafePath} className="underline-offset-4 hover:underline active:underline">
                    {cafe.name}
                  </Link>
                ) : (
                  <span>{cafe.name}</span>
                )}
              </p>
            ) : <span />}
            <span className="shrink-0 pt-1.5">{visitDate}</span>
          </div>
          {/* Rating first, then the cup, the bean and what it cost. */}
          {(ratingEl || log.coffee_type || beanEl || priceEl) && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {ratingEl}
              {log.coffee_type && (
                <p className="flex items-center gap-1.5 text-sm font-medium text-ink-primary">
                  {cupIcon}
                  {log.coffee_type}
                </p>
              )}
              {beanEl}
              {priceEl}
            </div>
          )}
        </div>

        {authorRow}

        {commentEl}

        {(modeChip || tagsEl || dessertEl) && (
          <div className="flex flex-wrap items-center gap-2">
            {modeChip}
            {tagsEl}
            {dessertEl}
          </div>
        )}

        {photosEl}

        {tastingEl}

        {footer && <div className="mt-4 border-t border-edge-rule pt-3">{footer}</div>}
        {lightbox}
      </Card>
    );
  }

  return (
    <Card>
      {/* Cafe Name */}
      {!hideCafeName && cafe && (
        <div className="pb-2 border-b border-edge-rule">
          {cafePath ? (
            <Link
              href={cafePath}
              className="text-base font-semibold text-ink-primary hover:text-ink-primary transition-colors"
            >
              {cafe.name}
            </Link>
          ) : (
            <p className="text-base font-semibold text-ink-primary">
              {isLoadingCafe ? t('loading') : cafe.name}
            </p>
          )}
        </div>
      )}

      {authorRow}

      {/* Rating & Atmosphere Tags */}
      {(modeChip || ratingEl || wantAgainEl || tagsEl) && (
        <div className="flex flex-wrap items-center gap-2">
          {modeChip}
          {ratingEl}
          {wantAgainEl}
          {tagsEl}
        </div>
      )}

      {photosEl}

      {/* Coffee Type & Price */}
      {(coffeeTypeEl || priceEl) && (
        <div className="flex items-center gap-3">
          {coffeeTypeEl}
          {priceEl}
        </div>
      )}

      {beanEl}
      {dessertEl}
      {commentEl}

      {tastingEl}

      {footer && <div className="mt-4 border-t border-edge-rule pt-3">{footer}</div>}
      {lightbox}
    </Card>
  );
}
