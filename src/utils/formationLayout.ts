/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Tactical Formation Layout Engine
 *
 * Maps real starting XI players onto clean, non-overlapping pitch coordinates
 * using verified provider formation strings (e.g. "4-3-3", "4-2-3-1", "4-1-4-1")
 * and real player `formationPlace` / `position` metadata.
 *
 * HONESTY POLICY:
 * - Never fabricates a formation string when the provider omits it.
 * - Returns `isConfirmedFormation: false` when falling back to position-line grouping
 *   so the UI can label the layout truthfully.
 */

import type { LineupPlayer } from '../types/football';

export interface PositionedPlayer {
  player: LineupPlayer;
  x: number; // 0..100 horizontal (left to right)
  y: number; // 0..100 vertical (0 = away goal / top, 100 = home goal / bottom)
  lineIndex: number; // 0 = GK, 1 = defense, etc.
}

export interface ComputedFormation {
  formationLabel: string;
  isConfirmedFormation: boolean;
  players: PositionedPlayer[];
}

const KNOWN_FORMATIONS: Record<string, number[]> = {
  '4-3-3': [4, 3, 3],
  '4-4-2': [4, 4, 2],
  '4-2-3-1': [4, 2, 3, 1],
  '4-1-4-1': [4, 1, 4, 1],
  '4-1-2-1-2': [4, 1, 2, 1, 2],
  '4-3-1-2': [4, 3, 1, 2],
  '4-3-2-1': [4, 3, 2, 1],
  '4-4-1-1': [4, 4, 1, 1],
  '4-5-1': [4, 5, 1],
  '4-2-2-2': [4, 2, 2, 2],
  '4-2-4': [4, 2, 4],
  '3-4-3': [3, 4, 3],
  '3-5-2': [3, 5, 2],
  '3-4-2-1': [3, 4, 2, 1],
  '3-4-1-2': [3, 4, 1, 2],
  '3-1-4-2': [3, 1, 4, 2],
  '3-5-1-1': [3, 5, 1, 1],
  '3-6-1': [3, 6, 1],
  '5-3-2': [5, 3, 2],
  '5-4-1': [5, 4, 1],
  '5-2-3': [5, 2, 3],
  '5-2-1-2': [5, 2, 1, 2],
};

export function parseFormationRows(formation?: string): number[] | null {
  if (!formation) return null;
  const cleaned = formation.trim().replace(/\s+/g, '');
  if (KNOWN_FORMATIONS[cleaned]) return KNOWN_FORMATIONS[cleaned];
  if (/^\d+(-\d+){1,4}$/.test(cleaned)) {
    const parts = cleaned.split('-').map((n) => parseInt(n, 10));
    const sum = parts.reduce((acc, v) => acc + v, 0);
    if (sum === 10 && parts.every((v) => v >= 1 && v <= 6)) {
      return parts;
    }
  }
  return null;
}

/**
 * Classifies a player's tactical vertical depth score based on verified position abbreviation
 * (e.g. "G", "GK", "LB", "CD-L", "CB", "CD-R", "RB", "DM", "CM-L", "LM", "AM", "RW", "F", "ST").
 */
function getPositionDepth(pos: string): number {
  const p = (pos || '').toUpperCase().trim();
  if (p === 'G' || p === 'GK' || p.includes('GOAL')) return 0;
  if (p.includes('SW') || p.includes('CB') || p.includes('CD') || p === 'DF' || p === 'D') return 1;
  if (p === 'LB' || p === 'RB' || p === 'LWB' || p === 'RWB' || p.includes('FB')) return 1.1;
  if (p.includes('DM') || p.includes('CDM')) return 2;
  if (p.includes('CM') || p === 'MF' || p === 'M') return 2.5;
  if (p === 'LM' || p === 'RM') return 2.8;
  if (p.includes('AM') || p.includes('CAM')) return 3.2;
  if (p === 'LW' || p === 'RW' || p.includes('WING')) return 3.7;
  if (p === 'F' || p === 'FW' || p.includes('ST') || p.includes('CF')) return 4;
  return 2.5;
}

/**
 * Classifies left-to-right horizontal preference within a tactical line so
 * left backs sit on the left, right backs on the right, and center backs in the middle.
 */
function getLateralBias(pos: string, formationPlace?: number): number {
  const p = (pos || '').toUpperCase().trim();
  if (p === 'LB' || p === 'LWB' || p === 'LM' || p === 'LW' || p.endsWith('-L') || p.includes('LEFT')) return -2;
  if (p === 'LCB' || p === 'LCM' || p === 'LDM' || p === 'LAM') return -1;
  if (p === 'RB' || p === 'RWB' || p === 'RM' || p === 'RW' || p.endsWith('-R') || p.includes('RIGHT')) return 2;
  if (p === 'RCB' || p === 'RCM' || p === 'RDM' || p === 'RAM') return 1;
  if (typeof formationPlace === 'number' && formationPlace > 0) {
    // Minor deterministic tie-breaker using provider formation slot
    return (formationPlace % 2 === 0 ? 0.1 : -0.1) + formationPlace * 0.001;
  }
  return 0;
}

/**
 * Returns clean, readable short name for pitch nodes (e.g., "J. Bellingham", "Chhangte").
 */
