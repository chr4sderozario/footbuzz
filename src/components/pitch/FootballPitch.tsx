/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Interactive Football Formation Pitch Visualization
 *
 * Features:
 * - Natural dark emerald grass texture with subtle mowing stripes and crisp markings
 * - Accurate formation layout via `formationLayout.ts` (4-3-3, 4-4-2, 4-2-3-1, 4-1-4-1, 3-5-2, 3-4-3, 5-3-2, etc.)
 * - Team switcher (Home / Away / Both) with smooth 200ms transform/opacity transitions
 * - Clean circular headshot/silhouette nodes with team-colored ring, jersey #, captain, goal/card/sub badges
 * - Rating badge shown ONLY when provided by the data source
 * - Coach name displayed ONLY when verified (never "Manager" / "Head Coach")
 */

import React, { useMemo, useState } from 'react';
import { User, ArrowRightLeft } from 'lucide-react';
import type { LineupPlayer, TacticalPhase } from '../../types/football';
import {
  computeFormationLayout,
  formatPitchPlayerName,
  type PositionedPlayer,
} from '../../utils/formationLayout';
import { resolveVerifiedPlayerPhoto } from '../common/PlayerAvatar';

interface FootballPitchProps {
  homePlayers?: LineupPlayer[];
  awayPlayers?: LineupPlayer[];
  homeFormation?: string;
  awayFormation?: string;
  homeCoach?: string;
  awayCoach?: string;
  homeColor?: string;
  awayColor?: string;
  homeTeamName?: string;
  awayTeamName?: string;
  tacticalPhase?: TacticalPhase;
  showPassingLines?: boolean;
  showPossessionZones?: boolean;
  onPlayerClick?: (player: LineupPlayer) => void;
  selectedPlayerId?: string | null;
  interactive?: boolean;
  viewMode?: 'both' | 'home' | 'away';
}

const PitchPlayerNode: React.FC<{
  item: PositionedPlayer;
  teamColor: string;
  isSelected: boolean;
  onClick?: (p: LineupPlayer) => void;
}> = ({ item, teamColor, isSelected, onClick }) => {
  const { player, x, y } = item;
  const [imgError, setImgError] = useState(false);
  const photo = resolveVerifiedPlayerPhoto(player.playerId, player.name, player.photoUrl);
  const shortLabel = formatPitchPlayerName(player);
  const jersey = player.number || player.shirtNumber || 0;
  const hasGoals = (player.goals ?? 0) > 0;
  const hasYellow = (player.yellowCards ?? 0) > 0;
  const hasRed = (player.redCards ?? 0) > 0;

  return (
    <button
      type="button"
      onClick={() => onClick?.(player)}
      style={{
        left: `${x}%`,
        top: `${y}%`,
      }}
      className="group absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer z-20 focus:outline-none focus-visible:ring-2 focus-visible:ring-white rounded-xl transition-transform duration-200 hover:scale-105"
      aria-label={`${player.name}${jersey ? `, number ${jersey}` : ''}, ${player.position}`}
    >
      {/* Circular avatar node */}
      <div
        className={`relative w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-slate-900/90 flex items-center justify-center overflow-hidden shadow-lg transition-transform duration-200 ${
          isSelected ? 'scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#0b3d2c]' : ''
        }`}
        style={{
          border: `2.5px solid ${teamColor}`,
        }}
      >
        {photo && !imgError ? (
          <img
            src={photo}
            alt={player.name}
            className="w-full h-full object-cover object-top"
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="w-full h-full bg-slate-800/95 flex items-center justify-center text-slate-300">
            <User className="w-4 h-4 sm:w-5 sm:h-5 stroke-[1.8]" />
          </div>
        )}

        {/* Jersey number overlay badge inside bottom edge when photo is shown, or prominent */}
        {jersey > 0 && (
          <span
            className="absolute bottom-0 inset-x-0 text-center bg-slate-950/85 text-white text-[9px] font-bold tabular-nums leading-[12px]"
            aria-hidden="true"
          >
            {jersey}
          </span>
        )}
      </div>

      {/* Captain badge */}
      {player.isCaptain && (
        <span
          className="absolute -top-1 right-0 w-4 h-4 rounded-full bg-amber-400 text-[#0B172A] border border-slate-900 flex items-center justify-center text-[9px] font-black shadow-sm"
          title="Captain"
        >
          C
        </span>
      )}

      {/* Goal indicator */}
      {hasGoals && (
        <span
          className="absolute -top-1 left-0 min-w-[16px] h-4 px-1 rounded-full bg-white text-[#0B172A] border border-slate-900 flex items-center justify-center text-[9px] font-black tabular-nums shadow-sm"
          title={`${player.goals} ${player.goals === 1 ? 'goal' : 'goals'}`}
        >
          {player.goals}G
        </span>
      )}

      {/* Card indicator */}
      {(hasRed || hasYellow) && (
        <span
          className={`absolute top-6 -right-1 w-2.5 h-3.5 rounded-[2px] border border-slate-950 shadow-sm ${
            hasRed ? 'bg-rose-500' : 'bg-amber-400'
          }`}
          title={hasRed ? 'Red card' : 'Yellow card'}
        />
      )}

      {/* Subbed out indicator */}
      {player.subbedOut && (
        <span
          className="absolute top-6 -left-1 w-3.5 h-3.5 rounded-full bg-slate-900 border border-white/60 text-rose-400 flex items-center justify-center shadow-sm"
          title="Substituted off"
        >
          <ArrowRightLeft className="w-2 h-2" />
        </span>
      )}

      {/* Name plate */}
      <div className="mt-1 px-1.5 py-0.5 rounded-md bg-[#0B172A]/88 border border-white/15 shadow-sm flex items-center gap-1 max-w-[82px] sm:max-w-[96px]">
        <span className="text-[10px] sm:text-[11px] font-semibold text-white truncate leading-tight">
          {shortLabel}
        </span>
        {typeof player.rating === 'number' && Number.isFinite(player.rating) && (
          <span className="text-[9px] font-bold text-emerald-300 tabular-nums shrink-0">
            {player.rating.toFixed(1)}
          </span>
        )}
      </div>
    </button>
  );
};

