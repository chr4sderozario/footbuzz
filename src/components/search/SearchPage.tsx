/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz Universal Intelligent Football Search Results Page
 *
 * Features:
 * - Shareable URL (/search?q=...) synchronized with browser Back/Forward
 * - Instant local index preview + debounced server multi-entity search with AbortController
 * - Category tabs (All, Matches, Teams, Players, Competitions, News) with accurate loaded counts
 * - Gender (Men / Women / Youth) and status (Live / Upcoming / Completed) filters
 * - Rivalry banner, disambiguation suggestions, "Did you mean..." typo correction
 * - League standings cards when available
 * - Exact matchup results strictly separated from related single-team matches
 * - Honest empty, limited-archive, rate-limit, and provider-unavailable states
 * - Privacy-scoped recent search history with remove/clear/disable controls
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Search,
  Shield,
  Calendar,
  Sparkles,
  HelpCircle,
  ArrowRight,
  RefreshCw,
  Trophy,
  Users,
  Clock,
  X,
  Flame,
  Newspaper,
  AlertCircle,
  BarChart3,
  ExternalLink,
  History,
} from 'lucide-react';
import { footballApi } from '../../services/footballApi';
import { useApp } from '../../context/AppContext';
import { ClubCrest } from '../common/ClubCrest';
import { MatchCard } from '../matches/MatchCard';
import { PlayerAvatar } from '../common/PlayerAvatar';
import { CompetitionBadge } from '../common/CompetitionBadge';
import type { SearchGenderScope, SearchResultTab, UniversalSearchResponse } from '../../types/search';
import {
  addRecentSearch,
  clearRecentSearches,
  isSearchHistoryDisabled,
  readRecentSearches,
  removeRecentSearch,
  setSearchHistoryDisabled,
} from '../../utils/searchHistory';

const SUGGESTED_QUERIES = [
  'Real Madrid vs Barcelona',
  'Kolkata Derby',
  'Mohun Bagan vs East Bengal',
  'Argentina vs France 2022',
  'El Clasico',
  'Manchester Derby',
  'Cristiano Ronaldo',
  'WSL standings',
  'Barcelona Women',
  "Today's matches",
];

function createEmptyResponse(query = ''): UniversalSearchResponse {
  return {
    query,
    normalizedQuery: query.toLowerCase().trim(),
    parsedIntent: {
      rawQuery: query,
      normalizedQuery: query.toLowerCase().trim(),
      tokens: [],
      intent: 'general',
      secondaryIntents: [],
      isMatchup: false,
      isExactPairRequired: false,
      genderScope: 'ALL',
      wantsStandings: false,
      wantsNews: false,
      wantsStats: false,
      wantsHistorical: false,
      isInvalid: false,
      ambiguous: [],
    },
    matches: [],
    relatedMatches: [],
    teams: [],
    players: [],
    competitions: [],
    news: [],
    standings: [],
    rivalries: [],
    disambiguation: [],
    items: [],
    counts: { all: 0, matches: 0, teams: 0, players: 0, competitions: 0, news: 0, standings: 0 },
    errorType: 'none',
    timingMs: 0,
    cached: true,
    source: 'local',
  };
}

