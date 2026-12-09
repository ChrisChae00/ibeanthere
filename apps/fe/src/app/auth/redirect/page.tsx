'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { NextIntlClientProvider, useTranslations } from 'next-intl';
import { safeNextPath } from '@/lib/utils/nextPath';
import en from '@/i18n/messages/en.json';
import ko from '@/i18n/messages/ko.json';

/*
  This page sits outside [locale], so it has no message provider of its own. It
  carries the one line it shows, in both languages, rather than the whole catalogue.
*/
const MESSAGES = {
  en: { auth: { redirecting: en.auth.redirecting } },
  ko: { auth: { redirecting: ko.auth.redirecting } },
};

function RedirectingLine() {
  const t = useTranslations('auth');
  return <p className="text-text">{t('redirecting')}</p>;
}

export default function AuthRedirectPage() {
  const router = useRouter();
  const [locale, setLocale] = useState<'en' | 'ko'>('en');

  useEffect(() => {
    // Read locale from sessionStorage (set before OAuth started)
    const locale = sessionStorage.getItem('oauth_redirect_locale') === 'ko' ? 'ko' : 'en';
    setLocale(locale);
    const token = sessionStorage.getItem('oauth_collection_token');
    sessionStorage.removeItem('oauth_collection_token');
    const next = safeNextPath(sessionStorage.getItem('oauth_next_path'));
    sessionStorage.removeItem('oauth_next_path');
    
    // Clean up
    sessionStorage.removeItem('oauth_redirect_locale');
    
    // A shared collection first, then the page sign-in started from, else the locale's home.
    router.replace(token && /^[A-Za-z0-9_-]{32}$/.test(token) ? `/${locale}/shared/${token}` : (next ?? `/${locale}`));
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-4">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        {/* No dates on this page; the zone only silences next-intl's prerender fallback error. */}
        <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]} timeZone="UTC">
          <RedirectingLine />
        </NextIntlClientProvider>
      </div>
    </div>
  );
}
