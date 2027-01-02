/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz Competition Detail Page — Live ESPN Standings, Top Scorers & Assists.
 * Supports both internal IDs (`comp-pl`, `comp-isl`) and ESPN slugs (`eng.1`, `ind.1`, `uefa.champions`).
 * Zero fabricated points tables or goalscorer counts.
 */

import React, { useEffect, useState } from 'react';
import { ArrowLeft, Trophy, History, ArrowUp, ArrowDown, Minus, Loader2, RefreshCw } from 'lucide-react';
import { footballApi } from '../../services/footballApi';
import { OFFICIAL_PROVIDER_COMPETITIONS } from '../../services/espnCompetitionService';
import { useApp } from '../../context/AppContext';
import { ClubCrest } from '../common/ClubCrest';
import { CompetitionBadge } from '../common/CompetitionBadge';
import { MatchCard } from '../matches/MatchCard';
import { PlayerAvatar } from '../common/PlayerAvatar';
import { resolveCompetitionRecordBySlugOrId } from '../../utils/urlArchitecture';

interface LiveStandingRow {
  position: number;
  rankChange: number;
  teamId: string;
  providerTeamId: string;
  teamName: string;
  teamShortName: string;
  logoUrl?: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  zoneLabel?: string;
  zoneColor?: string;
}

interface LiveLeaderRow {
  rank: number;
  playerId: string;
  playerName: string;
  teamName: string;
  teamLogoUrl?: string;
  value: number;
  matches: number | null;
  displayValue: string;
}

interface LiveStandingsPayload {
  leagueSlug: string;
  leagueName: string;
  season?: string;
  standingsName?: string;
  rows: LiveStandingRow[];
  topScorers: LiveLeaderRow[];
  topAssists: LiveLeaderRow[];
  source: 'espn-live' | 'unavailable';
  lastUpdated?: string;
}

const COMP_SLUG_MAP: Record<string, string> = {
  'comp-isl': 'ind.1',
  'comp-pl': 'eng.1',
  'comp-ucl': 'uefa.champions',
  'comp-laliga': 'esp.1',
  'comp-bundesliga': 'ger.1',
  'comp-seriea': 'ita.1',
  'comp-ligue1': 'fra.1',
  'comp-facup': 'eng.fa',
  'comp-copa-america': 'conmebol.america',
  'comp-euro': 'uefa.euro',
  'comp-fifa-worldcup': 'fifa.world',
  'comp-afc-asian-cup': 'afc.asian.cup',
  'comp-libertadores': 'conmebol.libertadores',
};

