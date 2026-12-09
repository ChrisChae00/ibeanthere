'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { safeNextPath } from '@/lib/utils/nextPath';

// This page sits outside [locale] with no message provider; importing the catalogues
// for one line would ship both of them to the client.
const REDIRECTING = { en: 'Taking you back…', ko: '돌아가는 중이에요…' };

export default function AuthRedirectPage() {
  const router = useRouter();
  const [locale, setLocale] = useState<'en' | 'ko'>('en');

  useEffect(() => {
    // Read locale from sessionStorage (set before OAuth started)
    let locale: 'en' | 'ko' = 'en';
    let token: string | null = null;
    let next: string | undefined;
    try {
      locale = sessionStorage.getItem('oauth_redirect_locale') === 'ko' ? 'ko' : 'en';
      token = sessionStorage.getItem('oauth_collection_token');
      next = safeNextPath(sessionStorage.getItem('oauth_next_path'));

      // Clean up
      sessionStorage.removeItem('oauth_collection_token');
      sessionStorage.removeItem('oauth_next_path');
      sessionStorage.removeItem('oauth_redirect_locale');
    } catch (err) {
      // Blocked storage must not strand the reader on the spinner; go home instead.
      console.error('OAuth redirect could not read sessionStorage', err);
    }
    setLocale(locale);

    // A shared collection first, then the page sign-in started from, else the locale's home.
    router.replace(token && /^[A-Za-z0-9_-]{32}$/.test(token) ? `/${locale}/shared/${token}` : (next ?? `/${locale}`));
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-4">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        <p className="text-text">{REDIRECTING[locale]}</p>
      </div>
    </div>
  );
}