export const SearchPage: React.FC = () => {
  const { globalSearchQuery, setGlobalSearchQuery, navigateTo, preferredTimezone, user } = useApp();
  const [activeTab, setActiveTab] = useState<SearchResultTab>('all');
  const [genderFilter, setGenderFilter] = useState<SearchGenderScope>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'LIVE' | 'SCHEDULED' | 'FINISHED'>('ALL');
  const [page, setPage] = useState(1);
  const [response, setResponse] = useState<UniversalSearchResponse>(() =>
    globalSearchQuery.trim()
      ? footballApi.searchUniversalLocal(globalSearchQuery, { timezone: preferredTimezone })
      : createEmptyResponse('')
  );
  const [isSearching, setIsSearching] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => readRecentSearches(user?.id));
  const [historyDisabled, setHistoryDisabled] = useState<boolean>(() => isSearchHistoryDisabled());

  const abortRef = useRef<AbortController | null>(null);
  const reqSeqRef = useRef(0);

  // Sync URL ?q=... when query changes
  const syncSearchUrl = useCallback((q: string) => {
    if (typeof window === 'undefined') return;
    const trimmed = q.trim();
    const target = trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : '/search';
    const current = `${window.location.pathname}${window.location.search}`;
    if (current !== target) {
      window.history.replaceState({ tab: 'search', query: trimmed }, '', target);
    }
  }, []);

  const executeSearch = useCallback(
    async (
      rawQ: string,
      opts: { persistRecent?: boolean; nextPage?: number; append?: boolean } = {}
    ) => {
      const trimmed = rawQ.trim();
      const targetPage = opts.nextPage || 1;
      const seq = ++reqSeqRef.current;

      abortRef.current?.abort();
      if (!trimmed) {
        setResponse(createEmptyResponse(''));
        setIsSearching(false);
        setLoadingMore(false);
        syncSearchUrl('');
        return;
      }

      if (!opts.append) {
        // Immediate local preview for snappy UX
        const instant = footballApi.searchUniversalLocal(trimmed, {
          timezone: preferredTimezone,
          category: genderFilter,
          status: statusFilter,
        });
        setResponse(instant);
        setIsSearching(true);
        syncSearchUrl(trimmed);
      } else {
        setLoadingMore(true);
      }

      if (opts.persistRecent) {
        setRecentSearches(addRecentSearch(trimmed, user?.id));
      }

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const res = await footballApi.searchUniversalAsync(trimmed, {
          signal: controller.signal,
          timezone: preferredTimezone,
          category: genderFilter,
          status: statusFilter,
          page: targetPage,
          limit: 20,
        });
        if (seq !== reqSeqRef.current) return;

        if (opts.append) {
          setResponse((prev) => {
            const seen = new Set(prev.matches.map((m) => m.id));
            const merged = [...prev.matches, ...res.matches.filter((m) => !seen.has(m.id))];
            return {
              ...res,
              matches: merged,
            };
          });
        } else {
          setResponse(res);
        }
        setPage(targetPage);
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
        if (seq !== reqSeqRef.current) return;
      } finally {
        if (seq === reqSeqRef.current) {
          setIsSearching(false);
          setLoadingMore(false);
        }
      }
    },
    [genderFilter, statusFilter, preferredTimezone, user?.id, syncSearchUrl]
  );

  // Debounce 280ms on typing or filter change
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void executeSearch(globalSearchQuery, { persistRecent: false, nextPage: 1, append: false });
    }, 280);
    return () => {
      window.clearTimeout(timer);
    };
  }, [globalSearchQuery, genderFilter, statusFilter, executeSearch]);

  useEffect(() => {
    setRecentSearches(readRecentSearches(user?.id));
  }, [user?.id]);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const applyQuickQuery = (q: string) => {
    setGlobalSearchQuery(q);
    setActiveTab('all');
    setRecentSearches(addRecentSearch(q, user?.id));
  };

  const handleToggleHistoryDisabled = () => {
    const next = !historyDisabled;
    setHistoryDisabled(next);
    setSearchHistoryDisabled(next);
    if (next) {
      clearRecentSearches(user?.id);
      setRecentSearches([]);
    }
  };

  const counts = response.counts;
  const tabs: Array<{ id: SearchResultTab; label: string; count: number }> = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'matches', label: 'Matches', count: counts.matches },
    { id: 'teams', label: 'Teams', count: counts.teams },
    { id: 'players', label: 'Players', count: counts.players },
    { id: 'competitions', label: 'Competitions', count: counts.competitions },
    { id: 'news', label: 'News', count: counts.news },
  ];

  const showMatches = activeTab === 'all' || activeTab === 'matches';
  const showTeams = activeTab === 'all' || activeTab === 'teams';
  const showPlayers = activeTab === 'all' || activeTab === 'players';
  const showComps = activeTab === 'all' || activeTab === 'competitions';
  const showNews = activeTab === 'all' || activeTab === 'news';
  const showStandings = (activeTab === 'all' || activeTab === 'competitions') && response.standings.length > 0;

  const hasAnyResults =
    response.matches.length > 0 ||
    response.teams.length > 0 ||
    response.players.length > 0 ||
    response.competitions.length > 0 ||
    response.news.length > 0 ||
    response.standings.length > 0 ||
    response.rivalries.length > 0;

  const intentLabel: Record<string, string> = {
    matchup: 'Matchup',
    rivalry: 'Rivalry / Derby',
    standings: 'Standings',
    live_matches: 'Live Matches',
    date_fixtures: 'Date Fixtures',
    historical: 'Historical Archive',
    womens: "Women's Football",
    youth: 'Youth Football',
    news: 'Football News',
    player: 'Player',
    team: 'Club / National Team',
    competition: 'Competition',
  };

  return (
    <div className="space-y-5 pb-24 max-w-5xl mx-auto">
      {/* Search Header Card */}
      <div className="bg-white dark:bg-[#0B172A] rounded-2xl border border-slate-200 dark:border-slate-700 p-5 sm:p-7 shadow-xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Search FootBuzz
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              Matches, matchups, rivalries, clubs, players, competitions, standings, and news.
            </p>
          </div>
          {globalSearchQuery.trim() && response.parsedIntent.intent !== 'general' && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-[#006B56] dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold">
              {intentLabel[response.parsedIntent.intent] || response.parsedIntent.intent}
            </span>
          )}
        </div>

        {/* Main Search Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void executeSearch(globalSearchQuery, { persistRecent: true, nextPage: 1, append: false });
          }}
          role="search"
          className="flex flex-col sm:flex-row gap-2"
        >
          <div className="relative flex-1">
            <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="text"
              autoFocus
              aria-label="Search teams, players, matches, leagues"
              placeholder="Search teams, players, matches, leagues..."
              value={globalSearchQuery}
              onChange={(e) => setGlobalSearchQuery(e.target.value)}
              className="w-full min-h-[46px] pl-11 pr-10 py-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-[#008F72] focus:bg-white dark:focus:bg-slate-900 transition-colors font-medium"
            />
            {isSearching ? (
              <RefreshCw className="w-4 h-4 text-[#008F72] animate-spin absolute right-3.5 top-1/2 -translate-y-1/2" />
            ) : (
              globalSearchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setGlobalSearchQuery('');
                    setActiveTab('all');
                  }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )
            )}
          </div>
          <button
            type="submit"
            className="min-h-[46px] px-6 py-3 rounded-xl bg-[#008F72] hover:bg-[#006B56] text-white font-bold text-sm transition-colors flex items-center justify-center gap-2 shrink-0 cursor-pointer"
          >
            <Search className="w-4 h-4" />
            <span>Search</span>
          </button>
        </form>

        {/* Recent Searches & Privacy Control */}
        <div className="space-y-2">
          {recentSearches.length > 0 && !historyDisabled && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-500 dark:text-slate-400 text-[11px] font-bold uppercase tracking-wider inline-flex items-center gap-1">
                <Clock className="w-3 h-3" /> Recent:
              </span>
              {recentSearches.map((s) => (
                <span
                  key={`rec-${s}`}
                  className="inline-flex items-center rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-[#006B56] dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => applyQuickQuery(s)}
                    className="px-2.5 py-1 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 cursor-pointer"
                  >
                    {s}
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${s} from history`}
                    onClick={() => setRecentSearches(removeRecentSearch(s, user?.id))}
                    className="px-1.5 py-1 border-l border-emerald-200 dark:border-emerald-800 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
              <button
                type="button"
                onClick={() => {
                  clearRecentSearches(user?.id);
                  setRecentSearches([]);
                }}
                className="text-[11px] font-semibold text-slate-500 hover:text-rose-600 underline underline-offset-2 ml-1 cursor-pointer"
              >
                Clear all
              </button>
            </div>
          )}

          {/* Quick Popular Suggestions */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-slate-400 text-[11px] font-bold uppercase tracking-wider mr-0.5">Try:</span>
            {SUGGESTED_QUERIES.slice(0, 7).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => applyQuickQuery(s)}
                className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-slate-700 dark:text-slate-200 hover:text-[#008F72] transition-colors text-xs font-semibold cursor-pointer"
              >
                {s}
              </button>
            ))}
            <button
              type="button"
              onClick={handleToggleHistoryDisabled}
              className="ml-auto inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 hover:text-[#008F72] cursor-pointer"
            >
              <History className="w-3 h-3" />
              <span>{historyDisabled ? 'Enable history' : 'Pause history'}</span>
            </button>
          </div>
        </div>

        {/* Category Tabs (horizontally scrollable on mobile) + Secondary Filters */}
        {globalSearchQuery.trim() && (
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="Search categories">
              {tabs.map((tab) => {
                const isActive = activeTab === tab.id;
                if (tab.id !== 'all' && tab.count === 0) return null;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveTab(tab.id)}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer shrink-0 inline-flex items-center gap-1.5 ${
                      isActive
                        ? 'bg-[#008F72] text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className={`tabular-nums text-[11px] ${isActive ? 'text-emerald-100' : 'text-slate-500 dark:text-slate-400'}`}>
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {(['ALL', 'MEN', 'WOMEN', 'YOUTH'] as SearchGenderScope[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGenderFilter(g)}
                  className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer transition-colors ${
                    genderFilter === g
                      ? 'bg-[#0B172A] dark:bg-emerald-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  {g === 'ALL' ? 'All Football' : g === 'MEN' ? "Men's" : g === 'WOMEN' ? "Women's" : 'Youth'}
                </button>
              ))}
              <span className="text-slate-300 dark:text-slate-700">|</span>
              {(['ALL', 'LIVE', 'SCHEDULED', 'FINISHED'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(s)}
                  className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer transition-colors ${
                    statusFilter === s
                      ? 'bg-[#008F72] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                  }`}
                >
                  {s === 'ALL' ? 'Any Status' : s === 'LIVE' ? 'Live' : s === 'SCHEDULED' ? 'Upcoming' : 'Completed'}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Did You Mean Typo Banner */}
      {response.suggestion && (
        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              Did you mean{' '}
              <button
                type="button"
                onClick={() => applyQuickQuery(response.suggestion!)}
                className="font-bold text-[#006B56] dark:text-emerald-300 underline underline-offset-2 cursor-pointer"
              >
                {response.suggestion}
              </button>
              ?
            </span>
          </div>
          <button
            type="button"
            onClick={() => applyQuickQuery(response.suggestion!)}
            className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 font-bold text-xs cursor-pointer"
          >
            Search this instead
          </button>
        </div>
      )}

      {/* Disambiguation Banner (e.g. Ronaldo, United, FCB) */}
      {response.disambiguation.length > 0 && (
        <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-[#0B172A] border border-slate-200 dark:border-slate-700 space-y-3">
          {response.disambiguation.map((group) => (
            <div key={group.term} className="space-y-2">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                {group.reason} Did you want one of these?
              </p>
              <div className="flex flex-wrap gap-2">
                {group.options.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => applyQuickQuery(opt.query)}
                    className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-[#008F72] text-left transition-colors cursor-pointer"
                  >
                    <div className="text-xs font-bold text-slate-900 dark:text-white">{opt.label}</div>
                    {opt.subtitle && (
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">{opt.subtitle}</div>
                    )}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Rivalry / Derby Header Banner */}
      {response.rivalries.length > 0 && (
        <section className="rounded-2xl bg-[#0B172A] text-white border border-slate-700 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-400">
              <Flame className="w-4 h-4" /> Football Rivalry
            </div>
            <h2 className="text-xl font-extrabold">{response.rivalries[0].name}</h2>
            <p className="text-xs text-slate-300 leading-relaxed max-w-xl">
              {response.rivalries[0].description}
            </p>
          </div>
          <div className="text-xs text-slate-300 shrink-0">
            <div className="font-bold text-white">
              {response.rivalries[0].teamAName} vs {response.rivalries[0].teamBName}
            </div>
            <div>{response.rivalries[0].competitions.join(' · ')}</div>
          </div>
        </section>
      )}

      {/* Notice / Provider Limitation Banner */}
      {response.notice && (
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-[#008F72] shrink-0 mt-0.5" />
            <span>{response.notice}</span>
          </div>
          {(response.errorType === 'provider_unavailable' || response.errorType === 'rate_limited') && (
            <button
              type="button"
              onClick={() => void executeSearch(globalSearchQuery, { nextPage: 1 })}
              className="px-3 py-1 rounded-lg bg-[#008F72] text-white font-bold shrink-0 cursor-pointer"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* Empty Start / Results / Not Found States */}
      {globalSearchQuery.trim() === '' ? (
        <div className="p-10 sm:p-12 text-center rounded-2xl bg-white dark:bg-[#0B172A] border border-slate-200 dark:border-slate-700 space-y-3">
          <Search className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
          <div className="text-base font-bold text-slate-900 dark:text-white">
            Discover matches, clubs, players, rivalries &amp; tables
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
            Try matchups like &ldquo;Mohun Bagan vs East Bengal&rdquo;, derbies like &ldquo;El Clásico&rdquo;, historical finals like &ldquo;World Cup 2022 final&rdquo;, or tables like &ldquo;WSL standings&rdquo;.
          </p>
        </div>
      ) : !hasAnyResults && !isSearching ? (
        <div className="p-10 sm:p-12 text-center rounded-2xl bg-white dark:bg-[#0B172A] border border-slate-200 dark:border-slate-700 space-y-2">
          <HelpCircle className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
          <div className="text-base font-bold text-slate-900 dark:text-white">
            {response.errorType === 'invalid_query'
              ? 'Please enter a valid football query'
              : `No results found for "${globalSearchQuery}"`}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {response.notice || 'Check your spelling or try a club name, player, rivalry, or competition.'}
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Standings Results */}
          {showStandings && (
            <section className="space-y-3">
              <div className="flex items-center justify-between pb-1 border-b border-slate-200 dark:border-slate-700">
                <h2 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <BarChart3 className="w-4 h-4 text-[#008F72]" /> League Standings
                </h2>
              </div>
              {response.standings.map((st) => (
                <div
                  key={st.id}
                  className="rounded-2xl bg-white dark:bg-[#0B172A] border border-slate-200 dark:border-slate-700 p-4 sm:p-5 space-y-3 overflow-x-auto"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {st.competitionName} ({st.season})
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{st.sourceNote}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigateTo(st.gender === 'WOMEN' ? 'womens-football' : 'competitions')}
                      className="text-xs font-bold text-[#008F72] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Open Hub</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {st.rows.length > 0 && (
                    <table className="w-full text-xs text-left min-w-[420px]">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400">
                          <th className="py-2 pr-2">#</th>
                          <th className="py-2 pr-3">Team</th>
                          <th className="py-2 px-2 text-right">P</th>
                          <th className="py-2 px-2 text-right">W</th>
                          <th className="py-2 px-2 text-right">D</th>
                          <th className="py-2 px-2 text-right">L</th>
                          <th className="py-2 px-2 text-right">GD</th>
                          <th className="py-2 pl-2 text-right font-bold">Pts</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {st.rows.slice(0, 10).map((row) => (
                          <tr key={row.team} className="text-slate-800 dark:text-slate-200">
                            <td className="py-2 pr-2 tabular-nums text-slate-500">{row.position}</td>
                            <td className="py-2 pr-3 font-semibold">{row.team}</td>
                            <td className="py-2 px-2 text-right tabular-nums">{row.played}</td>
                            <td className="py-2 px-2 text-right tabular-nums">{row.won}</td>
                            <td className="py-2 px-2 text-right tabular-nums">{row.drawn}</td>
                            <td className="py-2 px-2 text-right tabular-nums">{row.lost}</td>
                            <td className="py-2 px-2 text-right tabular-nums">{row.gd > 0 ? `+${row.gd}` : row.gd}</td>
                            <td className="py-2 pl-2 text-right tabular-nums font-bold text-[#008F72]">{row.points}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              ))}
            </section>
          )}

          {/* Exact Matches */}
          {showMatches && response.matches.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between pb-1 border-b border-slate-200 dark:border-slate-700">
                <h2 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-[#008F72]" />
                  {response.parsedIntent.isExactPairRequired
                    ? `Head-to-Head Matches (${counts.matches})`
                    : `Matches (${counts.matches})`}
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {response.matches.map((m) => (
                  <MatchCard key={`res-m-${m.id}`} match={m} />
                ))}
              </div>
              {response.hasMoreMatches && (
                <div className="pt-2 text-center">
                  <button
                    type="button"
                    disabled={loadingMore}
                    onClick={() =>
                      void executeSearch(globalSearchQuery, { nextPage: page + 1, append: true })
                    }
                    className="min-h-[44px] px-6 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {loadingMore ? 'Loading more...' : 'Load More Matches'}
                  </button>
                </div>
              )}
            </section>
          )}

          {/* Teams */}
          {showTeams && response.teams.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between pb-1 border-b border-slate-200 dark:border-slate-700">
                <h2 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <Shield className="w-4 h-4 text-[#008F72]" /> Teams ({counts.teams})
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {response.teams.map((t) => (
                  <div
                    key={`res-t-${t.id}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => navigateTo('team-detail', { teamId: t.id })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        navigateTo('team-detail', { teamId: t.id });
                      }
                    }}
                    className="p-4 rounded-2xl bg-white dark:bg-[#0B172A] border border-slate-200 dark:border-slate-700 hover:border-[#008F72] transition-all cursor-pointer flex items-center justify-between gap-3 shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[#008F72]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <ClubCrest teamId={t.id} name={t.name} code={t.code} crestUrl={t.crestUrl} primaryColor={t.primaryColor} size="md" />
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-slate-900 dark:text-white truncate">{t.name}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {[t.country, t.leagueName].filter(Boolean).join(' · ') || 'Club'}
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#008F72] shrink-0" />
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Players */}
          {showPlayers && response.players.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between pb-1 border-b border-slate-200 dark:border-slate-700">
                <h2 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-blue-600" /> Players ({counts.players})
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {response.players.map((p) => (
                  <div
                    key={`res-p-${p.id}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => navigateTo('player-detail', { playerId: p.id })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        navigateTo('player-detail', { playerId: p.id });
                      }
                    }}
                    className="p-4 rounded-2xl bg-white dark:bg-[#0B172A] border border-slate-200 dark:border-slate-700 hover:border-[#008F72] transition-all cursor-pointer flex items-center justify-between gap-3 shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[#008F72]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <PlayerAvatar id={p.id} name={p.name} photoUrl={p.photoUrl} number={p.shirtNumber} size="md" />
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-slate-900 dark:text-white truncate">{p.name}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {[p.currentTeamName, p.position, p.nationality].filter(Boolean).join(' · ')}
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#008F72] shrink-0" />
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Competitions */}
          {showComps && response.competitions.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between pb-1 border-b border-slate-200 dark:border-slate-700">
                <h2 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <Trophy className="w-4 h-4 text-amber-500" /> Competitions ({counts.competitions})
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {response.competitions.map((c) => (
                  <div
                    key={`res-c-${c.id}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => navigateTo('competition-detail', { competitionId: c.id })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        navigateTo('competition-detail', { competitionId: c.id });
                      }
                    }}
                    className="p-4 rounded-2xl bg-white dark:bg-[#0B172A] border border-slate-200 dark:border-slate-700 hover:border-[#008F72] transition-all cursor-pointer flex items-center justify-between gap-3 shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[#008F72]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <CompetitionBadge id={c.id} name={c.name} emblemUrl={c.emblem} size="md" />
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-slate-900 dark:text-white truncate">{c.name}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {[c.country, c.season].filter(Boolean).join(' · ')}
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#008F72] shrink-0" />
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* News */}
          {showNews && response.news.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between pb-1 border-b border-slate-200 dark:border-slate-700">
                <h2 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <Newspaper className="w-4 h-4 text-[#008F72]" /> News ({counts.news})
                </h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {response.news.map((art) => (
                  <a
                    key={`res-n-${art.id}`}
                    href={art.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-4 rounded-2xl bg-white dark:bg-[#0B172A] border border-slate-200 dark:border-slate-700 hover:border-[#008F72] transition-colors flex flex-col justify-between gap-2"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-[#008F72]">{art.byline || 'Football News'}</span>
                        <span>{art.published ? new Date(art.published).toLocaleDateString() : ''}</span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                        {art.headline}
                      </h3>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#008F72]">
                      Read article <ExternalLink className="w-3 h-3" />
                    </span>
                  </a>
                ))}
              </div>
            </section>
          )}

          {/* Related Single-Team Matches (STRICTLY SEPARATED from Exact Matchups!) */}
          {showMatches && response.parsedIntent.isExactPairRequired && response.relatedMatches.length > 0 && (
            <section className="space-y-3 pt-4 border-t border-dashed border-slate-300 dark:border-slate-700">
              <div className="space-y-0.5">
                <h2 className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Related Team Matches (Not Exact Head-to-Head)
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Recent or upcoming fixtures featuring one of the two teams individually.
                </p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {response.relatedMatches.map((m) => (
                  <MatchCard key={`rel-m-${m.id}`} match={m} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
