/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz 2.0 HomePage
 * Clear consolidated hierarchy:
 * 1. Latest & live fixtures (with global football category filter)
 * 2. Featured football stories
 * 3. Upcoming major matches
 * 4. Popular competitions
 * 5. Latest football news
 * 6. Additional football content (Watchlist, FootBuzz Plus, Founder)
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowRight,
  Calendar,
  Trophy,
  RefreshCw,
  Newspaper,
  ChevronRight,
  Crown,
  Star,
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
import { matchesCategoryFilter, getCategoryShortLabel } from '../../utils/footballClassification';

const POPULAR_COMPETITIONS = [
  { id: 'comp-isl', label: 'Indian Super League' },
  { id: 'comp-pl', label: 'Premier League' },
  { id: 'comp-ucl', label: 'Champions League' },
  { id: 'comp-laliga', label: 'La Liga' },
  { id: 'comp-seriea', label: 'Serie A' },
  { id: 'comp-bundesliga', label: 'Bundesliga' },
  { id: 'eng.w.1', label: "Women's Super League" },
  { id: 'usa.nwsl', label: 'NWSL' },
];

export const HomePage: React.FC = () => {
  const {
    navigateTo,
    preferredCategory,
    setPreferredCategory,
    preferredTimezone,
    picked5MatchIds,
    isAdFree,
  } = useApp();

  const [matches, setMatches] = useState<Match[]>(() => footballApi.getAllMatches());
  const [isLoading, setIsLoading] = useState<boolean>(() => footballApi.getIsLoading());
  const [lastUpdated, setLastUpdated] = useState<string | null>(() => footballApi.getLastUpdated());
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'LIVE' | 'SCHEDULED' | 'FINISHED'>('ALL');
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

  // Category counts (client-side only — zero extra API requests)
  const categoryCounts = useMemo(() => {
    const counts: Partial<Record<GlobalGenderFilter, number>> = {
      ALL: matches.length,
      MEN: 0,
      WOMEN: 0,
      YOUTH: 0,
      UNCLASSIFIED: 0,
    };
    for (const m of matches) {
      if (matchesCategoryFilter(m.gender, 'MEN')) counts.MEN = (counts.MEN || 0) + 1;
      if (matchesCategoryFilter(m.gender, 'WOMEN')) counts.WOMEN = (counts.WOMEN || 0) + 1;
      if (matchesCategoryFilter(m.gender, 'YOUTH')) counts.YOUTH = (counts.YOUTH || 0) + 1;
      if (matchesCategoryFilter(m.gender, 'UNCLASSIFIED')) counts.UNCLASSIFIED = (counts.UNCLASSIFIED || 0) + 1;
    }
    return counts;
  }, [matches]);

  const categoryMatches = useMemo(
    () => matches.filter((m) => matchesCategoryFilter(m.gender, preferredCategory)),
    [matches, preferredCategory]
  );

  const liveMatches = categoryMatches.filter((m) => m.status === 'LIVE' || m.status === 'HT' || m.status === 'ET');
  const scheduledMatches = categoryMatches.filter((m) => m.status === 'SCHEDULED');
  const finishedMatches = categoryMatches.filter((m) => m.status === 'FINISHED');

  const stripMatches = useMemo(() => {
    if (statusFilter === 'LIVE') return liveMatches;
    if (statusFilter === 'SCHEDULED') return scheduledMatches;
    if (statusFilter === 'FINISHED') return finishedMatches;
    return categoryMatches;
  }, [statusFilter, categoryMatches, liveMatches, scheduledMatches, finishedMatches]);

  const filteredNews = useMemo(
    () => news.filter((a) => matchesCategoryFilter(a.gender, preferredCategory)),
    [news, preferredCategory]
  );
  const featuredStories = filteredNews.slice(0, 3);
  const latestNewsList = filteredNews.slice(3, 9);

  const picked5Matches = matches.filter((m) => picked5MatchIds.includes(m.id));

  return (
    <div className="space-y-6 pb-16">
      {/* Breaking / Top Footballer News Ticker */}
      <LightningFootyNewsBanner />

      {/* 1. LATEST & LIVE FIXTURES + GLOBAL CATEGORY FILTER */}
      <section className="bg-white dark:bg-[#0d1f2f] rounded-2xl border border-slate-200 dark:border-slate-700/80 shadow-xs p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-black font-display text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
              {liveMatches.length > 0 && <span className="w-2 h-2 rounded-full bg-[#EF4444] animate-live" />}
              Live Scores & Today’s Fixtures
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Kickoff times in <span className="font-mono font-semibold">{preferredTimezone}</span>
              {lastUpdated ? ` · Updated ${new Date(lastUpdated).toLocaleTimeString()}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => footballApi.fetchMatches(new Date().toISOString().split('T')[0], 'today')}
              disabled={isLoading}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
              aria-label="Refresh fixtures"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-[#008F72]' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => navigateTo('matches')}
              className="px-3 py-1.5 rounded-lg bg-[#008F72] hover:bg-[#006B57] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <span>All Fixtures</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Category Filter Bar */}
        <CategoryFilterBar
          value={preferredCategory}
          onChange={setPreferredCategory}
          counts={categoryCounts}
        />

        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1.5 border-b border-slate-100 dark:border-slate-800 pb-2 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'ALL', label: `All (${categoryMatches.length})` },
              { id: 'LIVE', label: `Live (${liveMatches.length})` },
              { id: 'SCHEDULED', label: `Upcoming (${scheduledMatches.length})` },
              { id: 'FINISHED', label: `Finished (${finishedMatches.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`shrink-0 px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-[#081521] dark:bg-slate-100 text-white dark:text-[#081521]'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Fixtures Horizontal Strip */}
        {isLoading && stripMatches.length === 0 ? (
          <div className="flex gap-3 overflow-hidden">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="w-[268px] h-28 shrink-0 rounded-xl fb-skeleton" />
            ))}
          </div>
        ) : stripMatches.length > 0 ? (
          <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar pb-1">
            {stripMatches.slice(0, 14).map((match) => (
              <MatchCard key={`strip-${match.id}`} match={match} variant="strip" />
            ))}
          </div>
        ) : (
          <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
            No fixtures available for this category and status right now.
          </div>
        )}
      </section>

      {/* Non-intrusive Ad Placement (hidden when FootBuzz Plus or opted out) */}
      <AdSlot placement="HOME_BELOW_FIXTURES" />

      {/* 2. FEATURED FOOTBALL STORIES */}
      {featuredStories.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-black font-display text-slate-900 dark:text-white flex items-center gap-2">
              <Newspaper className="w-4 h-4 text-[#008F72]" /> Featured Football Stories
            </h2>
            <button
              type="button"
              onClick={() => navigateTo('lightning-news')}
              className="text-xs font-bold text-[#008F72] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
            >
              <span>All News</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {featuredStories.map((story) => (
              <a
                key={story.id}
                href={story.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group bg-white dark:bg-[#0d1f2f] rounded-xl border border-slate-200 dark:border-slate-700/80 overflow-hidden hover:border-[#008F72] transition-all flex flex-col"
              >
                {story.imageUrl ? (
                  <img
                    src={story.imageUrl}
                    alt={story.headline}
                    loading="lazy"
                    className="w-full h-40 object-cover bg-slate-100 dark:bg-slate-800"
                  />
                ) : (
                  <div className="w-full h-40 bg-[#081521] flex items-center justify-center text-emerald-400 text-xs font-mono">
                    FootBuzz News
                  </div>
                )}
                <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#008F72]">
                      {getCategoryShortLabel(story.gender)} · {story.category || 'News'}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-[#008F72] line-clamp-2 transition-colors">
                      {story.headline}
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                    {story.description}
                  </p>
                </div>
              </a>
            ))}
          </div>
        </section>
      )}

      {/* 3. MAIN GRID: UPCOMING MAJOR MATCHES & SIDEBAR */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          <section className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
              <h2 className="text-base font-black font-display text-slate-900 dark:text-white flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#008F72]" /> Upcoming & Recent Matches
              </h2>
              <button
                type="button"
                onClick={() => navigateTo('matches')}
                className="text-xs font-bold text-[#008F72] hover:underline cursor-pointer"
              >
                Full Calendar →
              </button>
            </div>

            {categoryMatches.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {[...liveMatches, ...scheduledMatches, ...finishedMatches].slice(0, 6).map((m) => (
                  <MatchCard key={`main-${m.id}`} match={m} variant={m.status === 'LIVE' ? 'featured' : 'default'} />
                ))}
              </div>
            ) : (
              <div className="p-8 text-center rounded-xl bg-white dark:bg-[#0d1f2f] border border-slate-200 dark:border-slate-700 text-xs text-slate-500">
                {isLoading ? 'Loading verified fixtures...' : 'No matches found for the selected category today.'}
              </div>
            )}
          </section>

          <AdSlot placement="HOME_BETWEEN_SECTIONS" />

          {/* 5. LATEST FOOTBALL NEWS LIST */}
          <section className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
              <h2 className="text-base font-black font-display text-slate-900 dark:text-white">
                Latest Football News
              </h2>
              <button
                type="button"
                onClick={() => navigateTo('lightning-news')}
                className="text-xs font-bold text-[#008F72] hover:underline cursor-pointer"
              >
                More News →
              </button>
            </div>

            {newsLoading ? (
              <div className="space-y-2.5">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-16 rounded-xl fb-skeleton" />
                ))}
              </div>
            ) : latestNewsList.length > 0 ? (
              <div className="bg-white dark:bg-[#0d1f2f] rounded-xl border border-slate-200 dark:border-slate-700/80 divide-y divide-slate-100 dark:divide-slate-800">
                {latestNewsList.map((item) => (
                  <a
                    key={`news-${item.id}`}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block p-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                      <span className="text-[#008F72]">{getCategoryShortLabel(item.gender)}</span>
                      <span>{new Date(item.published).toLocaleDateString()}</span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white line-clamp-2">
                      {item.headline}
                    </h3>
                  </a>
                ))}
              </div>
            ) : (
              <div className="p-6 text-center rounded-xl bg-white dark:bg-[#0d1f2f] border border-slate-200 dark:border-slate-700 text-xs text-slate-500">
                No news stories match this football category right now.
              </div>
            )}
          </section>
        </div>

        {/* SIDEBAR: 4. Popular Competitions + 6. Watchlist, Plus & Founder */}
        <aside className="lg:col-span-4 space-y-5">
          <section className="bg-white dark:bg-[#0d1f2f] rounded-2xl border border-slate-200 dark:border-slate-700/80 p-4 space-y-3 shadow-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-[#008F72]" /> Popular Competitions
              </h2>
              <button
                type="button"
                onClick={() => navigateTo('competitions')}
                className="text-[11px] font-bold text-[#008F72] hover:underline cursor-pointer"
              >
                All
              </button>
            </div>

            <div className="grid grid-cols-1 gap-1.5">
              {POPULAR_COMPETITIONS.map((comp) => (
                <button
                  key={comp.id}
                  type="button"
                  onClick={() => navigateTo('competition-detail', { competitionId: comp.id })}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors text-left cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <CompetitionBadge id={comp.id} name={comp.label} size="xs" />
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {comp.label}
                    </span>
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </button>
              ))}
            </div>
          </section>

          {picked5Matches.length > 0 && (
            <section className="bg-white dark:bg-[#0d1f2f] rounded-2xl border border-slate-200 dark:border-slate-700/80 p-4 space-y-3 shadow-xs">
              <h2 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
                <Star className="w-4 h-4 text-[#FFB800]" /> Your Pinned Matches
              </h2>
              <div className="space-y-2.5">
                {picked5Matches.slice(0, 3).map((m) => (
                  <MatchCard key={`pin-${m.id}`} match={m} variant="strip" />
                ))}
              </div>
            </section>
          )}

          {/* FootBuzz Plus Card */}
          <section className="bg-[#081521] text-white rounded-2xl p-5 space-y-3 border border-slate-800">
            <div className="flex items-center gap-2">
              <Crown className="w-4 h-4 text-[#FFB800]" />
              <h2 className="text-sm font-black font-display">FootBuzz Plus</h2>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Ad-free reading across FootBuzz with server-verified membership. Currently running in test mode.
            </p>
            <button
              type="button"
              onClick={() => setSubModalOpen(true)}
              className="w-full py-2 rounded-lg bg-[#FFB800] hover:bg-amber-400 text-[#081521] text-xs font-black cursor-pointer transition-colors"
            >
              {isAdFree ? 'Manage Membership' : 'Learn More'}
            </button>
          </section>

          <AdSlot placement="SIDEBAR_DESKTOP" />

          {/* Founder Editorial Link */}
          <section className="bg-white dark:bg-[#0d1f2f] rounded-2xl border border-slate-200 dark:border-slate-700/80 p-4 space-y-2 shadow-xs">
            <div className="text-[10px] font-bold uppercase tracking-widest text-[#008F72]">
              The Human Behind FootBuzz
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Built independently in 2026 by <strong>John Christiano Rozario</strong> — based in Kolkata, West Bengal, India.
            </p>
            <button
              type="button"
              onClick={() => navigateTo('founder')}
              className="text-xs font-bold text-[#008F72] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Read the Founder Story</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </section>

          <PWAInstallButton variant="banner" />
        </aside>
      </div>

      <SubscriptionPlansModal isOpen={subModalOpen} onClose={() => setSubModalOpen(false)} />
    </div>
  );
};
