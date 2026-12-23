/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz 2.0 Compact, Readable Match Card
 * - Explicit competition name + football category badge (Men's / Women's / Youth / Unclassified)
 * - Local timezone kickoff formatting via preferredTimezone
 * - Selective live red (#EF4444) strictly for active live indicators
 */

import React, { useState } from 'react';
import { Heart, Bell, Share2, Ticket } from 'lucide-react';
import { Match } from '../../types/football';
import { ClubCrest } from '../common/ClubCrest';
import { TicketModal } from '../common/TicketModal';
import { MatchShareModal } from './MatchShareModal';
import { useApp } from '../../context/AppContext';
import { getMatchCountdown } from '../../utils/footballUtils';
import {
  formatKickoffTime,
  getCategoryShortLabel,
  normalizeMatchStatus,
} from '../../utils/footballClassification';
import { footballApi } from '../../services/footballApi';

function getCategoryBadgeClasses(gender?: string): string {
  const g = (gender || 'UNKNOWN').toUpperCase();
  if (g === 'WOMEN') return 'bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800';
  if (g === 'YOUTH') return 'bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800';
  if (g === 'MEN') return 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700';
  return 'bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800';
}

export const MatchCard: React.FC<{
  match: Match;
  variant?: 'default' | 'strip' | 'featured';
}> = ({ match, variant = 'default' }) => {
  const {
    navigateTo,
    isMatchFollowed,
    toggleFollowMatch,
    remindedMatchIds,
    toggleMatchReminder,
    preferredTimezone,
  } = useApp();

  const [ticketModalOpen, setTicketModalOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);

  const isFollowed = isMatchFollowed(match.id);
  const isReminded = remindedMatchIds.includes(match.id);

  const normStatus = match.statusNormalized || normalizeMatchStatus(match.status);
  const isLive = normStatus === 'LIVE' || normStatus === 'HALF_TIME' || normStatus === 'EXTRA_TIME';
  const isScheduled = normStatus === 'SCHEDULED';
  const isFinished = normStatus === 'FINISHED';
  const isPostponed = normStatus === 'POSTPONED';
  const isCancelled = normStatus === 'CANCELLED';

  const localKickoff = formatKickoffTime(match, preferredTimezone);
  const categoryLabel = getCategoryShortLabel(match.gender);
  const countdown = getMatchCountdown(match.date, match.time, match.kickoffTimestamp, match.timezone);

  const goalEvents = Array.isArray(match.events)
    ? match.events.filter((e) => e.type === 'GOAL' || e.type === 'PENALTY_GOAL')
    : [];

  const homeScore = match.score.home;
  const awayScore = match.score.away;

  const openMatch = () => {
    footballApi.cacheMatch(match);
    navigateTo('match-centre', { matchId: match.id });
  };

  let statusLabel = localKickoff;
  if (normStatus === 'HALF_TIME') statusLabel = 'HT';
  else if (normStatus === 'EXTRA_TIME') statusLabel = 'ET';
  else if (normStatus === 'LIVE') statusLabel = match.minute ? `${match.minute}'` : 'LIVE';
  else if (isFinished) statusLabel = 'FT';
  else if (isPostponed) statusLabel = 'Postponed';
  else if (isCancelled) statusLabel = 'Cancelled';

  let headline = '';
  if (isLive) {
    if (homeScore !== null && awayScore !== null) {
      if (homeScore > awayScore) headline = `${match.homeTeam.shortName} lead`;
      else if (awayScore > homeScore) headline = `${match.awayTeam.shortName} lead`;
      else headline = 'Scores level';
    } else {
      headline = 'In progress';
    }
  } else if (isFinished) {
    if (homeScore !== null && awayScore !== null) {
      if (homeScore > awayScore) headline = `${match.homeTeam.shortName} won`;
      else if (awayScore > homeScore) headline = `${match.awayTeam.shortName} won`;
      else headline = 'Draw';
    } else {
      headline = 'Full Time';
    }
  } else if (isPostponed) {
    headline = match.postponedReason || 'Match postponed';
  } else if (isCancelled) {
    headline = 'Match cancelled';
  } else {
    headline = countdown.isUpcoming ? countdown.text : `${match.venue || match.city || 'Scheduled'}`;
  }

  // Strip Variant (horizontal scroller)
  if (variant === 'strip') {
    return (
      <div
        onClick={openMatch}
        className="w-[268px] shrink-0 bg-white dark:bg-[#0d1f2f] rounded-xl border border-slate-200 dark:border-slate-700/80 hover:border-[#008F72] p-3 shadow-xs hover:shadow-md transition-all cursor-pointer flex flex-col justify-between select-none"
      >
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
          <div className="min-w-0 flex items-center gap-1.5">
            <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border shrink-0 ${getCategoryBadgeClasses(match.gender)}`}>
              {categoryLabel}
            </span>
            <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 truncate">
              {match.competitionName}
            </span>
          </div>

          {isLive ? (
            <span className="inline-flex items-center gap-1 font-mono font-bold text-[#EF4444] text-[10px] shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-[#EF4444] animate-live" />
              {statusLabel}
            </span>
          ) : (
            <span className={`font-mono text-[10px] font-bold shrink-0 ${
              isPostponed || isCancelled ? 'text-amber-700 dark:text-amber-400' : 'text-slate-500 dark:text-slate-400'
            }`}>
              {statusLabel}
            </span>
          )}
        </div>

        <div className="py-2 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <ClubCrest name={match.homeTeam.name} code={match.homeTeam.code} country={match.homeTeam.country} crestUrl={match.homeTeam.crestUrl} size="xs" />
              <span className="text-xs font-bold text-slate-900 dark:text-white truncate">{match.homeTeam.shortName}</span>
            </div>
            <span className={`font-mono text-sm font-black tabular-nums ${isLive ? 'text-[#EF4444]' : 'text-slate-900 dark:text-white'}`}>
              {isLive || isFinished ? (homeScore ?? 0) : '—'}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <ClubCrest name={match.awayTeam.name} code={match.awayTeam.code} country={match.awayTeam.country} crestUrl={match.awayTeam.crestUrl} size="xs" />
              <span className="text-xs font-bold text-slate-900 dark:text-white truncate">{match.awayTeam.shortName}</span>
            </div>
            <span className={`font-mono text-sm font-black tabular-nums ${isLive ? 'text-[#EF4444]' : 'text-slate-900 dark:text-white'}`}>
              {isLive || isFinished ? (awayScore ?? 0) : '—'}
            </span>
          </div>
        </div>

        <div className="pt-1.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-1 text-[11px]">
          <span className="font-medium text-slate-500 dark:text-slate-400 truncate">{headline}</span>
          <span className="text-[#008F72] font-bold shrink-0">Details →</span>
        </div>
      </div>
    );
  }

  // Standard & Featured Card
  const homeGoals = goalEvents.filter((g) => g.isHomeTeam || g.teamId === match.homeTeam.id);
  const awayGoals = goalEvents.filter((g) => !g.isHomeTeam && g.teamId !== match.homeTeam.id);

  return (
    <>
      <article
        onClick={openMatch}
        className={`group bg-white dark:bg-[#0d1f2f] rounded-xl border transition-all cursor-pointer select-none p-4 space-y-3 shadow-xs hover:shadow-md ${
          variant === 'featured'
            ? 'border-[#008F72]/50 hover:border-[#008F72]'
            : 'border-slate-200 dark:border-slate-700/80 hover:border-[#008F72]'
        }`}
      >
        {/* Top Metadata Row */}
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold border shrink-0 ${getCategoryBadgeClasses(match.gender)}`}>
              {categoryLabel}
            </span>
            <span className="text-xs font-bold text-slate-700 dark:text-slate-200 truncate">
              {match.competitionName}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {isLive ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-[#EF4444] font-mono font-bold text-[11px]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#EF4444] animate-live" />
                {statusLabel}
              </span>
            ) : isFinished ? (
              <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold text-[10px] uppercase">
                FT
              </span>
            ) : isPostponed || isCancelled ? (
              <span className="px-2 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-bold text-[10px] uppercase">
                {statusLabel}
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 font-mono font-bold text-[11px]">
                {localKickoff}
              </span>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleFollowMatch(match.id);
              }}
              aria-label={isFollowed ? 'Remove match from favourites' : 'Save match to favourites'}
              className={`p-1.5 rounded-lg border transition-all cursor-pointer active:scale-95 ${
                isFollowed
                  ? 'bg-[#008F72]/10 text-[#008F72] border-[#008F72]/40'
                  : 'bg-slate-50 dark:bg-slate-800/80 text-slate-400 hover:text-slate-600 border-slate-200 dark:border-slate-700'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${isFollowed ? 'fill-current' : ''}`} />
            </button>

            {isScheduled && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleMatchReminder(match.id);
                }}
                aria-label={isReminded ? 'Remove kickoff reminder' : 'Set kickoff reminder'}
                className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                  isReminded
                    ? 'bg-amber-50 text-amber-700 border-amber-300'
                    : 'bg-slate-50 dark:bg-slate-800/80 text-slate-400 hover:text-slate-600 border-slate-200 dark:border-slate-700'
                }`}
              >
                <Bell className={`w-3.5 h-3.5 ${isReminded ? 'fill-current text-[#FFB800]' : ''}`} />
              </button>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShareModalOpen(true);
              }}
              aria-label="Share match"
              className="p-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/80 text-slate-400 hover:text-slate-600 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Teams & Scoreline */}
        <div className="space-y-2">
          <div>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <ClubCrest name={match.homeTeam.name} code={match.homeTeam.code} country={match.homeTeam.country} crestUrl={match.homeTeam.crestUrl} size="sm" />
                <span className="font-bold text-sm text-slate-900 dark:text-white group-hover:text-[#008F72] transition-colors truncate">
                  {match.homeTeam.name}
                </span>
              </div>
              <span className={`font-mono text-lg font-black tabular-nums ${isLive ? 'text-[#EF4444]' : 'text-slate-900 dark:text-white'}`}>
                {isLive || isFinished ? (homeScore ?? 0) : '—'}
              </span>
            </div>
            {(isLive || isFinished) && homeGoals.length > 0 && (
              <div className="pl-9 text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                ⚽ {homeGoals.map((g) => `${g.playerName} ${g.minute}'`).join(', ')}
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <ClubCrest name={match.awayTeam.name} code={match.awayTeam.code} country={match.awayTeam.country} crestUrl={match.awayTeam.crestUrl} size="sm" />
                <span className="font-bold text-sm text-slate-900 dark:text-white group-hover:text-[#008F72] transition-colors truncate">
                  {match.awayTeam.name}
                </span>
              </div>
              <span className={`font-mono text-lg font-black tabular-nums ${isLive ? 'text-[#EF4444]' : 'text-slate-900 dark:text-white'}`}>
                {isLive || isFinished ? (awayScore ?? 0) : '—'}
              </span>
            </div>
            {(isLive || isFinished) && awayGoals.length > 0 && (
              <div className="pl-9 text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                ⚽ {awayGoals.map((g) => `${g.playerName} ${g.minute}'`).join(', ')}
              </div>
            )}
          </div>
        </div>

        {/* Bottom Footer Row */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
          <span className="font-medium text-slate-500 dark:text-slate-400 truncate">{headline}</span>
          <div className="flex items-center gap-2 shrink-0">
            {isScheduled && match.ticketInfo?.available && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setTicketModalOpen(true);
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-[#006B57] dark:text-emerald-300 text-[11px] font-bold border border-emerald-200 dark:border-emerald-800 cursor-pointer"
              >
                <Ticket className="w-3 h-3" />
                <span>Tickets</span>
              </button>
            )}
            <span className="text-[#008F72] font-bold text-[11px] group-hover:translate-x-0.5 transition-transform">
              Match Centre →
            </span>
          </div>
        </div>
      </article>

      <TicketModal match={match} isOpen={ticketModalOpen} onClose={() => setTicketModalOpen(false)} />
      <MatchShareModal match={match} isOpen={shareModalOpen} onClose={() => setShareModalOpen(false)} />
    </>
  );
};
