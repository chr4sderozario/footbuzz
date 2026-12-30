/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Search, Heart, ArrowRight } from 'lucide-react';
import { footballApi } from '../../services/footballApi';
import { useApp } from '../../context/AppContext';
import { PlayerAvatar } from '../common/PlayerAvatar';

export const PlayersPage: React.FC = () => {
  const allPlayers = footballApi.getPlayers();
  const { navigateTo, isPlayerFollowed, toggleFollowPlayer } = useApp();

  const [positionFilter, setPositionFilter] = useState<'ALL' | 'FW' | 'MF' | 'DF' | 'LEGENDS'>('ALL');
  const [search, setSearch] = useState('');

  const filtered = allPlayers.filter((p) => {
    if (positionFilter === 'LEGENDS' && !p.isLegend) return false;
    if (positionFilter === 'FW' && p.position !== 'FW') return false;
    if (positionFilter === 'MF' && p.position !== 'MF') return false;
    if (positionFilter === 'DF' && p.position !== 'DF' && p.position !== 'GK') return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const text = `${p.name} ${p.nationality} ${p.currentTeamName} ${p.detailedPosition}`.toLowerCase();
      if (!text.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="space-y-6 pb-16 animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-[#0B172A] rounded-2xl border border-slate-200 dark:border-slate-700/80 p-5 shadow-xs">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#111827] dark:text-white">
            Players & Icons
          </h1>
          <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
            Goal records, season statistics, Indian football heroes, and legends.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search player, nation, club..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:border-[#009270]"
          />
        </div>
      </div>

      {/* Position Filter Pills */}
      <div className="flex items-center gap-1 p-1 bg-white dark:bg-[#0B172A] border border-slate-200 dark:border-slate-700/80 rounded-xl overflow-x-auto shadow-2xs">
        {(
          [
            { id: 'ALL', label: 'All Players' },
            { id: 'FW', label: 'Forwards' },
            { id: 'MF', label: 'Midfielders' },
            { id: 'DF', label: 'Defenders & GK' },
            { id: 'LEGENDS', label: '★ Historic Legends' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setPositionFilter(tab.id)}
            className={`px-4 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
              positionFilter === tab.id
                ? 'bg-[#009270] text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Players Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((player) => {
          const isFollowed = isPlayerFollowed(player.id);

          return (
            <div
              key={player.id}
              onClick={() => navigateTo('player-detail', { playerId: player.id })}
              className="group p-4 rounded-2xl bg-white dark:bg-[#0B172A] border border-slate-200 dark:border-slate-700/80 hover:border-[#008F72] dark:hover:border-emerald-500 hover:shadow-sm transition-all duration-200 cursor-pointer space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <PlayerAvatar
                    id={player.id}
                    name={player.name}
                    photoUrl={player.photoUrl}
                    number={player.number}
                    size="md"
                    rounded="full"
                  />
                  <div>
                    <h2 className="text-sm font-black text-slate-900 dark:text-white group-hover:text-[#009270] dark:group-hover:text-emerald-400 transition-colors flex items-center gap-1.5">
                      <span>{player.name}</span>
                      {player.isLegend && (
                        <span className="px-1.5 py-0.2 bg-amber-400 text-slate-950 rounded text-[9px] font-black">
                          LEGEND
                        </span>
                      )}
                    </h2>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {player.currentTeamName} · {player.nationality}
                    </div>
                  </div>
                </div>

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFollowPlayer(player.id);
                  }}
                  className={`p-2 rounded-xl border transition-colors ${
                    isFollowed
                      ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800/70 text-rose-500'
                      : 'bg-slate-50 dark:bg-slate-900/60 border-slate-200 dark:border-slate-700 text-slate-400 hover:text-slate-700 dark:hover:text-white'
                  }`}
                  title={isFollowed ? 'Untrack' : 'Track Player'}
                >
                  <Heart className={`w-3.5 h-3.5 ${isFollowed ? 'fill-current' : ''}`} />
                </button>
              </div>

              {/* Stats Summary Row */}
              <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-[#F5F7FA] dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/70 text-center text-xs">
                <div>
                  <div className="text-[10px] text-[#64748B] dark:text-slate-400">Rating</div>
                  <div className="tabular-nums font-bold text-[#006B56] dark:text-emerald-400">
                    {typeof player.seasonStats?.rating === 'number'
                      ? player.seasonStats.rating.toFixed(1)
                      : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-[#64748B] dark:text-slate-400">Goals</div>
                  <div className="tabular-nums font-bold text-[#111827] dark:text-white">{player.seasonStats?.goals ?? '—'}</div>
                </div>
                <div>
                  <div className="text-[10px] text-[#64748B] dark:text-slate-400">Assists</div>
                  <div className="tabular-nums font-bold text-[#111827] dark:text-white">{player.seasonStats?.assists ?? '—'}</div>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-1">
                <span>{player.detailedPosition}</span>
                <span className="text-[#009270] dark:text-emerald-400 font-bold group-hover:translate-x-1 transition-transform flex items-center gap-1">
                  View Profile <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
