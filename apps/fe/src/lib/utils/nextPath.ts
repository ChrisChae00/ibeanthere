/*
  Where to land after signing in. The value arrives in a query string or sessionStorage,
  so anybody can write it: only a same-origin relative path is accepted. `//host` and
  `/\host` are protocol-relative to a browser, so a single leading slash is not enough
  on its own; control characters are refused because browsers strip them before
  parsing, which would turn `/\t/host` into `//host`.
*/
export function safeNextPath(raw: unknown): string | undefined {
  if (typeof raw !== 'string' || raw.length > 512) return undefined;
  if (!raw.startsWith('/') || raw.startsWith('//')) return undefined;
  if (/[\\\u0000-\u001f\u007f]/.test(raw)) return undefined;
  return raw;
}

/* The sign-in page, asked to bring the reader back to where they are now. */
export function signInHref(locale: string): string {
  const here = `${window.location.pathname}${window.location.search}`;
  return `/${locale}/signin?next=${encodeURIComponent(here)}`;
}