export const FootballPitch: React.FC<FootballPitchProps> = ({
  homePlayers = [],
  awayPlayers = [],
  homeFormation,
  awayFormation,
  homeCoach,
  awayCoach,
  homeColor = '#00A884',
  awayColor = '#E11D48',
  homeTeamName = 'Home',
  awayTeamName = 'Away',
  tacticalPhase,
  showPassingLines = false,
  showPossessionZones = false,
  onPlayerClick,
  selectedPlayerId,
  viewMode: controlledViewMode,
}) => {
  // Default to Home single-team pitch on interactive lineups so every node has generous breathing room
  const [internalSide, setInternalSide] = useState<'home' | 'away' | 'both'>(
    controlledViewMode || 'home'
  );
  const activeMode = controlledViewMode || internalSide;

  const homeLayout = useMemo(() => {
    if (tacticalPhase) {
      return {
        formationLabel: tacticalPhase.homeShape || homeFormation || '',
        isConfirmedFormation: Boolean(tacticalPhase.homeShape),
        players: tacticalPhase.homeNodes.map((n) => {
          const matchLineup = homePlayers.find((p) => p.playerId === n.playerId);
          return {
            player: matchLineup || {
              playerId: n.playerId,
              name: n.name || `#${n.number}`,
              number: n.number,
              position: 'MF',
            },
            x: n.x,
            y: n.y,
            lineIndex: 0,
          };
        }),
      };
    }
    return computeFormationLayout(
      homePlayers,
      homeFormation,
      activeMode === 'both' ? 'home-half' : 'single'
    );
  }, [homePlayers, homeFormation, activeMode, tacticalPhase]);

  const awayLayout = useMemo(() => {
    if (tacticalPhase) {
      return {
        formationLabel: tacticalPhase.awayShape || awayFormation || '',
        isConfirmedFormation: Boolean(tacticalPhase.awayShape),
        players: tacticalPhase.awayNodes.map((n) => {
          const matchLineup = awayPlayers.find((p) => p.playerId === n.playerId);
          return {
            player: matchLineup || {
              playerId: n.playerId,
              name: n.name || `#${n.number}`,
              number: n.number,
              position: 'MF',
            },
            x: n.x,
            y: n.y,
            lineIndex: 0,
          };
        }),
      };
    }
    return computeFormationLayout(
      awayPlayers,
      awayFormation,
      activeMode === 'both' ? 'away-half' : 'single'
    );
  }, [awayPlayers, awayFormation, activeMode, tacticalPhase]);

  const activeLayout = activeMode === 'away' ? awayLayout : homeLayout;
  const activeCoach =
    activeMode === 'away'
      ? awayCoach
      : activeMode === 'home'
      ? homeCoach
      : undefined;
  const activeTeamName = activeMode === 'away' ? awayTeamName : homeTeamName;

  const isValidCoach = (name?: string) =>
    Boolean(name && name.trim() && !/^(manager|head coach|coach|unknown|n\/a|tbd)$/i.test(name.trim()));

  return (
    <div className="w-full max-w-2xl mx-auto rounded-2xl overflow-hidden border border-slate-200 bg-[#07261C] shadow-sm select-none">
      {/* Pitch Header & Home / Away Switcher */}
      {!controlledViewMode && (
        <div className="px-3.5 py-3 bg-[#0B172A] border-b border-white/10 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-1 rounded-xl bg-white/10 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setInternalSide('home')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer whitespace-nowrap max-w-[140px] truncate ${
                activeMode === 'home'
                  ? 'bg-[#008F72] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {homeTeamName}
            </button>
            <button
              type="button"
              onClick={() => setInternalSide('away')}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer whitespace-nowrap max-w-[140px] truncate ${
                activeMode === 'away'
                  ? 'bg-[#E11D48] text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {awayTeamName}
            </button>
            <button
              type="button"
              onClick={() => setInternalSide('both')}
              className={`hidden sm:inline-flex px-3 py-1.5 rounded-lg font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeMode === 'both'
                  ? 'bg-white text-[#0B172A]'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Both
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-300">
            {activeMode !== 'both' && (
              <>
                {activeLayout.isConfirmedFormation && activeLayout.formationLabel ? (
                  <span className="px-2 py-0.5 rounded-md bg-white/10 text-white font-semibold tabular-nums">
                    {activeLayout.formationLabel}
                  </span>
                ) : (
                  <span className="text-[11px] text-slate-400">
                    Position view
                  </span>
                )}
              </>
            )}
            {activeMode === 'both' && (
              <span className="text-[11px] text-slate-300 tabular-nums">
                {homeLayout.formationLabel || 'XI'} vs {awayLayout.formationLabel || 'XI'}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Natural Dark Emerald Pitch Surface with Subtle Mowing Stripes */}
      <div
        className={`relative w-full transition-opacity duration-200 ${
          activeMode === 'both' ? 'aspect-[68/105] max-h-[680px]' : 'aspect-[4/5] sm:aspect-[5/5.6] max-h-[580px]'
        }`}
        style={{
          backgroundImage:
            'repeating-linear-gradient(0deg, #0D4B34 0%, #0D4B34 10%, #0B402D 10%, #0B402D 20%)',
        }}
      >
        {/* Crisp Pitch Markings SVG */}
        <svg
          viewBox="0 0 680 1050"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
          style={{ stroke: 'rgba(255, 255, 255, 0.34)', strokeWidth: 3.5, fill: 'none' }}
        >
          {/* Outer Boundary */}
          <rect x="28" y="28" width="624" height="994" rx="4" />

          {/* Halfway Line */}
          <line x1="28" y1="525" x2="652" y2="525" />

          {/* Centre Circle & Spot */}
          <circle cx="340" cy="525" r="88" />
          <circle cx="340" cy="525" r="5" fill="rgba(255, 255, 255, 0.55)" />

          {/* Top Penalty Area & Goal Box */}
          <rect x="139" y="28" width="402" height="162" />
          <rect x="242" y="28" width="196" height="54" />
          <circle cx="340" cy="138" r="4.5" fill="rgba(255, 255, 255, 0.55)" />
          <path d="M 270,190 A 88 88 0 0 0 410,190" />

          {/* Bottom Penalty Area & Goal Box */}
          <rect x="139" y="860" width="402" height="162" />
          <rect x="242" y="968" width="196" height="54" />
          <circle cx="340" cy="912" r="4.5" fill="rgba(255, 255, 255, 0.55)" />
          <path d="M 270,860 A 88 88 0 0 1 410,860" />

          {/* Corner Arcs */}
          <path d="M 28,48 A 20 20 0 0 0 48,28" />
          <path d="M 632,28 A 20 20 0 0 0 652,48" />
          <path d="M 28,1002 A 20 20 0 0 1 48,1022" />
          <path d="M 632,1022 A 20 20 0 0 1 652,1002" />

          {/* Possession Zone Overlay */}
          {showPossessionZones && tacticalPhase?.possessionZones && (
            <g>
              <rect x="28" y="28" width="624" height="331" fill="rgba(225, 29, 72, 0.1)" />
              <rect x="28" y="359" width="624" height="331" fill="rgba(245, 158, 11, 0.08)" />
              <rect x="28" y="690" width="624" height="332" fill="rgba(0, 143, 114, 0.12)" />
            </g>
          )}

          {/* Optional Passing Lines */}
          {showPassingLines &&
            activeMode === 'both' &&
            homeLayout.players.slice(0, 6).map((p1, idx) => {
              const p2 = homeLayout.players[(idx + 1) % homeLayout.players.length];
              if (!p2) return null;
              return (
                <line
                  key={`pass-${idx}`}
                  x1={(p1.x / 100) * 624 + 28}
                  y1={(p1.y / 100) * 994 + 28}
                  x2={(p2.x / 100) * 624 + 28}
                  y2={(p2.y / 100) * 994 + 28}
                  stroke={homeColor}
                  strokeWidth="2"
                  strokeOpacity="0.3"
                  strokeDasharray="5 4"
                />
              );
            })}
        </svg>

        {/* Both-mode team tags */}
        {activeMode === 'both' && (
          <>
            <div className="absolute top-3 left-3 z-10 px-2 py-0.5 rounded bg-[#0B172A]/80 border border-white/15 text-[10px] font-semibold text-white">
              {awayTeamName}
              {awayLayout.formationLabel ? ` · ${awayLayout.formationLabel}` : ''}
            </div>
            <div className="absolute bottom-3 left-3 z-10 px-2 py-0.5 rounded bg-[#0B172A]/80 border border-white/15 text-[10px] font-semibold text-white">
              {homeTeamName}
              {homeLayout.formationLabel ? ` · ${homeLayout.formationLabel}` : ''}
            </div>
          </>
        )}

        {/* Home Team Nodes */}
        {(activeMode === 'home' || activeMode === 'both') &&
          homeLayout.players.map((item) => (
            <PitchPlayerNode
              key={`hp-${item.player.playerId}`}
              item={item}
              teamColor={homeColor}
              isSelected={selectedPlayerId === item.player.playerId}
              onClick={onPlayerClick}
            />
          ))}

        {/* Away Team Nodes */}
        {(activeMode === 'away' || activeMode === 'both') &&
          awayLayout.players.map((item) => (
            <PitchPlayerNode
              key={`ap-${item.player.playerId}`}
              item={item}
              teamColor={awayColor}
              isSelected={selectedPlayerId === item.player.playerId}
              onClick={onPlayerClick}
            />
          ))}
      </div>

      {/* Truthful Footer Strip: Verified Coach (hidden when unavailable) & Legend */}
      <div className="px-4 py-2.5 bg-[#0B172A] border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
        <div className="flex items-center gap-3 flex-wrap">
          {activeMode !== 'both' && isValidCoach(activeCoach) && (
            <span>
              <span className="text-slate-400">Coach: </span>
              <span className="font-semibold text-white">{activeCoach}</span>
            </span>
          )}
          {activeMode !== 'both' && !activeLayout.isConfirmedFormation && (
            <span className="text-slate-400">
              Arranged by player positions ({activeTeamName} tactical shape not reported)
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 text-[10px] text-slate-400">
          <span className="flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" /> Captain
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2.5 rounded-[1px] bg-amber-400 inline-block" /> Yellow
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2.5 rounded-[1px] bg-rose-500 inline-block" /> Red
          </span>
        </div>
      </div>

      {tacticalPhase?.description && (
        <div className="px-4 py-2.5 bg-slate-900 border-t border-white/10 text-xs text-slate-300 leading-relaxed">
          <span className="text-emerald-400 font-semibold mr-1.5">Tactical note:</span>
          {tacticalPhase.description}
        </div>
      )}
    </div>
  );
};
