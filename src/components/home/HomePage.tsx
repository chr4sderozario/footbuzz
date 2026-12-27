/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz HomePage
 * Order: Followed & live now -> Today's priority fixtures -> Top headlines (3-story strip) -> Latest news & competitions.
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowRight,
  Trophy,
  RefreshCw,
  ChevronRight,
  ChevronDown,
  Crown,
  Eye,
  EyeOff,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { footballApi } from '../../services/footballApi';
import { MatchCard } from '../matches/MatchCard';
import { CompetitionBadge } from '../common/CompetitionBadge';
import { CategoryFilterBar } from '../common/CategoryFilterBar';
import { AdSlot } from '../common/AdSlot';
import { PWAInstallButton } from '../common/PWAInstallButton';
import { SubscriptionPlansModal } from '../common/SubscriptionPlansModal';
import { LightningFootyNewsBanner } from '../news/LightningFootyNewsBanner';
import type { Match, FootballNewsItem, GlobalGenderFilter } from '../../types/football';
import {
  matchesCategoryFilter,
  getCategoryShortLabel,
  sortAndBucketHomepageMatches,
} from '../../utils/footballClassification';

const POPULAR_COMPETITIONS = [
  { id: 'comp-isl', label: 'Indian Super League' },
  { id: 'comp-pl', label: 'Premier League' },
  { id: 'comp-ucl', label: 'Champions League' },
  { id: 'comp-laliga', label: 'La Liga' },
  { id: 'comp-seriea', label: 'Serie A' },
  { id: 'comp-bundesliga', label: 'Bundesliga' },
  { id: 'comp-ligue1', label: 'Ligue 1' },
  { id: 'eng.w.1', label: "Women's Super League" },
  { id: 'usa.nwsl', label: 'NWSL' },
];

