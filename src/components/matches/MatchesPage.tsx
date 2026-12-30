/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Comprehensive Real Football Matches & Fixtures Hub
 * Directly fetches and renders genuine provider schedule with date navigation, competition grouping, and table views.
 */

import React, { useState, useEffect } from 'react';
import {
  Calendar,
  Clock,
  ChevronLeft,
  ChevronRight,
  List,
  Grid,
  Ticket,
  MapPin,
  CalendarDays,
  Layers,
  Search,
  AlertCircle,
  RefreshCw,
  Target,
} from 'lucide-react';
import { Match } from '../../types/football';
import { footballApi } from '../../services/footballApi';
import { MatchCard } from './MatchCard';
import { ClubCrest } from '../common/ClubCrest';
import { TicketModal } from '../common/TicketModal';
import { useApp } from '../../context/AppContext';
import { CategoryFilterBar } from '../common/CategoryFilterBar';
import { formatKickoffTime, matchesCategoryFilter } from '../../utils/footballClassification';
import type { GlobalGenderFilter } from '../../types/football';

export const MatchesPage: React.FC = () => {
  const { navigateTo, isMatchFollowed, preferredCategory, setPreferredCategory, preferredTimezone } = useApp();

  // Dynamic Today's Date (YYYY-MM-DD)
  const getTodayStr = () => new Date().toISOString().split('T')[0];

  const [selectedDate, setSelectedDate] = useState<string>(getTodayStr());
  const [dateHorizon, setDateHorizon] = useState<'SELECTED_DATE' | 'TOMORROW' | 'NEXT_7' | 'NEXT_30'>('SELECTED_DATE');
  const [selectedCompId, setSelectedCompId] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'LIVE' | 'SCHEDULED' | 'FINISHED' | 'POSTPONED' | 'FOLLOWED'>('ALL');
  const [viewMode, setViewMode] = useState<'TABLE' | 'CARDS'>('TABLE');
  const [groupByCompetition, setGroupByCompetition] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState('');

  const [matches, setMatches] = useState<Match[]>(() => footballApi.getAllMatches());
  const [isLoading, setIsLoading] = useState<boolean>(() => footballApi.getIsLoading());
  const [errorMessage, setErrorMessage] = useState<string | null>(() => footballApi.getErrorMessage());
  const [lastUpdated, setLastUpdated] = useState<string | null>(() => footballApi.getLastUpdated());

  // Ticket modal state
  const [ticketModalMatch, setTicketModalMatch] = useState<Match | null>(null);

  // Saved personal Matchday Predictor picks (strictly localStorage)
  const savedPicks = React.useMemo(() => {
    if (typeof window === 'undefined') return [] as Array<{
      matchId: string;
      label: string;
      outcome: 'HOME' | 'DRAW' | 'AWAY';
      homeScore?: number;
      awayScore?: number;
      gradedResult?: 'EXACT' | 'CORRECT' | 'MISS';
    }>;
    try {
      const raw = window.localStorage.getItem('footbuzz_predictions_v1');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? Object.values(parsed).slice(0, 6) as any[] : [];
    } catch {
      return [];
    }
  }, [matches.length]);

  // Subscribe to service updates
  useEffect(() => {
    const unsubscribe = footballApi.subscribe(() => {
      setMatches([...footballApi.getAllMatches()]);
      setIsLoading(footballApi.getIsLoading());
      setErrorMessage(footballApi.getErrorMessage());
      setLastUpdated(footballApi.getLastUpdated());
    });
    return unsubscribe;
  }, []);

  // Fetch when selected date or horizon changes
  useEffect(() => {
    let horizonParam = 'today';
    if (dateHorizon === 'TOMORROW') horizonParam = 'tomorrow';
    else if (dateHorizon === 'NEXT_7') horizonParam = '7days';
    else if (dateHorizon === 'NEXT_30') horizonParam = '30days';

    footballApi.fetchMatches(selectedDate, horizonParam);
  }, [selectedDate, dateHorizon]);

  // Date formatters
  const formatDateFull = (dateStr: string) => {
    try {
      const parts = dateStr.split('-');
      if (parts.length === 3) {
        const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
        return d.toLocaleDateString('en-US', {
          weekday: 'long',
          month: 'long',
          day: 'numeric',
          year: 'numeric',
        });
      }
    } catch (e) {
      // fallback
    }
    return dateStr;
  };

  const shiftDate = (days: number) => {
    try {
      const parts = selectedDate.split('-');
      const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
      d.setDate(d.getDate() + days);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const dd = String(d.getDate()).padStart(2, '0');
      setSelectedDate(`${yyyy}-${mm}-${dd}`);
      setDateHorizon('SELECTED_DATE');
    } catch (e) {
      // fallback
    }
  };

  // Real category counts across the loaded date/horizon dataset
  const categoryCounts: Partial<Record<GlobalGenderFilter, number>> = matches.reduce(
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

  // Filter matches based on football category, search query, competition, status
  const filteredMatches = matches.filter((match) => {
    // Global category filter (All / Men's / Women's / Youth / Other)
    if (!matchesCategoryFilter(match.gender, preferredCategory, match.ageGroup)) return false;

    // Competition filter
    if (selectedCompId !== 'all' && match.competitionId !== selectedCompId) return false;

    // Status filter
    if (statusFilter === 'LIVE' && match.status !== 'LIVE' && match.status !== 'HT') return false;
    if (statusFilter === 'SCHEDULED' && match.status !== 'SCHEDULED') return false;
    if (statusFilter === 'FINISHED' && match.status !== 'FINISHED') return false;
    if (statusFilter === 'POSTPONED' && match.status !== 'POSTPONED' && match.status !== 'CANCELLED') return false;
    if (statusFilter === 'FOLLOWED' && !isMatchFollowed(match.id)) return false;

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchText = `${match.homeTeam.name} ${match.homeTeam.shortName} ${match.awayTeam.name} ${match.awayTeam.shortName} ${match.competitionName} ${match.venue} ${match.city}`.toLowerCase();
      if (!matchText.includes(q)) return false;
    }

    return true;
  });

  const liveMatches = filteredMatches.filter((m) => m.status === 'LIVE' || m.status === 'HT');
  const scheduledMatches = filteredMatches.filter((m) => m.status === 'SCHEDULED');
  const finishedMatches = filteredMatches.filter((m) => m.status === 'FINISHED');
  const postponedMatches = filteredMatches.filter((m) => m.status === 'POSTPONED' || m.status === 'CANCELLED');

  // Extract distinct competitions ordered by priority
  const dynamicCompetitions = Array.from(
    new Map(
      matches.map((m) => [
        m.competitionId,
        {
          id: m.competitionId,
          name: m.competitionName,
          category: m.competitionCategory,
          emblem: m.competitionEmblem,
          sortPriority: m.sortPriority ?? 999,
        },
      ])
    ).values()
  ).sort((a, b) => a.sortPriority - b.sortPriority || a.name.localeCompare(b.name));

  // Table row renderer
  const renderTableRow = (match: Match) => {
    const isLive = match.status === 'LIVE' || match.status === 'HT';
    const isFinished = match.status === 'FINISHED';
    const isScheduled = match.status === 'SCHEDULED';
    const isPostponed = match.status === 'POSTPONED' || match.status === 'CANCELLED';

    return (
      <tr
        key={`row-${match.id}`}
        onClick={() => {
          footballApi.cacheMatch(match);
          navigateTo('match-centre', { matchId: match.id });
        }}
        className="border-b border-slate-100 dark:border-slate-800 hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors cursor-pointer group text-xs text-slate-800 dark:text-slate-200"
      >
        {/* Time / Minute */}
        <td className="py-3 px-3 sm:px-4 whitespace-nowrap tabular-nums">
          {isLive ? (
            <span className="inline-flex items-center gap-1 font-bold text-[#0B1210] bg-[#F5A524] px-2 py-0.5 rounded">
              {match.status === 'HT' ? 'HT' : match.minute ? `${match.minute}'` : 'LIVE'}
            </span>
          ) : isFinished ? (
            <span className="font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">FT</span>
          ) : isPostponed ? (
            <span className="font-bold text-amber-800 dark:text-amber-200 bg-amber-100 dark:bg-amber-950/60 px-2 py-0.5 rounded">P-P</span>
          ) : (
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {formatKickoffTime(match, preferredTimezone)}
            </span>
          )}
        </td>

        {/* Status */}
        <td className="py-3 px-2 sm:px-3 whitespace-nowrap">
          {isLive ? (
            <span className="px-2 py-0.5 rounded bg-[#F5A524] text-[#0B1210] font-black text-[10px] tracking-wider uppercase">
              LIVE
            </span>
          ) : isFinished ? (
            <span className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold text-[10px]">
              Finished
            </span>
          ) : isPostponed ? (
            <span className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 font-bold text-[10px]">
              Postponed
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-[#00745A] dark:text-emerald-300 font-bold text-[10px]">
              Scheduled
            </span>
          )}
        </td>

        {/* Home Team */}
        <td className="py-3 px-3 sm:px-4 text-right">
          <div className="flex items-center justify-end gap-2 font-bold text-slate-900 dark:text-white group-hover:text-[#009270] dark:group-hover:text-emerald-400 transition-colors">
            <span className="truncate">{match.homeTeam.shortName || match.homeTeam.name}</span>
            <ClubCrest teamId={match.homeTeam.id} name={match.homeTeam.name} code={match.homeTeam.code} crestUrl={match.homeTeam.crestUrl} size="xs" />
          </div>
        </td>

        {/* Score / Divider (Displays '—' for missing or scheduled scores) */}
        <td className="py-3 px-2 text-center whitespace-nowrap">
          {match.score.home !== null && match.score.away !== null ? (
            <div className="inline-flex items-center gap-1 tabular-nums font-black text-sm px-2.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700">
              <span>{match.score.home}</span>
              <span className="text-slate-400">–</span>
              <span>{match.score.away}</span>
            </div>
          ) : (
            <span className="text-slate-400 tabular-nums font-semibold text-xs">—</span>
          )}
        </td>

        {/* Away Team */}
        <td className="py-3 px-3 sm:px-4 text-left">
          <div className="flex items-center justify-start gap-2 font-bold text-slate-900 dark:text-white group-hover:text-[#009270] dark:group-hover:text-emerald-400 transition-colors">
            <ClubCrest teamId={match.awayTeam.id} name={match.awayTeam.name} code={match.awayTeam.code} crestUrl={match.awayTeam.crestUrl} size="xs" />
            <span className="truncate">{match.awayTeam.shortName || match.awayTeam.name}</span>
          </div>
        </td>

        {/* Competition */}
        <td className="py-3 px-3 text-slate-600 dark:text-slate-400 hidden md:table-cell">
          <div className="flex items-center gap-1.5 truncate max-w-[160px]">
            <span className="truncate text-[11px] font-medium">{match.competitionName}</span>
          </div>
        </td>

        {/* Venue */}
        <td className="py-3 px-3 hidden lg:table-cell text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[180px]">
          <div className="flex items-center gap-1 truncate">
            <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
            <span className="truncate">{match.venue || match.city || 'Stadium'}</span>
          </div>
        </td>

        {/* Action Button */}
        <td className="py-3 px-3 sm:px-4 text-right whitespace-nowrap">
          {match.ticketInfo && match.ticketInfo.available && isScheduled ? (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setTicketModalMatch(match);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-[#009270] dark:text-emerald-300 font-bold text-[11px] border border-emerald-200 dark:border-emerald-700/60 transition-colors"
            >
              <Ticket className="w-3 h-3" />
              <span>Tickets</span>
            </button>
          ) : (
            <span className="text-[11px] font-bold text-[#009270] dark:text-emerald-400 group-hover:underline">
              Match Centre →
            </span>
          )}
        </td>
      </tr>
    );
  };

  return (
    <div className="space-y-6 pb-16 animate-in fade-in duration-200">
      {/* 1. HEADER & DATE BANNER */}
      <div className="bg-white dark:bg-[#0B172A] rounded-2xl border border-slate-200 dark:border-slate-700/80 p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-[#00745A] dark:text-emerald-300 text-xs font-bold uppercase tracking-wider mb-1.5">
              <Calendar className="w-3.5 h-3.5" />
              Official Football Fixtures &amp; Results Hub
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white font-display">
              {dateHorizon === 'SELECTED_DATE'
                ? formatDateFull(selectedDate)
                : dateHorizon === 'TOMORROW'
                ? 'Tomorrow · Scheduled Matches'
                : dateHorizon === 'NEXT_7'
                ? 'Next 7 Days Schedule'
                : 'Next 30 Days Fixtures'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              <span>Timezone: {preferredTimezone}</span>
              {lastUpdated && (
                <span className="text-slate-400 dark:text-slate-500">· Last verified: {new Date(lastUpdated).toLocaleTimeString()}</span>
              )}
            </p>
          </div>

          {/* Table / Cards and Grouping Toggles */}
          <div className="flex items-center gap-2 self-start md:self-auto">
            <button
              onClick={() => footballApi.fetchMatches(selectedDate, dateHorizon === 'SELECTED_DATE' ? 'today' : '7days')}
              disabled={isLoading}
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors"
              title="Refresh Provider Matches"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-[#009270]' : ''}`} />
            </button>

            <button
              onClick={() => setGroupByCompetition(!groupByCompetition)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all flex items-center gap-1.5 ${
                groupByCompetition
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-700/60 text-[#009270] dark:text-emerald-300'
                  : 'bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title="Group by Competition"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Group by League</span>
            </button>

            <div className="flex items-center rounded-xl bg-slate-100 dark:bg-slate-900/70 p-1 border border-slate-200 dark:border-slate-700 text-xs">
              <button
                onClick={() => setViewMode('TABLE')}
                className={`px-3 py-1 rounded-lg font-bold transition-all flex items-center gap-1 ${
                  viewMode === 'TABLE'
                    ? 'bg-white dark:bg-[#0B172A] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>Table</span>
              </button>
              <button
                onClick={() => setViewMode('CARDS')}
                className={`px-3 py-1 rounded-lg font-bold transition-all flex items-center gap-1 ${
                  viewMode === 'CARDS'
                    ? 'bg-white dark:bg-[#0B172A] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Grid className="w-3.5 h-3.5" />
                <span>Cards</span>
              </button>
            </div>
          </div>
        </div>

        {/* Football Category Filter */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
          <CategoryFilterBar value={preferredCategory} onChange={setPreferredCategory} counts={categoryCounts} />
        </div>

        {/* 2. DATE NAVIGATION BAR */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          {/* Day Stepper */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => shiftDate(-1)}
              className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-1 transition-colors"
              title="Previous Day"
            >
              <ChevronLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Prev Day</span>
            </button>

            <button
              onClick={() => {
                setSelectedDate(getTodayStr());
                setDateHorizon('SELECTED_DATE');
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                selectedDate === getTodayStr() && dateHorizon === 'SELECTED_DATE'
                  ? 'bg-[#009270] text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              Today
            </button>

            <button
              onClick={() => shiftDate(1)}
              className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-1 transition-colors"
              title="Next Day"
            >
              <span className="hidden sm:inline">Next Day</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Calendar Picker + Horizon Quick Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <CalendarDays className="w-3.5 h-3.5 text-slate-400" />
              <span className="hidden sm:inline text-slate-500 dark:text-slate-400">Pick Date:</span>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  if (e.target.value) {
                    setSelectedDate(e.target.value);
                    setDateHorizon('SELECTED_DATE');
                  }
                }}
                className="bg-transparent text-xs font-bold text-slate-900 dark:text-white focus:outline-hidden cursor-pointer"
              />
            </div>

            <button
              onClick={() => setDateHorizon('TOMORROW')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                dateHorizon === 'TOMORROW'
                  ? 'bg-[#009270] text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              Tomorrow
            </button>

            <button
              onClick={() => setDateHorizon('NEXT_7')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                dateHorizon === 'NEXT_7'
                  ? 'bg-[#009270] text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              Next 7 Days
            </button>

            <button
              onClick={() => setDateHorizon('NEXT_30')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                dateHorizon === 'NEXT_30'
                  ? 'bg-[#009270] text-white shadow-xs'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              Next 30 Days
            </button>
          </div>
        </div>

        {/* 3. FILTER TABS & SEARCH */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {[
              { id: 'ALL', label: `All (${filteredMatches.length})` },
              { id: 'FOLLOWED', label: `Your Matches ♡ (${matches.filter((m) => isMatchFollowed(m.id)).length})` },
              { id: 'LIVE', label: `Live (${liveMatches.length})` },
              { id: 'SCHEDULED', label: `Scheduled (${scheduledMatches.length})` },
              { id: 'FINISHED', label: `Finished (${finishedMatches.length})` },
              { id: 'POSTPONED', label: `Postponed (${postponedMatches.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id as any)}
                className={`px-3 py-1 rounded-full text-xs font-bold transition-all whitespace-nowrap ${
                  statusFilter === tab.id
                    ? 'bg-slate-900 dark:bg-[#009270] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {dynamicCompetitions.length > 0 && (
              <select
                value={selectedCompId}
                onChange={(e) => setSelectedCompId(e.target.value)}
                className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-[#009270]"
              >
                <option value="all">All Leagues ({dynamicCompetitions.length})</option>
                {dynamicCompetitions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Filter matches..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 pr-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:border-[#009270]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Saved Matchday Picks Strip (only appears when user has saved picks locally) */}
      {savedPicks.length > 0 && (
        <div className="bg-white dark:bg-[#0B172A] rounded-2xl border border-slate-200 dark:border-slate-700/80 p-4 shadow-xs space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
            <Target className="w-4 h-4 text-[#009270] dark:text-emerald-400" />
            <span>Your Saved Matchday Picks</span>
            <span className="text-[10px] font-mono text-slate-400 font-semibold normal-case">· Saved on this device</span>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {savedPicks.map((p) => (
              <button
                key={`pick-${p.matchId}`}
                onClick={() => navigateTo('match-centre', { matchId: p.matchId })}
                className="shrink-0 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 hover:border-[#009270] text-left transition-colors text-xs"
              >
                <span className="font-bold text-slate-900 dark:text-white">{p.label}</span>
                <span className="ml-2 font-mono text-[10px] font-bold text-[#009270] dark:text-emerald-400">
                  {typeof p.homeScore === 'number' && typeof p.awayScore === 'number'
                    ? `${p.homeScore}–${p.awayScore}`
                    : p.outcome}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 4. MATCH LIST OR EMPTY STATE */}
      {isLoading ? (
        <div className="bg-white dark:bg-[#0B172A] rounded-2xl border border-slate-200 dark:border-slate-700/80 p-12 text-center shadow-xs space-y-3">
          <RefreshCw className="w-8 h-8 text-[#009270] animate-spin mx-auto" />
          <div className="text-sm font-bold text-slate-800 dark:text-slate-200">Retrieving official matches from data provider...</div>
        </div>
      ) : filteredMatches.length === 0 ? (
        <div className="bg-white dark:bg-[#0B172A] rounded-2xl border border-slate-200 dark:border-slate-700/80 p-12 text-center shadow-xs space-y-4">
          <Calendar className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto" />
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">No matches found for this date</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              There are no matches scheduled or reported by the official football provider for {formatDateFull(selectedDate)}.
            </p>
          </div>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              onClick={() => {
                setSelectedDate(getTodayStr());
                setDateHorizon('SELECTED_DATE');
                setSelectedCompId('all');
                setStatusFilter('ALL');
                setSearchQuery('');
              }}
              className="px-4 py-2 rounded-xl bg-[#009270] hover:bg-[#028060] text-white text-xs font-bold shadow-xs transition-colors"
            >
              View Today's Fixtures
            </button>
            <button
              onClick={() => setDateHorizon('NEXT_7')}
              className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold transition-colors"
            >
              View Next 7 Days
            </button>
          </div>
        </div>
      ) : groupByCompetition ? (
        // COMPETITION GROUPED VIEW
        <div className="space-y-6">
          {dynamicCompetitions.map((comp) => {
            const compMatches = filteredMatches.filter((m) => m.competitionId === comp.id);
            if (compMatches.length === 0) return null;

            return (
              <div key={`comp-group-${comp.id}`} className="space-y-3">
                <div className="flex items-center justify-between pb-1 border-b border-slate-200 dark:border-slate-700/80">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-black text-slate-900 dark:text-white font-display">{comp.name}</h2>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">({compMatches.length} matches)</span>
                  </div>
                </div>

                {viewMode === 'TABLE' ? (
                  <div className="bg-white dark:bg-[#0B172A] rounded-2xl border border-slate-200 dark:border-slate-700/80 shadow-xs overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                            <th className="py-2.5 px-3 sm:px-4">Time</th>
                            <th className="py-2.5 px-2 sm:px-3">Status</th>
                            <th className="py-2.5 px-3 sm:px-4 text-right">Home</th>
                            <th className="py-2.5 px-2 text-center">Score</th>
                            <th className="py-2.5 px-3 sm:px-4 text-left">Away</th>
                            <th className="py-2.5 px-3 hidden md:table-cell">Competition</th>
                            <th className="py-2.5 px-3 hidden lg:table-cell">Venue</th>
                            <th className="py-2.5 px-3 sm:px-4 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody>{compMatches.map((m) => renderTableRow(m))}</tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {compMatches.map((m) => (
                      <MatchCard key={`grid-${m.id}`} match={m} />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        // TABLE OR CARDS (UNGROUPED)
        viewMode === 'TABLE' ? (
          <div className="bg-white dark:bg-[#0B172A] rounded-2xl border border-slate-200 dark:border-slate-700/80 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/60 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    <th className="py-2.5 px-3 sm:px-4">Time</th>
                    <th className="py-2.5 px-2 sm:px-3">Status</th>
                    <th className="py-2.5 px-3 sm:px-4 text-right">Home</th>
                    <th className="py-2.5 px-2 text-center">Score</th>
                    <th className="py-2.5 px-3 sm:px-4 text-left">Away</th>
                    <th className="py-2.5 px-3 hidden md:table-cell">Competition</th>
                    <th className="py-2.5 px-3 hidden lg:table-cell">Venue</th>
                    <th className="py-2.5 px-3 sm:px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>{filteredMatches.map((m) => renderTableRow(m))}</tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredMatches.map((m) => (
              <MatchCard key={`grid-${m.id}`} match={m} />
            ))}
          </div>
        )
      )}

      {/* Ticket Modal */}
      <TicketModal
        match={ticketModalMatch}
        isOpen={Boolean(ticketModalMatch)}
        onClose={() => setTicketModalMatch(null)}
      />
    </div>
  );
};
