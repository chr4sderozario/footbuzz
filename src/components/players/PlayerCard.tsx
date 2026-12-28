/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz Compact Player Card Component
 * Clean sports card layout with verified data only (photo/silhouette, jersey #, position,
 * captain badge, real match contributions, rating when provided, Compare & Follow actions).
 */

import React from 'react';
import { ArrowRightLeft, Heart, ArrowRight } from 'lucide-react';
import type { LineupPlayer, Player } from '../../types/football';
import { useApp } from '../../context/AppContext';
import { PlayerAvatar } from '../common/PlayerAvatar';

interface PlayerCardProps {
  player: LineupPlayer | Player;
  teamName?: string;
  teamColor?: string;
  isStartingXI?: boolean;
  onCompare?: (playerId: string) => void;
  onViewProfile?: (playerId: string) => void;
  className?: string;
  variant?: 'grid' | 'compact' | 'lineup';
}

function getPositionBadgeClass(pos: string): string {
  const p = (pos || '').toUpperCase();
  if (p === 'G' || p === 'GK') return 'bg-amber-50 text-amber-800 border-amber-200';
  if (p.includes('D') || p === 'CB' || p === 'LB' || p === 'RB' || p.includes('CD')) {
    return 'bg-sky-50 text-sky-800 border-sky-200';
  }
  if (p.includes('M') || p === 'DM' || p === 'CM' || p === 'AM') {
    return 'bg-emerald-50 text-[#006B56] border-emerald-200';
  }
  if (p.includes('F') || p === 'ST' || p === 'LW' || p === 'RW' || p === 'CF') {
    return 'bg-rose-50 text-rose-800 border-rose-200';
  }
  return 'bg-slate-100 text-slate-700 border-slate-200';
}