export const HomePage: React.FC = () => {
  const {
    navigateTo,
    preferredCategory,
    setPreferredCategory,
    preferredTimezone,
    spoilerFree,
    setSpoilerFree,
    followedTeamIds,
    followedMatchIds,
    isAdFree,
  } = useApp();

  const [matches, setMatches] = useState<Match[]>(() => footballApi.getAllMatches());
  const [isLoading, setIsLoading] = useState<boolean>(() => footballApi.getIsLoading());
  const [lastUpdated, setLastUpdated] = useState<string | null>(() => footballApi.getLastUpdated());
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'LIVE' | 'SCHEDULED' | 'FINISHED'>('ALL');
  const [moreExpanded, setMoreExpanded] = useState(false);
  const [news, setNews] = useState<FootballNewsItem[]>([]);
  const [newsLoading, setNewsLoading] = useState(true);
  const [subModalOpen, setSubModalOpen] = useState(false);

  useEffect(() => {
    const unsubscribe = footballApi.subscribe(() => {
      setMatches([...footballApi.getAllMatches()]);
      setIsLoading(footballApi.getIsLoading());
      setLastUpdated(footballApi.getLastUpdated());
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    let active = true;
    setNewsLoading(true);
    fetch('/api/news')
      .then((r) => (r.ok ? r.json() : { articles: [] }))
      .then((data) => {
        if (!active) return;
        setNews(Array.isArray(data.articles) ? data.articles : []);
      })
      .catch(() => {
        if (active) setNews([]);
      })
      .finally(() => {
        if (active) setNewsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Category counts computed from the exact same match array
  const categoryCounts = useMemo(() => {
    const counts: Partial<Record<GlobalGenderFilter, number>> = {
      ALL: matches.length,
      MEN: 0,
      WOMEN: 0,
      YOUTH: 0,
      UNCLASSIFIED: 0,
    };
    for (const m of matches) {
      if (matchesCategoryFilter(m.gender, 'MEN', m.ageGroup)) counts.MEN = (counts.MEN || 0) + 1;
      if (matchesCategoryFilter(m.gender, 'WOMEN', m.ageGroup)) counts.WOMEN = (counts.WOMEN || 0) + 1;
      if (matchesCategoryFilter(m.gender, 'YOUTH', m.ageGroup)) counts.YOUTH = (counts.YOUTH || 0) + 1;
      if (matchesCategoryFilter(m.gender, 'UNCLASSIFIED', m.ageGroup)) counts.UNCLASSIFIED = (counts.UNCLASSIFIED || 0) + 1;
    }
    return counts;
  }, [matches]);

  const categoryMatches = useMemo(
    () => matches.filter((m) => matchesCategoryFilter(m.gender, preferredCategory, m.ageGroup)),
    [matches, preferredCategory]
  );

  const statusFilteredMatches = useMemo(() => {
    if (statusFilter === 'LIVE') {
      return categoryMatches.filter((m) => m.status === 'LIVE' || m.status === 'HT' || m.status === 'ET');
    }
    if (statusFilter === 'SCHEDULED') {
      return categoryMatches.filter((m) => m.status === 'SCHEDULED');
    }
    if (statusFilter === 'FINISHED') {
      return categoryMatches.filter((m) => m.status === 'FINISHED');
    }
    return categoryMatches;
  }, [categoryMatches, statusFilter]);

  const liveCount = useMemo(
    () => categoryMatches.filter((m) => m.status === 'LIVE' || m.status === 'HT' || m.status === 'ET').length,
    [categoryMatches]
  );
  const scheduledCount = useMemo(
    () => categoryMatches.filter((m) => m.status === 'SCHEDULED').length,
    [categoryMatches]
  );
  const finishedCount = useMemo(
    () => categoryMatches.filter((m) => m.status === 'FINISHED').length,
    [categoryMatches]
  );

  const { primaryMatches, moreMatches } = useMemo(
    () => sortAndBucketHomepageMatches(statusFilteredMatches, followedTeamIds, followedMatchIds, Date.now(), statusFilter === 'FINISHED'),
    [statusFilteredMatches, followedTeamIds, followedMatchIds, statusFilter]
  );

  const filteredNews = useMemo(
    () => news.filter((a) => matchesCategoryFilter(a.gender, preferredCategory)),
    [news, preferredCategory]
  );
  const headlineStripArticles = filteredNews.slice(0, 3);
  const headlineStripIds = new Set(headlineStripArticles.map((a) => a.id));
  const latestNewsList = filteredNews.filter((a) => !headlineStripIds.has(a.id)).slice(0, 6);

  return (
    <div className="space-y-6 pb-20">
      {/* 1. FOLLOWED, LIVE & TODAY'S PRIORITY FIXTURES */}
      <section className="bg-white dark:bg-[#0B1210] rounded-2xl border border-slate-200 dark:border-[#1E2E28] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#0B1210] dark:text-white flex items-center gap-2">
              {liveCount > 0 && (
                <span className="px-2 py-0.5 rounded bg-[#F5A524] text-[#0B1210] text-xs font-bold tabular-nums">
                  {liveCount} LIVE
                </span>
              )}
              <span>Live Scores & Today’s Fixtures</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
              Kickoff times in <span className="font-semibold">{preferredTimezone}</span>
              {lastUpdated ? ` · Updated ${new Date(lastUpdated).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSpoilerFree(!spoilerFree)}
              aria-pressed={spoilerFree}
              className={`min-h-[44px] px-3 py-2 rounded-lg border text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009270] ${
                spoilerFree
                  ? 'bg-[#0B1210] text-white border-[#0B1210]'
                  : 'bg-white text-slate-800 border-slate-300 hover:border-[#009270]'
              }`}
            >
              {spoilerFree ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              <span>{spoilerFree ? 'Spoilers Off' : 'Spoiler-free'}</span>
            </button>

            <button
              type="button"
              onClick={() => footballApi.fetchMatches(new Date().toISOString().split('T')[0], 'today')}
              disabled={isLoading}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg border border-slate-300 dark:border-[#1E2E28] hover:border-[#009270] text-slate-700 dark:text-slate-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009270]"
              aria-label="Refresh fixtures"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-[#009270]' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => navigateTo('matches')}
              className="min-h-[44px] px-3.5 py-2 rounded-lg bg-[#009270] hover:bg-[#00745A] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009270]"
            >
              <span>All Fixtures</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <CategoryFilterBar
          value={preferredCategory}
          onChange={setPreferredCategory}
          counts={categoryCounts}
        />

        <div className="flex items-center gap-1.5 border-b border-slate-200 dark:border-[#1E2E28] pb-2.5 overflow-x-auto">
          {(
            [
              { id: 'ALL', label: `All (${categoryMatches.length})` },
              { id: 'LIVE', label: `Live (${liveCount})` },
              { id: 'SCHEDULED', label: `Upcoming (${scheduledCount})` },
              { id: 'FINISHED', label: `Finished (${finishedCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`shrink-0 min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009270] ${
                statusFilter === tab.id
                  ? 'bg-[#0B1210] dark:bg-[#009270] text-white'
                  : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#16221E]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {isLoading && primaryMatches.length === 0 && moreMatches.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-36 rounded-xl fb-skeleton" />
            ))}
          </div>
        ) : primaryMatches.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {primaryMatches.map((match) => (
              <MatchCard key={match.id} match={match} />
            ))}
          </div>
        ) : moreMatches.length > 0 ? (
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-700">
            No major league matches in this view right now. Expand <strong>More matches</strong> below to see {moreMatches.length} additional fixture{moreMatches.length === 1 ? '' : 's'}.
          </div>
        ) : (
          <div className="py-8 text-center text-sm text-slate-600 dark:text-slate-300">
            No fixtures available for this category and status right now.
          </div>
        )}

        {/* Collapsible Lower-Priority Matches */}
        {moreMatches.length > 0 && (
          <div className="pt-2 border-t border-slate-200 dark:border-[#1E2E28] space-y-3">
            <button
              type="button"
              onClick={() => setMoreExpanded((v) => !v)}
              aria-expanded={moreExpanded}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-[#131F1B] hover:bg-slate-200 dark:hover:bg-[#1B2B25] text-slate-900 dark:text-white text-sm font-semibold flex items-center justify-between transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009270]"
            >
              <span>More matches ({moreMatches.length})</span>
              <ChevronDown className={`w-4 h-4 transition-transform ${moreExpanded ? 'rotate-180' : ''}`} />
            </button>

            {moreExpanded && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {moreMatches.map((match) => (
                  <MatchCard key={`more-${match.id}`} match={match} />
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      <AdSlot placement="HOME_BELOW_FIXTURES" />

      {/* 2. COMPACT NON-AUTOPLAYING 3-HEADLINE NEWS STRIP */}
      <LightningFootyNewsBanner articles={headlineStripArticles} />

      {/* 3. LATEST FOOTBALL NEWS & SIDEBAR */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          <section className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#1E2E28] pb-2">
              <h2 className="text-lg font-extrabold tracking-tight text-[#0B1210] dark:text-white">
                Latest Football News
              </h2>
              <button
                type="button"
                onClick={() => navigateTo('lightning-news')}
                className="text-xs sm:text-sm font-semibold text-[#009270] hover:underline cursor-pointer min-h-[36px] px-1 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009270]"
              >
                More News
              </button>
            </div>

            {newsLoading ? (
              <div className="space-y-2.5">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-20 rounded-xl fb-skeleton" />
                ))}
              </div>
            ) : latestNewsList.length > 0 ? (
              <div className="bg-white dark:bg-[#0B1210] rounded-xl border border-slate-200 dark:border-[#1E2E28] divide-y divide-slate-200 dark:divide-[#1E2E28]">
                {latestNewsList.map((item) => (
                  <a
                    key={`news-${item.id}`}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block p-4 hover:bg-slate-50 dark:hover:bg-[#131F1B] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009270]"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-500 mb-1">
                      <span className="text-[#009270]">{getCategoryShortLabel(item.gender)}</span>
                      <span className="tabular-nums">{new Date(item.published).toLocaleDateString()}</span>
                    </div>
                    <h3 className="text-base font-bold text-[#0B1210] dark:text-white leading-snug">
                      {item.headline}
                    </h3>
                    {item.description && (
                      <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 line-clamp-2">
                        {item.description}
                      </p>
                    )}
                  </a>
                ))}
              </div>
            ) : (
              <div className="p-6 text-center rounded-xl bg-white dark:bg-[#0B1210] border border-slate-200 dark:border-[#1E2E28] text-sm text-slate-600">
                No additional news stories match this category right now.
              </div>
            )}
          </section>

          <AdSlot placement="HOME_BETWEEN_SECTIONS" />
        </div>

        <aside className="lg:col-span-4 space-y-5">
          <section className="bg-white dark:bg-[#0B1210] rounded-2xl border border-slate-200 dark:border-[#1E2E28] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#0B1210] dark:text-white flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-[#009270]" /> Popular Competitions
              </h2>
              <button
                type="button"
                onClick={() => navigateTo('competitions')}
                className="text-xs font-semibold text-[#009270] hover:underline cursor-pointer"
              >
                All
              </button>
            </div>

            <div className="grid grid-cols-1 gap-1">
              {POPULAR_COMPETITIONS.map((comp) => (
                <button
                  key={comp.id}
                  type="button"
                  onClick={() => navigateTo('competition-detail', { competitionId: comp.id })}
                  className="w-full min-h-[44px] flex items-center justify-between gap-2 px-3 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-[#131F1B] transition-colors text-left cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009270]"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <CompetitionBadge id={comp.id} name={comp.label} size="xs" />
                    <span className="text-sm font-semibold text-slate-800 dark:text-slate-100 truncate">
                      {comp.label}
                    </span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              ))}
            </div>
          </section>

          <section className="bg-[#0B1210] text-white rounded-2xl p-5 space-y-3 border border-[#1E2E28]">
            <div className="flex items-center gap-2">
              <Crown className="w-4 h-4 text-[#F5A524]" />
              <h2 className="text-base font-extrabold">FootBuzz Plus</h2>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed">
              Ad-free reading across FootBuzz with verified membership. Checkout is currently optional and disabled while in preview.
            </p>
            <button
              type="button"
              onClick={() => setSubModalOpen(true)}
              className="w-full min-h-[44px] py-2 rounded-lg bg-[#F5A524] hover:bg-amber-400 text-[#0B1210] text-sm font-bold cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              {isAdFree ? 'Manage Membership' : 'Learn More'}
            </button>
          </section>

          <AdSlot placement="SIDEBAR_DESKTOP" />

          <section className="bg-white dark:bg-[#0B1210] rounded-2xl border border-slate-200 dark:border-[#1E2E28] p-4 space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-[#009270]">
              The Human Behind FootBuzz
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-200">
              Built independently in 2026 by <strong>John Christiano Rozario</strong> — based in Kolkata, West Bengal, India.
            </p>
            <button
              type="button"
              onClick={() => navigateTo('founder')}
              className="min-h-[36px] text-sm font-semibold text-[#009270] hover:underline inline-flex items-center gap-1 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009270] rounded"
            >
              <span>Read the Founder Story</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </section>

          <PWAInstallButton variant="banner" />
        </aside>
      </div>

      <SubscriptionPlansModal isOpen={subModalOpen} onClose={() => setSubModalOpen(false)} />
    </div>
  );
};
