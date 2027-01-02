/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz Unified Compact Match Card
 * - High-contrast dark card surface (#0B1210) with emerald (#009270) identity
 * - Amber (#F5A524) LIVE badge with dark text (>=4.5:1 contrast)
 * - Hides category badge for unknown competitions (never shows "Unclassified")
 * - Supports spoiler-free mode, real broadcast "Where to watch", and null-safe scores
 */

import React, { useEffect, useRef, useState, Suspense, lazy } from 'react';
import { Heart, Bell, Share2, Tv } from 'lucide-react';
import { Match } from '../../types/football';
import { ClubCrest } from '../common/ClubCrest';
import { useApp } from '../../context/AppContext';

const MatchShareModal = lazy(() =>
  import('./MatchShareModal').then((m) => ({ default: m.MatchShareModal }))
);
import {
  formatKickoffTime,
  isYouthAgeGroup,
  normalizeMatchStatus,
} from '../../utils/footballClassification';
import { footballApi } from '../../services/footballApi';

function getVisibleCategoryLabel(match: Match): string | null {
  if (isYouthAgeGroup(match.ageGroup)) return 'Youth';
  const g = (match.gender || 'UNKNOWN').toUpperCase();
  if (g === 'WOMEN') return "Women's";
  if (g === 'MIXED') return 'Mixed';
  // Never display "Unclassified" or crowd every Men's card unnecessarily
  return null;
}

export const MatchCard: React.FC<{
  match: Match;
  variant?: 'default' | 'strip' | 'featured';
}> = ({ match }) => {
  const {
    navigateTo,
    isMatchFollowed,
    toggleFollowMatch,
    remindedMatchIds,
    toggleMatchReminder,
    preferredTimezone,
    spoilerFree,
  } = useApp();

  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [scoreFlash, setScoreFlash] = useState(false);
  const prevScoreRef = useRef<string>(`${match.score.home ?? ''}-${match.score.away ?? ''}`);

  useEffect(() => {
    const nextKey = `${match.score.home ?? ''}-${match.score.away ?? ''}`;
    if (prevScoreRef.current !== nextKey) {
      prevScoreRef.current = nextKey;
      setScoreFlash(true);
      const t = window.setTimeout(() => setScoreFlash(false), 850);
      return () => window.clearTimeout(t);
    }
  }, [match.score.home, match.score.away]);

  const isFollowed = isMatchFollowed(match.id);
  const isReminded = remindedMatchIds.includes(match.id);

  const normStatus = match.statusNormalized || normalizeMatchStatus(match.status);
  const isLive = normStatus === 'LIVE' || normStatus === 'HALF_TIME' || normStatus === 'EXTRA_TIME';
  const isScheduled = normStatus === 'SCHEDULED';
  const isFinished = normStatus === 'FINISHED';
  const isPostponed = normStatus === 'POSTPONED';
  const isCancelled = normStatus === 'CANCELLED';

  const localKickoff = formatKickoffTime(match, preferredTimezone);
  const categoryBadge = getVisibleCategoryLabel(match);

  const homeScore = match.score.home;
  const awayScore = match.score.away;
  const hasRealScores = homeScore !== null && homeScore !== undefined && awayScore !== null && awayScore !== undefined;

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

  const displayCompetition =
    match.competitionName && match.competitionName !== 'Unclassified Competition'
      ? match.competitionName
      : 'Other';

  const whereToWatchText =
    Array.isArray(match.whereToWatch) && match.whereToWatch.length > 0
      ? match.whereToWatch.join(', ')
      : null;

  const showScoreValue = (val: number | null | undefined) => {
    if (spoilerFree && (isLive || isFinished)) return '•';
    if (isLive || isFinished) return val !== null && val !== undefined ? String(val) : '—';
    return '—';
  };

  return (
    <>
      <article
        onClick={openMatch}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openMatch();
          }
        }}
        className={`group bg-[#0B1210] text-white rounded-xl border border-[#1E2E28] hover:border-[#009270] transition-colors cursor-pointer p-3.5 sm:p-4 space-y-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009270] ${
          scoreFlash ? 'animate-score-flash' : ''
        }`}
      >
        {/* Top Row: Time/Status + Competition + Actions */}
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#1E2E28]">
          <div className="flex items-center gap-2 min-w-0">
            {isLive ? (
              <span className="shrink-0 inline-flex items-center px-2 py-0.5 rounded bg-[#F5A524] text-[#0B1210] font-bold text-xs tabular-nums">
                {statusLabel}
              </span>
            ) : isFinished ? (
              <span className="shrink-0 px-2 py-0.5 rounded bg-[#182621] text-slate-200 font-semibold text-xs tabular-nums">
                FT
              </span>
            ) : isPostponed || isCancelled ? (
              <span className="shrink-0 px-2 py-0.5 rounded bg-[#3A280A] text-[#F5A524] font-semibold text-xs">
                {statusLabel}
              </span>
            ) : (
              <span className="shrink-0 text-xs font-semibold text-emerald-300 tabular-nums">
                {localKickoff}
              </span>
            )}

            <span className="text-xs font-medium text-slate-300 truncate" title={displayCompetition}>
              {displayCompetition}
            </span>

            {categoryBadge && (
              <span className="shrink-0 px-1.5 py-0.5 rounded bg-[#162721] text-emerald-300 border border-[#009270]/40 text-[11px] font-semibold">
                {categoryBadge}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleFollowMatch(match.id);
              }}
              aria-label={isFollowed ? 'Remove match from favourites' : 'Save match to favourites'}
              className={`min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg border transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009270] ${
                isFollowed
                  ? 'bg-[#009270]/25 text-emerald-300 border-[#009270]'
                  : 'bg-[#131F1B] text-slate-300 hover:text-white border-[#1E2E28]'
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
                className={`min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg border transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009270] ${
                  isReminded
                    ? 'bg-[#F5A524]/20 text-[#F5A524] border-[#F5A524]/50'
                    : 'bg-[#131F1B] text-slate-300 hover:text-white border-[#1E2E28]'
                }`}
              >
                <Bell className={`w-3.5 h-3.5 ${isReminded ? 'fill-current' : ''}`} />
              </button>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShareModalOpen(true);
              }}
              aria-label="Share match"
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg bg-[#131F1B] text-slate-300 hover:text-white border border-[#1E2E28] transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009270]"
            >
              <Share2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Teams & Scores Row */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <ClubCrest
                name={match.homeTeam.name}
                teamId={match.homeTeam.id}
                code={match.homeTeam.code}
                country={match.homeTeam.country}
                crestUrl={match.homeTeam.crestUrl}
                size="sm"
                className="w-8 h-8 md:w-10 md:h-10"
              />
              <span
                className="font-semibold text-sm sm:text-base text-white group-hover:text-emerald-300 transition-colors truncate"
                title={match.homeTeam.name}
              >
                {match.homeTeam.name}
              </span>
            </div>
            <span
              className={`text-lg sm:text-xl font-extrabold tabular-nums shrink-0 ${
                isLive && !spoilerFree ? 'text-[#F5A524]' : 'text-white'
              }`}
            >
              {showScoreValue(homeScore)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <ClubCrest
                name={match.awayTeam.name}
                teamId={match.awayTeam.id}
                code={match.awayTeam.code}
                country={match.awayTeam.country}
                crestUrl={match.awayTeam.crestUrl}
                size="sm"
                className="w-8 h-8 md:w-10 md:h-10"
              />
              <span
                className="font-semibold text-sm sm:text-base text-white group-hover:text-emerald-300 transition-colors truncate"
                title={match.awayTeam.name}
              >
                {match.awayTeam.name}
              </span>
            </div>
            <span
              className={`text-lg sm:text-xl font-extrabold tabular-nums shrink-0 ${
                isLive && !spoilerFree ? 'text-[#F5A524]' : 'text-white'
              }`}
            >
              {showScoreValue(awayScore)}
            </span>
          </div>
        </div>

        {/* Footer: Broadcast (when ESPN provides it) & Match Centre hint */}
        <div className="pt-2 border-t border-[#1E2E28] flex items-center justify-between gap-2 text-xs">
          <div className="min-w-0 flex items-center gap-1.5 text-slate-300">
            {whereToWatchText ? (
              <>
                <Tv className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="truncate" title={`Where to watch: ${whereToWatchText}`}>
                  Where to watch: {whereToWatchText}
                </span>
              </>
            ) : spoilerFree && (isLive || isFinished) ? (
              <span>Scores hidden (spoiler-free)</span>
            ) : (isLive || isFinished) && !hasRealScores ? (
              <span>Data unavailable</span>
            ) : (
              <span className="truncate">{match.venue || match.city || (isScheduled ? 'Scheduled' : 'Final')}</span>
            )}
          </div>
          <span className="text-emerald-300 font-semibold shrink-0">
            Details
          </span>
        </div>
      </article>

      {shareModalOpen && (
        <Suspense fallback={null}>
          <MatchShareModal match={match} isOpen={shareModalOpen} onClose={() => setShareModalOpen(false)} />
        </Suspense>
      )}
    </>
  );
};