export function formatPitchPlayerName(player: LineupPlayer): string {
  const raw = (player.shortName || player.name || '').trim();
  if (!raw) return player.number ? `#${player.number}` : 'Player';
  const parts = raw.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 12);
  // If already abbreviated like "J. Bellingham", keep the surname if long
  const last = parts[parts.length - 1];
  if (last.length <= 12) return last;
  return `${last.slice(0, 11)}.`;
}

/**
 * Computes evenly spaced x-coordinates inside [minX, maxX] to avoid clipping on 360px screens.
 */
function distributeX(count: number, minX: number = 12, maxX: number = 88): number[] {
  if (count <= 0) return [];
  if (count === 1) return [50];
  if (count === 2) return [32, 68];
  if (count === 3) return [20, 50, 80];
  if (count === 4) return [13, 37.5, 62.5, 87];
  if (count === 5) return [10, 30, 50, 70, 90];
  const step = (maxX - minX) / (count - 1);
  return Array.from({ length: count }, (_, idx) => Number((minX + idx * step).toFixed(2)));
}

/**
 * Computes vertical line y-coordinates for a single team rendered across a full pitch
 * (`mode === 'single'`, attacking upward from bottom GK at ~88% to striker at ~16%)
 * OR one half of a combined pitch (`mode === 'home-half'` bottom, `'away-half'` top).
 */
export function computeFormationLayout(
  players: LineupPlayer[],
  formation?: string,
  mode: 'single' | 'home-half' | 'away-half' = 'single'
): ComputedFormation {
  const validPlayers = players.filter(Boolean).slice(0, 11);
  if (validPlayers.length === 0) {
    return {
      formationLabel: formation?.trim() || '',
      isConfirmedFormation: false,
      players: [],
    };
  }

  // Sort GK first, then by position depth, then by formationPlace
  const sorted = [...validPlayers].sort((a, b) => {
    const da = getPositionDepth(a.position);
    const db = getPositionDepth(b.position);
    if (da !== db) return da - db;
    const fa = a.formationPlace ?? 99;
    const fb = b.formationPlace ?? 99;
    if (fa !== fb) return fa - fb;
    return (a.number || 0) - (b.number || 0);
  });

  // Identify goalkeeper
  const gkIdx = sorted.findIndex((p) => getPositionDepth(p.position) === 0);
  const gk = gkIdx >= 0 ? sorted.splice(gkIdx, 1)[0] : sorted.shift()!;

  const parsedRows = parseFormationRows(formation);
  let rows: LineupPlayer[][] = [];
  let isConfirmedFormation = false;

  if (parsedRows && sorted.length === 10) {
    isConfirmedFormation = true;
    let cursor = 0;
    for (const count of parsedRows) {
      const slice = sorted.slice(cursor, cursor + count);
      slice.sort((a, b) => getLateralBias(a.position, a.formationPlace) - getLateralBias(b.position, b.formationPlace));
      rows.push(slice);
      cursor += count;
    }
  } else {
    // Truthful fallback: group by verified player positions without claiming confirmed tactical shape
    const defs = sorted.filter((p) => getPositionDepth(p.position) < 2);
    const mids = sorted.filter((p) => {
      const d = getPositionDepth(p.position);
      return d >= 2 && d < 3.5;
    });
    const fwds = sorted.filter((p) => getPositionDepth(p.position) >= 3.5);
    rows = [defs, mids, fwds].filter((r) => r.length > 0);
    rows.forEach((r) =>
      r.sort((a, b) => getLateralBias(a.position, a.formationPlace) - getLateralBias(b.position, b.formationPlace))
    );
  }

  // Assign Y-coordinates per mode
  const allLines: LineupPlayer[][] = [[gk], ...rows];
  const lineCount = allLines.length;

  let yPositions: number[];
  if (mode === 'single') {
    // GK near bottom goal (88%), forwards near top attacking third (17%)
    const minY = 17;
    const maxY = 88;
    const step = lineCount > 1 ? (maxY - minY) / (lineCount - 1) : 0;
    yPositions = Array.from({ length: lineCount }, (_, i) => Number((maxY - i * step).toFixed(2)));
  } else if (mode === 'home-half') {
    // Home team in bottom half (GK 92%, forwards 57%)
    const minY = 57;
    const maxY = 92;
    const step = lineCount > 1 ? (maxY - minY) / (lineCount - 1) : 0;
    yPositions = Array.from({ length: lineCount }, (_, i) => Number((maxY - i * step).toFixed(2)));
  } else {
    // Away team in top half (GK 8%, forwards 43%)
    const minY = 8;
    const maxY = 43;
    const step = lineCount > 1 ? (maxY - minY) / (lineCount - 1) : 0;
    yPositions = Array.from({ length: lineCount }, (_, i) => Number((minY + i * step).toFixed(2)));
  }

  const positioned: PositionedPlayer[] = [];
  allLines.forEach((line, lineIndex) => {
    const xList = distributeX(line.length, mode === 'single' ? 12 : 13, mode === 'single' ? 88 : 87);
    const orderedLine = mode === 'away-half' ? [...line].reverse() : line;
    orderedLine.forEach((player, colIdx) => {
      positioned.push({
        player,
        x: xList[colIdx] ?? 50,
        y: yPositions[lineIndex] ?? 50,
        lineIndex,
      });
    });
  });

  const derivedLabel =
    isConfirmedFormation && formation
      ? formation.trim()
      : rows.length > 0
      ? rows.map((r) => r.length).join('-')
      : '';

  return {
    formationLabel: isConfirmedFormation ? derivedLabel : '',
    isConfirmedFormation,
    players: positioned,
  };
}
