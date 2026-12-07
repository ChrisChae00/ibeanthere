'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import Link from 'next/link';
import { getCafePath } from '@/lib/utils/slug';
import { API_BASE_URL, apiFetch, getAuthHeaders, handleResponse } from '@/lib/api/client';

const PAGE_SIZE = 50;

type Downvote = { id: string; user_id: string; visit_id: string; cafe_id: string | null; reason: string | null; comment: string | null; created_at: string; retracted_at: string | null; username: string | null };
type Voter = { voter_id: string; total: number; active: number; last_30d: number; last_at: string | null; username: string | null };

async function request<T>(path: string): Promise<T> {
  return handleResponse<T>(await apiFetch(`${API_BASE_URL}/api/v1/admin/downvotes${path}`, {
    method: 'GET', headers: await getAuthHeaders(), cache: 'no-store',
  }));
}

const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : '');

export default function DownvotesList() {
  const t = useTranslations('admin');
  const c = useTranslations('community');
  const locale = useLocale();
  const [voters, setVoters] = useState<Voter[]>([]);
  const [voterPage, setVoterPage] = useState(1);
  const [voterLoading, setVoterLoading] = useState(true);
  const [voterError, setVoterError] = useState('');
  const [rows, setRows] = useState<Downvote[]>([]);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<{ id: string; name: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setVoterLoading(true);
    setVoterError('');
    request<Voter[]>(`/voters?page=${voterPage}`).then(data => { if (!cancelled) setVoters(data); })
      .catch(err => { console.error('downvote voters load failed', err); if (!cancelled) { setVoters([]); setVoterError(t('downvotes_error')); } })
      .finally(() => { if (!cancelled) setVoterLoading(false); });
    return () => { cancelled = true; };
  }, [voterPage, version, t]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    request<Downvote[]>(`?page=${page}${filter ? `&voter_id=${encodeURIComponent(filter.id)}` : ''}`).then(data => { if (!cancelled) setRows(data); })
      .catch(err => { console.error('downvotes load failed', err); if (!cancelled) { setRows([]); setError(t('downvotes_error')); } })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [page, filter, version, t]);

  const pick = (v: Voter) => { setFilter({ id: v.voter_id, name: v.username || v.voter_id }); setPage(1); };
  const pager = (p: number, set: (n: number) => void, count: number, busy: boolean) => (
    <div className="flex gap-4"><button disabled={p === 1 || busy} onClick={() => set(p - 1)}>{t('previous')}</button><span>{p}</span><button disabled={count < PAGE_SIZE || busy} onClick={() => set(p + 1)}>{t('next')}</button></div>
  );

  return <div className="space-y-8">
    <section className="space-y-3">
      <h2 className="text-xl font-semibold">{t('downvotes_voters')}</h2>
      {voterError && <p role="alert" className="text-error">{voterError} <button onClick={() => setVersion(v => v + 1)}>{t('retry')}</button></p>}
      {voterLoading ? <p role="status">{t('loading')}</p> : <div className="overflow-x-auto"><table className="w-full text-left text-sm">
        <thead><tr><th className="p-2">{t('downvotes_user')}</th><th className="p-2">{t('downvotes_last_30d')}</th><th className="p-2">{t('downvotes_active')}</th><th className="p-2">{t('downvotes_total')}</th><th className="p-2">{t('downvotes_last_at')}</th></tr></thead>
        <tbody>
          {!voters.length && !voterError && <tr><td className="p-2" colSpan={5}>{t('downvotes_voters_empty')}</td></tr>}
          {voters.map(v => <tr key={v.voter_id} className={`border-t border-border ${filter?.id === v.voter_id ? 'bg-surface' : ''}`}>
            <td className="p-2"><button className="min-h-11 underline break-all text-left" aria-pressed={filter?.id === v.voter_id} onClick={() => pick(v)}>{v.username || v.voter_id}</button></td>
            <td className="p-2">{v.last_30d}</td><td className="p-2">{v.active}</td><td className="p-2">{v.total}</td><td className="p-2">{fmt(v.last_at)}</td>
          </tr>)}
        </tbody>
      </table></div>}
      {pager(voterPage, setVoterPage, voters.length, voterLoading)}
    </section>

    <section className="space-y-3">
      <h2 className="text-xl font-semibold">{t('downvotes_list')}</h2>
      {filter && <p className="flex flex-wrap items-center gap-3">{t('downvotes_filtered_by', { name: filter.name })}
        <button className="border rounded px-3 min-h-11" onClick={() => { setFilter(null); setPage(1); }}>{t('downvotes_clear_filter')}</button></p>}
      {error && <p role="alert" className="text-error">{error} <button onClick={() => setVersion(v => v + 1)}>{t('retry')}</button></p>}
      {loading ? <p role="status">{t('loading')}</p> : <ul className="space-y-3">
        {!rows.length && !error && <li>{t('downvotes_empty')}</li>}
        {rows.map(r => <li key={r.id} className="border rounded p-4 space-y-1">
          <p className="text-sm"><time>{fmt(r.created_at)}</time> · <span className="font-semibold break-all">{r.username || r.user_id}</span>
            {r.retracted_at && <span className="ml-2 text-ink-secondary">({t('downvotes_retracted')})</span>}</p>
          <p>{r.reason ? c(`reason_${r.reason}`) : ''}</p>
          {r.comment && <p className="break-words">{r.comment}</p>}
          <p className="text-xs text-ink-secondary" title={r.visit_id}>{t('downvotes_log')}: {r.cafe_id ? <Link className="underline" href={getCafePath({ id: r.cafe_id }, locale)}>{r.visit_id.slice(0, 8)}</Link> : r.visit_id.slice(0, 8)}</p>
        </li>)}
      </ul>}
      {pager(page, setPage, rows.length, loading)}
    </section>
  </div>;
}
