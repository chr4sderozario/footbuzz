/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz Interactive Player Detail Sheet / Modal
 * Surfaces strictly verified match or season stats — never fabricates missing attributes.
 */

import React from 'react';
import {
  X,
  Heart,
  ArrowRightLeft,
  ExternalLink,
  Activity,
} from 'lucide-react';
import type { Player, LineupPlayer } from '../../types/football';
import { useApp } from '../../context/AppContext';
import { footballApi } from '../../services/footballApi';
import { PlayerAvatar } from '../common/PlayerAvatar';

interface PlayerModalProps {
  player: Player | LineupPlayer | null;
  isOpen: boolean;
  onClose: () => void;
  onCompare?: (playerId: string) => void;
  teamName?: string;
}

export const PlayerModal: React.FC<PlayerModalProps> = ({
  player,
  isOpen,
  onClose,
  onCompare,
  teamName: teamNameProp,
}) => {
  const { isPlayerFollowed, toggleFollowPlayer, navigateTo } = useApp();

  if (!isOpen || !player) return null;

  const rawPlayerId = 'playerId' in player ? player.playerId : player.id;
  const fullPlayer = footballApi.getPlayerById(rawPlayerId);

  const name = fullPlayer?.name || player.name;
  const number =
    fullPlayer?.shirtNumber ||
    fullPlayer?.number ||
    ('shirtNumber' in player ? player.shirtNumber : undefined) ||
    player.number ||
    0;
  const position = fullPlayer?.detailedPosition || fullPlayer?.position || ('role' in player && player.role) || player.position || '';
  const teamName = teamNameProp || fullPlayer?.currentTeamName || '';
  const nationality = fullPlayer?.nationality || '';
  const age = fullPlayer?.age;
  const preferredFoot = fullPlayer?.preferredFoot;
  const height = fullPlayer?.height;
  const photoUrl = ('photoUrl' in player ? player.photoUrl : undefined) || fullPlayer?.photoUrl;
  const matchStats = 'matchStats' in player ? player.matchStats : undefined;
  const seasonStats = fullPlayer?.seasonStats;
  const isFollowed = isPlayerFollowed(rawPlayerId);

  const hasBio = Boolean(age || preferredFoot || height);

  const handleCompare = () => {
    onClose();
    if (onCompare) {
      onCompare(rawPlayerId);
    } else {
      navigateTo('player-comparison', { comparePlayerIds: [rawPlayerId, ''] });
    }
  };

  const handleViewFullPage = () => {
    onClose();
    navigateTo('player-detail', { playerId: rawPlayerId });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-[#0B172A]/75 backdrop-blur-xs transition-opacity duration-200"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${name} player details`}
    >
      <div
        className="relative w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden text-[#111827] flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="relative bg-[#0B172A] text-white p-5 sm:p-6">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            aria-label="Close player details"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-4 pr-10">
            <PlayerAvatar
              id={rawPlayerId}
              name={name}
              photoUrl={photoUrl}
              number={number || undefined}
              size="lg"
              rounded="full"
              className="border-2 border-[#008F72]"
            />

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                {position && (
                  <span className="px-2 py-0.5 rounded-md bg-[#008F72]/30 text-emerald-200 text-[11px] font-semibold">
                    {position}
                  </span>
                )}
                {nationality && (
                  <span className="text-xs text-slate-300">{nationality}</span>
                )}
              </div>

              <h2 className="text-lg sm:text-xl font-bold text-white truncate mt-1">
                {name}
              </h2>

              {teamName && (
                <p className="text-xs text-slate-300 truncate mt-0.5">{teamName}</p>
              )}
            </div>
          </div>

          {hasBio && (
            <div className="grid grid-cols-3 gap-2 pt-4 mt-4 border-t border-white/10 text-center text-xs">
              {age ? (
                <div className="p-2 rounded-xl bg-white/5">
                  <div className="text-[10px] text-slate-400">Age</div>
                  <div className="font-bold tabular-nums text-white">{age} yrs</div>
                </div>
              ) : null}
              {preferredFoot ? (
                <div className="p-2 rounded-xl bg-white/5">
                  <div className="text-[10px] text-slate-400">Foot</div>
                  <div className="font-bold text-white">{preferredFoot}</div>
                </div>
              ) : null}
              {height ? (
                <div className="p-2 rounded-xl bg-white/5">
                  <div className="text-[10px] text-slate-400">Height</div>
                  <div className="font-bold tabular-nums text-white">{height} cm</div>
                </div>
              ) : null}
            </div>
          )}
        </div>

        {/* Verified Stats Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {matchStats ? (
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-[#008F72]" /> Match Statistics
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200/80">
                  <div className="text-[10px] text-[#006B56] font-semibold uppercase">Goals</div>
                  <div className="text-lg font-bold tabular-nums text-[#006B56] mt-0.5">{matchStats.goals}</div>
                </div>
                <div className="p-3 rounded-xl bg-sky-50 border border-sky-200/80">
                  <div className="text-[10px] text-sky-700 font-semibold uppercase">Assists</div>
                  <div className="text-lg font-bold tabular-nums text-sky-700 mt-0.5">{matchStats.assists}</div>
                </div>
                {typeof matchStats.saves === 'number' ? (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-[10px] text-slate-500 font-semibold uppercase">Saves</div>
                    <div className="text-lg font-bold tabular-nums text-[#111827] mt-0.5">{matchStats.saves}</div>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-[10px] text-slate-500 font-semibold uppercase">Shots</div>
                    <div className="text-lg font-bold tabular-nums text-[#111827] mt-0.5">{matchStats.shots}</div>
                  </div>
                )}
                {typeof matchStats.goalsConceded === 'number' && typeof matchStats.saves === 'number' ? (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-[10px] text-slate-500 font-semibold uppercase">Conceded</div>
                    <div className="text-lg font-bold tabular-nums text-[#111827] mt-0.5">{matchStats.goalsConceded}</div>
                  </div>
                ) : (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-[10px] text-slate-500 font-semibold uppercase">On Target</div>
                    <div className="text-lg font-bold tabular-nums text-[#111827] mt-0.5">{matchStats.shotsOnTarget}</div>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-slate-600">
                <div className="flex justify-between p-2 rounded-lg bg-slate-50 border border-slate-200/80">
                  <span>Fouls</span>
                  <span className="font-bold tabular-nums text-[#111827]">{matchStats.foulsCommitted}</span>
                </div>
                <div className="flex justify-between p-2 rounded-lg bg-slate-50 border border-slate-200/80">
                  <span>Fouled</span>
                  <span className="font-bold tabular-nums text-[#111827]">{matchStats.foulsSuffered}</span>
                </div>
                <div className="flex justify-between p-2 rounded-lg bg-slate-50 border border-slate-200/80">
                  <span>Yellow</span>
                  <span className="font-bold tabular-nums text-amber-700">{matchStats.yellowCards}</span>
                </div>
                <div className="flex justify-between p-2 rounded-lg bg-slate-50 border border-slate-200/80">
                  <span>Red</span>
                  <span className="font-bold tabular-nums text-rose-700">{matchStats.redCards}</span>
                </div>
              </div>
            </div>
          ) : null}

          {seasonStats ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                  <Activity className="w-4 h-4 text-[#008F72]" /> Season Statistics
                </h3>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[10px] text-slate-500 uppercase font-semibold">Apps</div>
                  <div className="text-lg font-bold tabular-nums text-[#111827] mt-0.5">{seasonStats.appearances}</div>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200/80">
                  <div className="text-[10px] text-[#006B56] uppercase font-semibold">Goals</div>
                  <div className="text-lg font-bold tabular-nums text-[#006B56] mt-0.5">{seasonStats.goals}</div>
                </div>
                <div className="p-3 rounded-xl bg-sky-50 border border-sky-200/80">
                  <div className="text-[10px] text-sky-700 uppercase font-semibold">Assists</div>
                  <div className="text-lg font-bold tabular-nums text-sky-700 mt-0.5">{seasonStats.assists}</div>
                </div>
                {seasonStats.passAccuracy !== undefined && (
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-[10px] text-slate-500 uppercase font-semibold">Pass %</div>
                    <div className="text-lg font-bold tabular-nums text-[#111827] mt-0.5">{seasonStats.passAccuracy}%</div>
                  </div>
                )}
              </div>
            </div>
          ) : !matchStats ? (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
              Data unavailable for this player in the current feed.
            </div>
          ) : null}

          {/* Actions */}
          <div className="pt-2 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => toggleFollowPlayer(rawPlayerId)}
              className={`flex-1 min-w-[110px] py-2.5 px-3 rounded-xl font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                isFollowed
                  ? 'bg-rose-50 border border-rose-200 text-rose-600 hover:bg-rose-100'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${isFollowed ? 'fill-current' : ''}`} />
              <span>{isFollowed ? 'Following' : 'Follow'}</span>
            </button>

            <button
              type="button"
              onClick={handleCompare}
              className="flex-1 min-w-[110px] py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <ArrowRightLeft className="w-3.5 h-3.5 text-[#008F72]" />
              <span>Compare</span>
            </button>

            <button
              type="button"
              onClick={handleViewFullPage}
              className="flex-1 min-w-[110px] py-2.5 px-3 rounded-xl bg-[#008F72] hover:bg-[#006B56] text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>Full Profile</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
