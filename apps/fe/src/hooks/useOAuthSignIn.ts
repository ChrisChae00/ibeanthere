import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { createClient } from '@/shared/lib/supabase/client';
import { useErrorTranslator } from './useErrorTranslator';

type OAuthProvider = 'google' | 'facebook';

interface UseOAuthSignInReturn {
  isLoading: boolean;
  error: string;
  signInWithOAuth: (provider: OAuthProvider, locale: string, collectionToken?: string, nextPath?: string) => Promise<void>;
  clearError: () => void;
}

export function useOAuthSignIn(): UseOAuthSignInReturn {
  // The `auth.errors` block is empty in both catalogs; the shared `errors` one is
  // where every other caller reads this message from.
  const t = useTranslations('errors');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  
  const supabase = createClient();
  const { translateError } = useErrorTranslator();

  const signInWithOAuth = async (provider: OAuthProvider, locale: string, collectionToken?: string, nextPath?: string) => {
    setIsLoading(true);
    setError('');

    try {
      // Force localhost in development to prevent redirect to production
      const origin = process.env.NODE_ENV === 'development' 
        ? 'http://localhost:3000' 
        : window.location.origin;
      
      // Store locale in sessionStorage for callback to use
      // (query params in redirectTo cause Supabase URL matching to fail)
      try {
        sessionStorage.setItem('oauth_redirect_locale', locale);
        if (collectionToken) sessionStorage.setItem('oauth_collection_token', collectionToken);
        else sessionStorage.removeItem('oauth_collection_token');
        // Same channel for the return path; the redirect page validates it again on read.
        if (nextPath) sessionStorage.setItem('oauth_next_path', nextPath);
        else sessionStorage.removeItem('oauth_next_path');
      } catch (storageErr) {
        // Blocked storage only loses the return trip; sign-in itself still goes ahead.
        console.error('OAuth could not save its return state', storageErr);
      }
      
      const redirectTo = `${origin}/auth/callback`;
      
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo,
        },
      });

      if (error) {
        setError(translateError(error.message));
      }
    } catch (err) {
      console.error('OAuth sign-in failed', err);
      setError(t('unknown'));
    } finally {
      setIsLoading(false);
    }
  };

  const clearError = () => {
    setError('');
  };

  return {
    isLoading,
    error,
    signInWithOAuth,
    clearError,
  };
}
