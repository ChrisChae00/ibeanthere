'use client';

import { useState, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { AlertCircle, Coffee, SlidersHorizontal } from 'lucide-react';
import BlacklistManager from './BlacklistManager';
import TraitSuggestionsList from './TraitSuggestionsList';
import AllCafesList from './AllCafesList';
import DownvotesList from './DownvotesList';
import { getAdminReportsRepository, ReportsList } from '@/features/admin';

type Tab = 'cafes' | 'traits' | 'reports' | 'cafe_blacklist' | 'user_blacklist' | 'downvotes';
type CafeSubTab = 'pending' | 'all';

export default function AdminDashboardClient() {
  const t = useTranslations('admin');
  const [activeTab, setActiveTab] = useState<Tab>('cafes');
  const [cafeSubTab, setCafeSubTab] = useState<CafeSubTab>('pending');
  const [pendingReportsCount, setPendingReportsCount] = useState(0);
  const mapText = useTranslations('map.filters');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const fetchCount = async () => {
      try {
        const repository = getAdminReportsRepository();
        const count = await repository.getPendingCount();
        setPendingReportsCount(count);
      } catch {
        // Silently fail - badge just won't show
      }
    };
    fetchCount();
  }, []);

  return (
    <div>
      {/* Navigation Tabs */}
      <div className="flex items-center gap-4 mb-8 border-b border-border overflow-x-auto">
        {(['cafe_blacklist', 'user_blacklist', 'downvotes'] as const).map(tab => <button key={tab} onClick={() => setActiveTab(tab)} aria-pressed={activeTab === tab} className={`px-4 py-3 whitespace-nowrap border-b-2 ${activeTab === tab ? 'border-primary' : 'border-transparent'}`}>{t(tab)}</button>)}
        <button
          onClick={() => setActiveTab('cafes')}
          className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'cafes'
              ? 'border-primary text-primary'
              : 'border-transparent text-ink-secondary hover:text-text'
          }`}
        >
          <Coffee size={18} />
          {t('cafes_tab')}
        </button>

        <button
          onClick={() => setActiveTab('traits')}
          className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'traits'
              ? 'border-primary text-primary'
              : 'border-transparent text-ink-secondary hover:text-text'
          }`}
        >
          <SlidersHorizontal size={18} />
          {t('trait_suggestions')}
        </button>

        <button
          onClick={() => setActiveTab('reports')}
          className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
            activeTab === 'reports'
              ? 'border-primary text-primary'
              : 'border-transparent text-ink-secondary hover:text-text'
          }`}
        >
          <AlertCircle size={18} />
          {t('reports.page_title')}
          {pendingReportsCount > 0 && (
            <span className="ml-1 px-2 py-0.5 text-xs font-semibold rounded-full bg-error text-white">
              {pendingReportsCount}
            </span>
          )}
        </button>
      </div>

      {/* Cafes Tab */}
      {activeTab === 'cafes' && (
        <div>
          <div className="mb-6">
            <h2 className="text-2xl font-semibold text-text mb-2">
              {t('cafes_tab')}
            </h2>
          </div>

          {/* Sub-tabs */}
          <div className="flex items-center gap-2 mb-6 overflow-x-auto">
            <button
              onClick={() => setCafeSubTab('pending')}
              className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                cafeSubTab === 'pending'
                  ? 'bg-primary text-white'
                  : 'bg-surface text-ink-secondary border border-border hover:text-text'
              }`}
            >
              {t('sub_tab_pending')}
            </button>
            <button
              onClick={() => setCafeSubTab('all')}
              className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                cafeSubTab === 'all'
                  ? 'bg-primary text-white'
                  : 'bg-surface text-ink-secondary border border-border hover:text-text'
              }`}
            >
              {t('sub_tab_all')}
            </button>
          </div>

          <input type="search" aria-label={mapText('search_placeholder')} placeholder={mapText('search_placeholder')} value={search} onChange={e => setSearch(e.target.value)} maxLength={100} className="h-11 w-full mb-4 rounded border border-border bg-surface px-3" />
          <AllCafesList key={`${cafeSubTab}:${query}`} query={query} initialStatus={cafeSubTab === 'pending' ? 'pending' : 'all'} />
        </div>
      )}

      {activeTab === 'traits' && (
        <div>
          <div className="mb-6">
            <h2 className="text-2xl font-semibold text-text mb-2">{t('trait_suggestions')}</h2>
          </div>
          <TraitSuggestionsList />
        </div>
      )}

      {/* Reports Tab */}
      {activeTab === 'cafe_blacklist' && <BlacklistManager key="cafes" kind="cafes" />}
      {activeTab === 'user_blacklist' && <BlacklistManager key="users" kind="users" />}
      {activeTab === 'downvotes' && <DownvotesList />}
      {activeTab === 'reports' && (
        <div>
          <div className="mb-6">
            <h2 className="text-2xl font-semibold text-text mb-2">
              {t('reports.page_title')}
            </h2>
            <p className="text-textSecondary text-sm">
              {t('reports.page_description')}
            </p>
          </div>
          <ReportsList />
        </div>
      )}
    </div>
  );
}