export const CompetitionDetailPage: React.FC<{ competitionId: string }> = ({ competitionId }) => {
  const { navigateTo } = useApp();

  const localComp = footballApi.getCompetitionById(competitionId);
  const resolvedRec = resolveCompetitionRecordBySlugOrId(competitionId);
  const providerSlug =
    resolvedRec?.providerSlug ||
    COMP_SLUG_MAP[competitionId.toLowerCase()] ||
    (localComp ? COMP_SLUG_MAP[localComp.id.toLowerCase()] : undefined) ||
    competitionId.toLowerCase();
  const providerMeta = OFFICIAL_PROVIDER_COMPETITIONS.find(
    (c) =>
      c.slug.toLowerCase() === providerSlug ||
      c.id.toLowerCase() === competitionId.toLowerCase() ||
      (localComp && c.id.toLowerCase() === localComp.id.toLowerCase())
  );

  const compName = localComp?.name || providerMeta?.name || '';
  const compCountry = localComp?.country || providerMeta?.country || '';
  const compSeason = localComp?.season || providerMeta?.seasonDisplay || '';
  const compEmblem = (localComp as any)?.emblem || providerMeta?.logoUrl;
  const matches = localComp ? footballApi.getCompetitionMatches(localComp.id) : [];

  const [activeTab, setActiveTab] = useState<'standings' | 'scorers' | 'matches' | 'history'>('standings');
  const [leaderMode, setLeaderMode] = useState<'goals' | 'assists'>('goals');
  const [liveData, setLiveData] = useState<LiveStandingsPayload | null>(null);
  const [loadingLive, setLoadingLive] = useState<boolean>(true);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    let active = true;
    setLoadingLive(true);
    fetch(`/api/standings?league=${encodeURIComponent(providerSlug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json: LiveStandingsPayload | null) => {
        if (!active) return;
        setLiveData(json && Array.isArray(json.rows) ? json : null);
      })
      .catch(() => {
        if (active) setLiveData(null);
      })
      .finally(() => {
        if (active) setLoadingLive(false);
      });
    return () => {
      active = false;
    };
  }, [providerSlug, refreshTick]);

  if (!localComp && !providerMeta) {
    return (
      <div className="p-8 text-center text-slate-600 dark:text-slate-300 bg-white dark:bg-[#0B172A] rounded-2xl border border-slate-200 dark:border-slate-700">
        Competition not found.{' '}
        <button
          onClick={() => navigateTo('competitions')}
          className="text-[#009270] font-bold underline cursor-pointer"
        >
          Back to Competitions
        </button>
      </div>
    );
  }

  const displayName = compName || liveData?.leagueName || providerSlug.toUpperCase();
  const displaySeason = liveData?.season || compSeason;
  const hasLiveStandings = Boolean(liveData && liveData.rows.length > 0);
  const activeLeaders = leaderMode === 'goals' ? liveData?.topScorers || [] : liveData?.topAssists || [];
  const zones = Array.from(
    new Map(
      (liveData?.rows || [])
        .filter((r) => r.zoneLabel)
        .map((r) => [r.zoneLabel!, r.zoneColor || '#009270'])
    ).entries()
  );

  return (
    <div className="space-y-6 pb-20 animate-in fade-in duration-200">
      {/* Breadcrumb Back */}
      <button
        onClick={() => navigateTo('competitions')}
        className="flex items-center gap-1.5 text-xs font-bold text-[#009270] hover:underline transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Competitions</span>
      </button>

      {/* Header Banner */}
      <div className="rounded-2xl bg-white dark:bg-[#0B172A] border border-slate-200 dark:border-slate-700/80 p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 shadow-xs">
        <div className="flex items-center gap-4">
          <CompetitionBadge
            id={localComp?.id || providerMeta?.id || providerSlug}
            name={displayName}
            emblemUrl={compEmblem}
            size="lg"
          />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#009270]">
                {[compCountry, displaySeason].filter(Boolean).join(' · ')}
              </span>
              {localComp?.founded ? (
                <span className="text-slate-400 dark:text-slate-500 text-xs">· Founded {localComp.founded}</span>
              ) : null}
              {providerMeta?.gender && (
                <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-bold uppercase">
                  {providerMeta.gender}
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white font-display mt-0.5">
              {displayName}
            </h1>
            {localComp?.historySummary && (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xl leading-relaxed">
                {localComp.historySummary}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-4 px-4 py-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs shrink-0">
          {localComp?.trophyName && (
            <div>
              <div className="text-slate-400 dark:text-slate-400 text-[11px]">Trophy</div>
              <div className="font-bold text-slate-900 dark:text-white mt-0.5">{localComp.trophyName}</div>
            </div>
          )}
          <div className={localComp?.trophyName ? 'border-l border-slate-200 dark:border-slate-700 pl-4' : ''}>
            <div className="text-slate-400 text-[11px]">Status</div>
            <div className="font-bold text-[#009270] mt-0.5 flex items-center gap-1.5">
              <span>{hasLiveStandings ? 'Live Table' : localComp?.currentRound || 'Directory'}</span>
              <button
                type="button"
                onClick={() => setRefreshTick((n) => n + 1)}
                aria-label="Refresh standings"
                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingLive ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Tab Switcher */}
      <div className="flex items-center gap-1 p-1 bg-white dark:bg-[#0B172A] border border-slate-200 dark:border-slate-700/80 rounded-xl overflow-x-auto shadow-2xs">
        {(
          [
            { id: 'standings', label: 'Points Table' },
            { id: 'scorers', label: 'Top Scorers & Assists' },
            { id: 'matches', label: 'Fixtures & Matches' },
            ...(localComp?.allTimeChampions?.length ? [{ id: 'history', label: 'All-Time Champions' }] : []),
          ] as Array<{ id: 'standings' | 'scorers' | 'matches' | 'history'; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-all whitespace-nowrap cursor-pointer ${
              activeTab === tab.id
                ? 'bg-[#009270] text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 1. LIVE STANDINGS TAB */}
      {activeTab === 'standings' && (
        <div className="rounded-2xl bg-white dark:bg-[#0B172A] border border-slate-200 dark:border-slate-700/80 overflow-hidden shadow-xs">
          {loadingLive ? (
            <div className="p-10 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin text-[#009270]" />
              <span>Loading live standings for {displayName}...</span>
            </div>
          ) : hasLiveStandings ? (
            <>
              <div className="px-4 py-2.5 bg-emerald-50/70 dark:bg-emerald-950/30 border-b border-emerald-200/70 dark:border-emerald-900/60 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-emerald-900 dark:text-emerald-200">
                <span>Live ESPN Standings · {liveData?.rows.length} teams</span>
                {liveData?.lastUpdated && (
                  <span className="font-mono text-emerald-800/80 dark:text-emerald-300/80">
                    Updated {new Date(liveData.lastUpdated).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400 font-mono text-[11px]">
                      <th className="py-3 px-3 sm:px-4 w-14 text-center">#</th>
                      <th className="py-3 px-3 sm:px-4">Club</th>
                      <th className="py-3 px-2 text-center">P</th>
                      <th className="py-3 px-2 text-center">W</th>
                      <th className="py-3 px-2 text-center">D</th>
                      <th className="py-3 px-2 text-center">L</th>
                      <th className="py-3 px-2 text-center hidden sm:table-cell">GF</th>
                      <th className="py-3 px-2 text-center hidden sm:table-cell">GA</th>
                      <th className="py-3 px-2 text-center">GD</th>
                      <th className="py-3 px-3 sm:px-4 text-center font-bold text-slate-900 dark:text-white">PTS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {liveData!.rows.map((row) => (
                      <tr
                        key={`live-stand-${row.teamId}-${row.position}`}
                        onClick={() => navigateTo('team-detail', { teamId: row.teamId })}
                        className="hover:bg-emerald-50/50 dark:hover:bg-emerald-950/20 transition-colors cursor-pointer"
                      >
                        <td className="py-3 px-3 sm:px-4 text-center font-mono font-bold text-slate-700 dark:text-slate-200">
                          <div className="inline-flex items-center gap-1">
                            <span
                              className="w-1 h-5 rounded-full shrink-0"
                              style={{ backgroundColor: row.zoneColor || 'transparent' }}
                              title={row.zoneLabel || undefined}
                            />
                            <span className="w-5 text-center tabular-nums">{row.position}</span>
                            {row.rankChange > 0 ? (
                              <ArrowUp className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                            ) : row.rankChange < 0 ? (
                              <ArrowDown className="w-3 h-3 text-rose-500" />
                            ) : (
                              <Minus className="w-2.5 h-2.5 text-slate-300 dark:text-slate-600" />
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3 sm:px-4 font-bold text-slate-900 dark:text-white">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <ClubCrest
                              name={row.teamName}
                              teamId={row.teamId}
                              crestUrl={row.logoUrl}
                              size="xs"
                            />
                            <span className="hover:text-[#009270] transition-colors truncate">
                              {row.teamName}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-2 text-center font-mono text-slate-700 dark:text-slate-300 tabular-nums">{row.played}</td>
                        <td className="py-3 px-2 text-center font-mono text-slate-700 dark:text-slate-300 tabular-nums">{row.won}</td>
                        <td className="py-3 px-2 text-center font-mono text-slate-700 dark:text-slate-300 tabular-nums">{row.drawn}</td>
                        <td className="py-3 px-2 text-center font-mono text-slate-700 dark:text-slate-300 tabular-nums">{row.lost}</td>
                        <td className="py-3 px-2 text-center font-mono text-slate-500 dark:text-slate-400 hidden sm:table-cell tabular-nums">{row.goalsFor}</td>
                        <td className="py-3 px-2 text-center font-mono text-slate-500 dark:text-slate-400 hidden sm:table-cell tabular-nums">{row.goalsAgainst}</td>
                        <td className="py-3 px-2 text-center font-mono font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                          {row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}
                        </td>
                        <td className="py-3 px-3 sm:px-4 text-center font-mono font-black text-sm text-[#009270] tabular-nums">
                          {row.points}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {zones.length > 0 && (
                <div className="px-4 py-3 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 flex flex-wrap gap-3 text-[11px] text-slate-600 dark:text-slate-400">
                  {zones.map(([label, color]) => (
                    <span key={label} className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: color }} />
                      <span>{label}</span>
                    </span>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="p-8 text-center text-slate-500 dark:text-slate-400 text-xs space-y-1">
              <div className="font-bold text-slate-700 dark:text-slate-200">
                Live standings unavailable for {displayName}.
              </div>
              <p>Knockout cups, international tournaments, or temporarily rate-limited feeds do not publish a live table.</p>
            </div>
          )}
        </div>
      )}

      {/* 2. TOP SCORERS & ASSISTS TAB */}
      {activeTab === 'scorers' && (
        <div className="rounded-2xl bg-white dark:bg-[#0B172A] border border-slate-200 dark:border-slate-700/80 p-5 sm:p-6 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-500" />
              {leaderMode === 'goals' ? 'Golden Boot · Top Goalscorers' : 'Playmaker · Top Assists'}
            </h3>

            <div className="inline-flex items-center rounded-xl bg-slate-100 dark:bg-slate-800 p-1 border border-slate-200 dark:border-slate-700 text-xs">
              <button
                type="button"
                onClick={() => setLeaderMode('goals')}
                className={`px-3 py-1 rounded-lg font-bold transition-colors cursor-pointer ${
                  leaderMode === 'goals'
                    ? 'bg-white dark:bg-[#0B172A] text-[#009270] shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Goals
              </button>
              <button
                type="button"
                onClick={() => setLeaderMode('assists')}
                className={`px-3 py-1 rounded-lg font-bold transition-colors cursor-pointer ${
                  leaderMode === 'assists'
                    ? 'bg-white dark:bg-[#0B172A] text-[#009270] shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Assists
              </button>
            </div>
          </div>

          {loadingLive ? (
            <div className="p-8 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin text-[#009270]" />
              <span>Loading live player leaders...</span>
            </div>
          ) : activeLeaders.length === 0 ? (
            <div className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
              Live {leaderMode === 'goals' ? 'goalscorer' : 'assist'} leaders are currently unavailable for {displayName}.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {activeLeaders.map((scorer) => (
                <button
                  key={`leader-${leaderMode}-${scorer.playerId}-${scorer.rank}`}
                  type="button"
                  onClick={() => navigateTo('search', { query: scorer.playerName })}
                  className="text-left p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/80 hover:border-[#009270] cursor-pointer flex items-center justify-between gap-3 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-sm font-black text-amber-600 dark:text-amber-400 w-6 shrink-0 tabular-nums">
                      #{scorer.rank}
                    </span>
                    <PlayerAvatar
                      id={scorer.playerId}
                      name={scorer.playerName}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {scorer.playerName}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {scorer.teamName}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="font-mono text-base font-black text-[#009270] tabular-nums">
                      {scorer.value}{' '}
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 font-sans font-normal">
                        {leaderMode === 'goals' ? 'goals' : 'assists'}
                      </span>
                    </div>
                    {scorer.matches !== null && (
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {scorer.matches} apps
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3. MATCHES TAB */}
      {activeTab === 'matches' && (
        <div className="space-y-4">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Fixtures & Results</h3>
          {matches.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {matches.map((m) => (
                <MatchCard key={m.id} match={m} />
              ))}
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400 bg-white dark:bg-[#0B172A] rounded-2xl border border-slate-200 dark:border-slate-700/80">
              No live or scheduled fixtures reported for {displayName} in the current date window.
            </div>
          )}
        </div>
      )}

      {/* 4. HISTORY TAB */}
      {activeTab === 'history' && localComp?.allTimeChampions && (
        <div className="rounded-2xl bg-white dark:bg-[#0B172A] border border-slate-200 dark:border-slate-700/80 p-6 space-y-4 shadow-xs">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <History className="w-4 h-4 text-[#009270]" /> Historical Championship Roll
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {localComp.allTimeChampions.map((champ, idx) => (
              <div
                key={`champ-${idx}`}
                className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/80 flex items-center justify-between"
              >
                <div className="flex items-center gap-2.5">
                  <Trophy className="w-4 h-4 text-amber-500 shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">{champ.team}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Last won: {champ.lastWon}</div>
                  </div>
                </div>
                <div className="font-mono text-xs font-bold text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded bg-amber-100/70 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800">
                  {champ.titles} {champ.titles === 1 ? 'Title' : 'Titles'}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