export const PlayerCard: React.FC<PlayerCardProps> = ({
  player,
  teamName,
  isStartingXI = true,
  onCompare,
  onViewProfile,
  className = '',
}) => {
  const { isPlayerFollowed, toggleFollowPlayer, navigateTo } = useApp();

  const playerId = 'playerId' in player ? player.playerId : player.id;
  const isFollowed = isPlayerFollowed(playerId);

  const numberLabel =
    ('shirtNumber' in player && player.shirtNumber) || player.number || 0;
  const positionLabel = player.position || '';
  const playerName = player.name;
  const captain = 'isCaptain' in player && Boolean(player.isCaptain);
  const rating = 'rating' in player && typeof player.rating === 'number' ? player.rating : undefined;
  const goals =
    'goals' in player
      ? player.goals
      : 'seasonStats' in player
      ? player.seasonStats?.goals
      : undefined;
  const assists =
    'assists' in player
      ? player.assists
      : 'seasonStats' in player
      ? player.seasonStats?.assists
      : undefined;
  const yellowCards = 'yellowCards' in player ? player.yellowCards : undefined;
  const redCards = 'redCards' in player ? player.redCards : undefined;
  const subbedOut = 'subbedOut' in player && Boolean(player.subbedOut);
  const subbedIn = 'subbedIn' in player && Boolean(player.subbedIn);
  const photoUrl = 'photoUrl' in player ? player.photoUrl : undefined;
  const nationality = 'nationality' in player ? player.nationality : undefined;

  const handleProfileClick = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (onViewProfile) {
      onViewProfile(playerId);
    } else {
      navigateTo('player-detail', { playerId });
    }
  };

  const handleCompareClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onCompare) {
      onCompare(playerId);
    } else {
      navigateTo('player-comparison', { comparePlayerIds: [playerId, ''] });
    }
  };

  const handleFollowClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleFollowPlayer(playerId);
  };

  const hasContributions =
    Boolean(goals && goals > 0) ||
    Boolean(assists && assists > 0) ||
    Boolean(yellowCards && yellowCards > 0) ||
    Boolean(redCards && redCards > 0) ||
    subbedIn ||
    subbedOut;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => handleProfileClick()}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleProfileClick();
        }
      }}
      className={`group rounded-2xl border p-3 transition-all duration-200 cursor-pointer flex flex-col gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#008F72] ${
        isStartingXI
          ? 'bg-white border-slate-200 hover:border-[#008F72] hover:shadow-sm'
          : 'bg-slate-50/80 border-slate-200/80 hover:border-slate-300'
      } ${className}`}
    >
      {/* Main identity row */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="relative shrink-0">
          <PlayerAvatar
            id={playerId}
            name={playerName}
            photoUrl={photoUrl}
            number={numberLabel || undefined}
            size="sm"
            rounded="full"
          />
          {captain && (
            <span
              className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-amber-400 text-[#0B172A] border border-white flex items-center justify-center text-[9px] font-black"
              title="Captain"
            >
              C
            </span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-[13px] font-bold text-[#111827] truncate group-hover:text-[#008F72] transition-colors">
              {playerName}
            </span>
          </div>
          <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-[#64748B] truncate">
            {positionLabel && (
              <span
                className={`px-1.5 py-px rounded border text-[10px] font-semibold leading-tight shrink-0 ${getPositionBadgeClass(
                  positionLabel
                )}`}
              >
                {positionLabel}
              </span>
            )}
            {numberLabel > 0 && (
              <span className="tabular-nums font-medium text-slate-500">#{numberLabel}</span>
            )}
            {teamName && <span className="truncate">{teamName}</span>}
            {!teamName && nationality && <span className="truncate">{nationality}</span>}
          </div>
        </div>

        {rating !== undefined && (
          <span
            className="px-2 py-0.5 rounded-lg bg-[#008F72]/10 text-[#006B56] text-xs font-bold tabular-nums shrink-0"
            title="Match rating"
          >
            {rating.toFixed(1)}
          </span>
        )}
      </div>

      {/* Contributions & compact action row */}
      <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          {Boolean(goals && goals > 0) && (
            <span className="inline-flex items-center gap-1 font-semibold text-[#006B56] tabular-nums">
              {goals} {goals === 1 ? 'Goal' : 'Goals'}
            </span>
          )}
          {Boolean(assists && assists > 0) && (
            <span className="inline-flex items-center gap-1 font-semibold text-sky-700 tabular-nums">
              {assists} {assists === 1 ? 'Assist' : 'Assists'}
            </span>
          )}
          {Boolean(yellowCards && yellowCards > 0) && (
            <span className="inline-flex items-center gap-1 font-semibold text-amber-700 tabular-nums">
              <span className="w-2 h-2.5 rounded-[1px] bg-amber-400 border border-amber-600/40 inline-block" />
              {yellowCards}
            </span>
          )}
          {Boolean(redCards && redCards > 0) && (
            <span className="inline-flex items-center gap-1 font-semibold text-rose-700 tabular-nums">
              <span className="w-2 h-2.5 rounded-[1px] bg-rose-500 inline-block" />
              {redCards}
            </span>
          )}
          {subbedIn && (
            <span className="font-medium text-emerald-700">Sub on</span>
          )}
          {subbedOut && (
            <span className="font-medium text-rose-600">Sub off</span>
          )}
          {!hasContributions && (
            <span className="text-slate-400 font-medium">
              {isStartingXI ? 'Starter' : 'Substitute'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleFollowClick}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              isFollowed
                ? 'text-rose-600 bg-rose-50'
                : 'text-slate-400 hover:text-rose-500 hover:bg-slate-100'
            }`}
            aria-label={isFollowed ? `Unfollow ${playerName}` : `Follow ${playerName}`}
            title={isFollowed ? 'Following' : 'Follow player'}
          >
            <Heart className={`w-3.5 h-3.5 ${isFollowed ? 'fill-current' : ''}`} />
          </button>

          <button
            type="button"
            onClick={handleCompareClick}
            className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
            title="Compare player"
          >
            <ArrowRightLeft className="w-3 h-3 text-[#008F72]" />
            <span className="hidden sm:inline">Compare</span>
          </button>

          <button
            type="button"
            onClick={handleProfileClick}
            className="p-1.5 rounded-lg text-slate-400 hover:text-[#008F72] hover:bg-emerald-50 transition-colors cursor-pointer"
            aria-label={`View ${playerName} details`}
            title="View details"
          >
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
