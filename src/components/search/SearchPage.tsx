/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Smart Football Search Engine
 * Order-independent matching, normalized queries, and fuzzy suggestions based on real provider data.
 */

import React, { useState, useEffect } from 'react';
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
} from 'lucide-react';
import { footballApi, SearchResults } from '../../services/footballApi';
import { useApp } from '../../context/AppContext';
import { ClubCrest } from '../common/ClubCrest';
import { MatchCard } from '../matches/MatchCard';
import { PlayerAvatar } from '../common/PlayerAvatar';
import { CompetitionBadge } from '../common/CompetitionBadge';
import { CategoryFilterBar } from '../common/CategoryFilterBar';
import { matchesCategoryFilter } from '../../utils/footballClassification';
import type { GlobalGenderFilter } from '../../types/football';

export const SearchPage: React.FC = () => {
  const { globalSearchQuery, setGlobalSearchQuery, preferredCategory, setPreferredCategory, navigateTo } = useApp();
  const [results, setResults] = useState<SearchResults>(() => footballApi.search(globalSearchQuery));
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    let isMounted = true;
    setIsSearching(true);
    footballApi.searchAsync(globalSearchQuery).then((res) => {
      if (isMounted) {
        setResults(res);
        setIsSearching(false);
      }
    });
    return () => {
      isMounted = false;
    };
  }, [globalSearchQuery]);

  const categoryCounts: Partial<Record<GlobalGenderFilter, number>> = results.matches.reduce(
    (acc, m) => {
      acc.ALL = (acc.ALL || 0) + 1;
      if (matchesCategoryFilter(m.gender, 'MEN', m.ageGroup)) acc.MEN = (acc.MEN || 0) + 1;
      if (matchesCategoryFilter(m.gender, 'WOMEN', m.ageGroup)) acc.WOMEN = (acc.WOMEN || 0) + 1;
      if (matchesCategoryFilter(m.gender, 'YOUTH', m.ageGroup)) acc.YOUTH = (acc.YOUTH || 0) + 1;
      if (matchesCategoryFilter(m.gender, 'UNCLASSIFIED', m.ageGroup)) acc.UNCLASSIFIED = (acc.UNCLASSIFIED || 0) + 1;
      return acc;
    },
    { ALL: 0, MEN: 0, WOMEN: 0, YOUTH: 0, UNCLASSIFIED: 0 } as Partial<Record<GlobalGenderFilter, number>>
  );

  const filteredMatches = results.matches.filter((m) =>
    matchesCategoryFilter(m.gender, preferredCategory, m.ageGroup)
  );

  const hasResults =
    filteredMatches.length > 0 ||
    results.teams.length > 0 ||
    results.players.length > 0 ||
    results.competitions.length > 0;

  const popularSearches = [
    'Premier League',
    'La Liga',
    'Champions League',
    'Arsenal',
    'Real Madrid',
    'Barcelona',
    'Manchester City',
  ];

  return (
    <div className="space-y-6 pb-16 animate-in fade-in duration-200 max-w-5xl mx-auto">
      {/* Search Input Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-emerald-50 text-[#00745A] text-xs font-bold uppercase tracking-wider mb-1.5">
            <Search className="w-3.5 h-3.5" />
            Smart Football Search Engine
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 font-display">
            Search Real Football Fixtures & Clubs
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Order-independent match query resolution (e.g. "Arsenal Chelsea" or "Chelsea vs Arsenal"), club profiles, and verified schedules.
          </p>
        </div>

        {/* Main Search Form with explicit Search Button */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setIsSearching(true);
            footballApi.searchAsync(globalSearchQuery).then((res) => {
              setResults(res);
              setIsSearching(false);
            });
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <div className="relative flex-1">
            <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoFocus
              placeholder="Search matches, history, teams, players, managers (e.g. Brazil vs India, Real Madrid, Messi)..."
              value={globalSearchQuery}
              onChange={(e) => setGlobalSearchQuery(e.target.value)}
              className="w-full pl-12 pr-10 py-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 placeholder-slate-400 focus:outline-hidden focus:border-[#009270] focus:bg-white transition-all shadow-xs font-medium"
            />
            {isSearching && (
              <RefreshCw className="w-4 h-4 text-[#009270] animate-spin absolute right-4 top-1/2 -translate-y-1/2" />
            )}
          </div>
          <button
            type="submit"
            className="px-6 py-3.5 rounded-xl bg-[#009270] hover:bg-[#028060] text-white font-bold text-xs shadow-md transition-all flex items-center justify-center gap-2 shrink-0 cursor-pointer active:scale-98"
          >
            <Search className="w-4 h-4" />
            <span>Search</span>
          </button>
        </form>

        {/* Popular Quick Suggestions */}
        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
          <span className="text-slate-400 text-[11px] font-bold uppercase tracking-wider">Try:</span>
          {popularSearches.map((s) => (
            <button
              key={s}
              onClick={() => setGlobalSearchQuery(s)}
              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-[#009270] hover:border-emerald-200 border border-transparent transition-all text-xs font-semibold"
            >
              {s}
            </button>
          ))}
        </div>

        {/* Category Filter */}
        <div className="pt-2 border-t border-slate-100">
          <CategoryFilterBar value={preferredCategory} onChange={setPreferredCategory} counts={categoryCounts} compact />
        </div>
      </div>

      {/* Fuzzy Typo Suggestion Banner */}
      {results.suggestion && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              Did you mean:{' '}
              <button
                onClick={() => setGlobalSearchQuery(results.suggestion!)}
                className="font-black text-[#009270] underline underline-offset-2 hover:opacity-80"
              >
                {results.suggestion}
              </button>
              ?
            </span>
          </div>
          <button
            onClick={() => setGlobalSearchQuery(results.suggestion!)}
            className="px-3 py-1 rounded-lg bg-white border border-amber-300 font-bold text-amber-900 text-xs hover:bg-amber-100 transition-colors"
          >
            Search this instead
          </button>
        </div>
      )}

      {/* SEARCH RESULTS CONTAINER */}
      {globalSearchQuery.trim() === '' ? (
        <div className="p-12 text-center rounded-2xl bg-white border border-slate-200/90 shadow-xs space-y-2">
          <Search className="w-10 h-10 text-slate-300 mx-auto" />
          <div className="text-sm font-bold text-slate-800">
            Search real matches across all leagues
          </div>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            You can type club names, tournament names, or fixture pairs in any order (e.g. "Arsenal Chelsea" or "Chelsea vs Arsenal").
          </p>
        </div>
      ) : !hasResults ? (
        <div className="p-12 text-center rounded-2xl bg-white border border-slate-200/90 shadow-xs space-y-2">
          <HelpCircle className="w-10 h-10 text-slate-300 mx-auto" />
          <div className="text-sm font-bold text-slate-800">No results found for "{globalSearchQuery}"</div>
          <p className="text-xs text-slate-500">
            Check your spelling or try searching for a club or competition.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Matches */}
          {filteredMatches.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between pb-1 border-b border-slate-200">
                <h2 className="text-xs font-black uppercase tracking-wider text-slate-800 font-display flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#008F72]" /> Matches ({filteredMatches.length})
                </h2>
                <span className="text-[11px] text-slate-400 font-mono">Order-independent matches</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredMatches.map((m) => (
                  <MatchCard key={`res-m-${m.id}`} match={m} />
                ))}
              </div>
            </section>
          )}

          {/* Teams */}
          {results.teams.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between pb-1 border-b border-slate-200">
                <h2 className="text-xs font-black uppercase tracking-wider text-slate-800 font-display flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-[#009270]" /> Clubs ({results.teams.length})
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {results.teams.map((t) => (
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
                    className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-[#009270] hover:shadow-md transition-all cursor-pointer flex items-center justify-between gap-3 shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009270]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <ClubCrest teamId={t.id} name={t.name} code={t.code} crestUrl={t.crestUrl} primaryColor={t.primaryColor} size="md" />
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-slate-900 truncate">{t.name}</div>
                        <div className="text-xs text-slate-500 truncate">{t.country || 'Club'}</div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#009270] shrink-0" />
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Players */}
          {results.players && results.players.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between pb-1 border-b border-slate-200">
                <h2 className="text-xs font-black uppercase tracking-wider text-slate-800 font-display flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-blue-600" /> Players ({results.players.length})
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {results.players.map((p) => (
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
                    className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-[#009270] hover:shadow-md transition-all cursor-pointer flex items-center justify-between gap-3 shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009270]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <PlayerAvatar
                        id={p.id}
                        name={p.name}
                        photoUrl={p.photoUrl}
                        number={p.shirtNumber}
                        size="md"
                      />
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-slate-900 truncate">{p.name}</div>
                        <div className="text-xs text-slate-500 truncate">
                          {p.currentTeamName} · #{p.shirtNumber} ({p.position})
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#009270] shrink-0" />
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Competitions */}
          {results.competitions && results.competitions.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between pb-1 border-b border-slate-200">
                <h2 className="text-xs font-black uppercase tracking-wider text-slate-800 font-display flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5 text-amber-500" /> Competitions ({results.competitions.length})
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {results.competitions.map((c) => (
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
                    className="p-4 rounded-2xl bg-white border border-slate-200 hover:border-[#009270] hover:shadow-md transition-all cursor-pointer flex items-center justify-between gap-3 shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009270]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <CompetitionBadge id={c.id} name={c.name} emblemUrl={c.emblem} size="md" />
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-slate-900 truncate">{c.name}</div>
                        <div className="text-xs text-slate-500 truncate">{c.country} · {c.season}</div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#009270] shrink-0" />
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
};
