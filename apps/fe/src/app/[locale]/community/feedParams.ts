/*
  The tab and the order live in the URL so a refresh, a shared link or the way back
  from signing in lands on the same list. Shared by the server page, which fetches
  the first page for them, and the client, which keeps the URL in step.
*/
export type Scope = 'all' | 'following';
export type Sort = 'latest' | 'week' | 'month';

export const SCOPES: Scope[] = ['all', 'following'];
export const SORTS: Sort[] = ['latest', 'week', 'month'];

export const parseScope = (raw: unknown): Scope => (SCOPES.includes(raw as Scope) ? (raw as Scope) : 'all');
export const parseSort = (raw: unknown): Sort => (SORTS.includes(raw as Sort) ? (raw as Sort) : 'latest');

/* Defaults are left out, so the plain feed keeps its plain address. */
export function feedQuery(scope: Scope, sort: Sort): string {
  const qs = new URLSearchParams();
  if (scope !== 'all') qs.set('scope', scope);
  if (sort !== 'latest') qs.set('sort', sort);
  const s = qs.toString();
  return s ? `?${s}` : '';
}
