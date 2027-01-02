/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Shared configuration, dimensions, template selection, and verified data extraction
 * for the FootBuzz Premium Social Graphics Engine.
 * Pure TypeScript — safe in both browser and Node.js.
 */

import type { Match, MatchEvent } from '../types/football.js';
import { getMatchMood } from './footballUtils.js';
import { getOfficialClubLogo } from './officialClubLogos.js';
import { getTeamAccentColors, type TeamColorPair } from './teamColors.js';
import { getCanonicalMatchUrl } from './urlArchitecture.js';

export type SocialFormatKey =
  | 'ultra-portrait'
  | 'portrait'
  | 'story'
  | 'square'
  | 'landscape'
  | 'og';

export interface SocialFormatSpec {
  key: SocialFormatKey;
  label: string;
  shortLabel: string;
  width: number;
  height: number;
  aspectLabel: string;
  description: string;
  includeInDownloadPicker: boolean;
}

export const SOCIAL_FORMATS: Record<SocialFormatKey, SocialFormatSpec> = {
  'ultra-portrait': {
    key: 'ultra-portrait',
    label: 'Ultra-HD Portrait',
    shortLabel: 'Portrait 4K',
    width: 3072,
    height: 3840,
    aspectLabel: '4:5',
    description: 'Default editorial feed export (3072×3840)',
    includeInDownloadPicker: true,
  },
  portrait: {
    key: 'portrait',
    label: 'Premium Portrait',
    shortLabel: 'Portrait HD',
    width: 2160,
    height: 2700,
    aspectLabel: '4:5',
    description: 'Fast crisp portrait feed export (2160×2700)',
    includeInDownloadPicker: true,
  },
  story: {
    key: 'story',
    label: 'Instagram / WhatsApp Story',
    shortLabel: 'Story',
    width: 2160,
    height: 3840,
    aspectLabel: '9:16',
    description: 'Full-screen vertical story (2160×3840)',
    includeInDownloadPicker: true,
  },
  square: {
    key: 'square',
    label: 'Square Social Post',
    shortLabel: 'Square',
    width: 2160,
    height: 2160,
    aspectLabel: '1:1',
    description: 'Balanced square feed post (2160×2160)',
    includeInDownloadPicker: true,
  },
  landscape: {
    key: 'landscape',
    label: 'Landscape Social Post',
    shortLabel: 'Landscape',
    width: 3840,
    height: 2160,
    aspectLabel: '16:9',
    description: 'Widescreen post & video cover (3840×2160)',
    includeInDownloadPicker: true,
  },
  og: {
    key: 'og',
    label: 'Open Graph Preview',
    shortLabel: 'OG Card',
    width: 1200,
    height: 630,
    aspectLabel: '1.91:1',
    description: 'Dedicated link preview thumbnail (1200×630)',
    includeInDownloadPicker: false,
  },
};

export type GraphicTemplateType =
  | 'UPCOMING'
  | 'LIVE'
  | 'HALF_TIME'
  | 'FULL_TIME'
  | 'DRAW'
  | 'PENALTIES'
  | 'DERBY'
  | 'FINAL'
  | 'HISTORICAL'
  | 'POSTPONED';

export interface TemplateTheme {
  type: GraphicTemplateType;
  badgeText: string;
  headline: string;
  subheadline: string;
  bgTop: string;
  bgMid: string;
  bgBottom: string;
  accentPrimary: string;
  accentBorder: string;
  scoreColor: string;
  isArchival?: boolean;
  isPrestigious?: boolean;
}

export interface VerifiedStatRow {
  label: string;
  homeVal: number;
  awayVal: number;
  homeDisplay: string;
  awayDisplay: string;
  homePct: number;
}

export interface GraphicGoalLine {
  minuteLabel: string;
  playerName: string;
  marker: '' | '(P)' | '(OG)' | '(RC)';
  isHome: boolean;
}

export interface GraphicModel {
  template: TemplateTheme;
  homeColors: TeamColorPair;
  awayColors: TeamColorPair;
  homeBarColor: string;
  awayBarColor: string;
  homeCrestDark: boolean;
  awayCrestDark: boolean;
  compLogoDark: boolean;
  homeCrestUrl?: string;
  awayCrestUrl?: string;
  competitionLogoUrl?: string;
  canonicalUrl: string;
  winnerSide: 'home' | 'away' | 'draw' | 'none';
  scoreText: string;
  statusSubline: string;
  penaltiesText?: string;
  extraTimeText?: string;
  htText?: string;
  dateFormatted: string;
  stageText: string;
  venueText: string;
  homeGoals: GraphicGoalLine[];
  awayGoals: GraphicGoalLine[];
  stats: VerifiedStatRow[];
  missingAssets: string[];
  attribution: string;
}

export function formatReadableDate(dateStr?: string): string {
  if (!dateStr) return 'MATCHDAY';
  const m = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return dateStr;
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (Number.isNaN(dt.getTime())) return dateStr;
  return dt.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).toUpperCase();
}

export function resolveGraphicTemplate(match: Match): TemplateTheme {
  const mood = getMatchMood(match);
  const status = String(match.status || 'SCHEDULED').toUpperCase();
  const hasPens = Boolean(
    match.score?.penalties &&
      typeof match.score.penalties.home === 'number' &&
      typeof match.score.penalties.away === 'number'
  );
  const hasScores =
    typeof match.score?.home === 'number' && typeof match.score?.away === 'number';
  const isDraw = hasScores && match.score.home === match.score.away;

  if (status === 'POSTPONED' || status === 'CANCELLED') {
    return {
      type: 'POSTPONED',
      badgeText: status === 'CANCELLED' ? 'CANCELLED' : 'POSTPONED',
      headline: status === 'CANCELLED' ? 'MATCH CANCELLED' : 'FIXTURE POSTPONED',
      subheadline: match.postponedReason || 'Updated schedule will be confirmed by the competition.',
      bgTop: '#0B1018',
      bgMid: '#151B26',
      bgBottom: '#0A1614',
      accentPrimary: '#F59E0B',
      accentBorder: '#78561A',
      scoreColor: '#FDE68A',
    };
  }

  if (match.isHistorical) {
    return {
      type: 'HISTORICAL',
      badgeText: `ARCHIVE • ${match.season || (match.date || '').slice(0, 4) || 'CLASSIC'}`,
      headline: mood.type === 'FINAL' ? 'HISTORIC FINAL' : 'CLASSIC ARCHIVE',
      subheadline: match.round ? `${match.round} · Verified Historical Result` : 'Verified Historical Result',
      bgTop: '#0A0908',
      bgMid: '#14130F',
      bgBottom: '#071713',
      accentPrimary: '#D4AF37',
      accentBorder: '#8A7127',
      scoreColor: '#FEF3C7',
      isArchival: true,
    };
  }

  if (status === 'LIVE' || status === 'ET') {
    return {
      type: 'LIVE',
      badgeText: status === 'ET' ? 'EXTRA TIME' : `LIVE • ${match.minute ? `${match.minute}'` : 'IN PLAY'}`,
      headline: status === 'ET' ? 'EXTRA TIME' : 'LIVE NOW',
      subheadline: match.round || match.competitionName || 'Live Football Coverage',
      bgTop: '#050B14',
      bgMid: '#0A1A22',
      bgBottom: '#04221C',
      accentPrimary: '#F59E0B',
      accentBorder: '#009270',
      scoreColor: '#FFFFFF',
    };
  }

  if (status === 'HT') {
    return {
      type: 'HALF_TIME',
      badgeText: 'AT THE BREAK',
      headline: 'HALF TIME',
      subheadline: 'Interval Scoreline',
      bgTop: '#050B14',
      bgMid: '#0D1C26',
      bgBottom: '#041C18',
      accentPrimary: '#38BDF8',
      accentBorder: '#0F6B5B',
      scoreColor: '#FFFFFF',
    };
  }

  if (hasPens && (status === 'FINISHED' || status === 'PEN')) {
    const isFinal = mood.type === 'FINAL' || /\bfinal\b/i.test(match.round || '');
    return {
      type: 'PENALTIES',
      badgeText: isFinal ? 'FINAL · PENALTY SHOOTOUT' : 'PENALTY SHOOTOUT',
      headline: isFinal ? 'WON ON PENALTIES' : 'THROUGH ON PENALTIES',
      subheadline: 'Decided from the Spot',
      bgTop: '#050B14',
      bgMid: '#0E1920',
      bgBottom: '#062019',
      accentPrimary: '#D4AF37',
      accentBorder: '#B08F2E',
      scoreColor: '#FFFFFF',
      isPrestigious: true,
    };
  }

  if (mood.type === 'FINAL' && (status === 'FINISHED' || status === 'SCHEDULED' || status === 'UPCOMING')) {
    const isUpcomingFinal = status === 'SCHEDULED' || status === 'UPCOMING';
    return {
      type: 'FINAL',
      badgeText: 'TOURNAMENT FINAL',
      headline: isUpcomingFinal ? 'FINAL MATCHDAY' : 'FINAL SCORE',
      subheadline: match.round || 'Championship Decider',
      bgTop: '#050910',
      bgMid: '#0E171D',
      bgBottom: '#042119',
      accentPrimary: '#D4AF37',
      accentBorder: '#C9A84C',
      scoreColor: '#FFFFFF',
      isPrestigious: true,
    };
  }

  if (mood.type === 'DERBY') {
    const headline =
      mood.label === 'El Clásico'
        ? 'EL CLÁSICO'
        : mood.label === 'Kolkata Derby'
        ? 'KOLKATA DERBY'
        : 'DERBY DAY';
    return {
      type: 'DERBY',
      badgeText: status === 'FINISHED' ? 'FULL TIME • DERBY' : 'DERBY FIXTURE',
      headline,
      subheadline: status === 'FINISHED' ? (isDraw ? 'Honours Even in the Derby' : 'Final Result') : 'Rivalry Clash',
      bgTop: '#050911',
      bgMid: '#121722',
      bgBottom: '#041F1A',
      accentPrimary: '#10B981',
      accentBorder: '#009270',
      scoreColor: '#FFFFFF',
    };
  }

  if (status === 'FINISHED') {
    if (isDraw) {
      return {
        type: 'DRAW',
        badgeText: 'FULL TIME',
        headline: 'POINTS SHARED',
        subheadline: 'All Square at Full Time',
        bgTop: '#040B13',
        bgMid: '#0A1C24',
        bgBottom: '#05211A',
        accentPrimary: '#10B981',
        accentBorder: '#009270',
        scoreColor: '#FFFFFF',
      };
    }
    return {
      type: 'FULL_TIME',
      badgeText: 'FINAL RESULT',
      headline: 'FULL TIME',
      subheadline: 'Verified Final Result',
      bgTop: '#040B13',
      bgMid: '#081D20',
      bgBottom: '#04281F',
      accentPrimary: '#10B981',
      accentBorder: '#009270',
      scoreColor: '#FFFFFF',
    };
  }

  return {
    type: 'UPCOMING',
    badgeText: 'UPCOMING FIXTURE',
    headline: 'MATCHDAY',
    subheadline: match.time ? `Kickoff ${match.time}${match.timezone ? ` ${match.timezone}` : ''}` : 'Scheduled Fixture',
    bgTop: '#040B14',
    bgMid: '#091A24',
    bgBottom: '#05211B',
    accentPrimary: '#10B981',
    accentBorder: '#009270',
    scoreColor: '#FDE68A',
  };
}

function isValidStatPair(pair: unknown): pair is [number, number] {
  if (!Array.isArray(pair) || pair.length < 2) return false;
  const a = Number(pair[0]);
  const b = Number(pair[1]);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
  if (a === 0 && b === 0) return false; // omit unavailable stats presented as 0/0
  return true;
}

function extractVerifiedStats(match: Match): VerifiedStatRow[] {
  const s = match.statistics;
  if (!s) return [];
  const rows: VerifiedStatRow[] = [];

  const pushRow = (label: string, pair: unknown, isPct = false, decimals = 0) => {
    if (!isValidStatPair(pair)) return;
    const h = Number(pair[0]);
    const a = Number(pair[1]);
    const sum = h + a;
    const homePct = sum > 0 ? Math.max(8, Math.min(92, (h / sum) * 100)) : 50;
    const fmt = (v: number) =>
      decimals > 0 ? v.toFixed(decimals) : `${Math.round(v)}${isPct ? '%' : ''}`;
    rows.push({
      label,
      homeVal: h,
      awayVal: a,
      homeDisplay: fmt(h),
      awayDisplay: fmt(a),
      homePct,
    });
  };

  pushRow('POSSESSION', s.possession, true);
  pushRow('TOTAL SHOTS', s.shotsTotal);
  pushRow('SHOTS ON TARGET', s.shotsOnTarget);
  pushRow('EXPECTED GOALS (xG)', s.expectedGoals, false, 2);
  pushRow('CORNERS', s.corners);
  return rows.slice(0, 5);
}

function formatEventMinute(e: MatchEvent): string {
  if (e.clockDisplay && e.clockDisplay.trim()) return e.clockDisplay.trim();
  if (typeof e.addedTime === 'number' && e.addedTime > 0) return `${e.minute}+${e.addedTime}'`;
  return `${e.minute}'`;
}

function extractKeyEvents(match: Match): { homeGoals: GraphicGoalLine[]; awayGoals: GraphicGoalLine[] } {
  const events = Array.isArray(match.events) ? match.events : [];
  const relevant = events.filter(
    (e) =>
      e.type === 'GOAL' ||
      e.type === 'PENALTY_GOAL' ||
      e.type === 'OWN_GOAL' ||
      e.type === 'RED_CARD'
  );

  const mapEvent = (e: MatchEvent): GraphicGoalLine => ({
    minuteLabel: formatEventMinute(e),
    playerName: (e.playerName || 'Scorer').trim(),
    marker:
      e.type === 'PENALTY_GOAL' || e.isPenalty
        ? '(P)'
        : e.type === 'OWN_GOAL' || e.isOwnGoal
        ? '(OG)'
        : e.type === 'RED_CARD'
        ? '(RC)'
        : '',
    isHome: Boolean(e.isHomeTeam),
  });

  // Sort chronologically
  const sorted = [...relevant].sort((a, b) => (a.minute || 0) - (b.minute || 0));
  const homeGoals = sorted.filter((e) => e.isHomeTeam).map(mapEvent).slice(0, 5);
  const awayGoals = sorted.filter((e) => !e.isHomeTeam).map(mapEvent).slice(0, 5);
  return { homeGoals, awayGoals };
}

export function buildGraphicModel(match: Match, overrideCanonicalUrl?: string): GraphicModel {
  const template = resolveGraphicTemplate(match);
  const missingAssets: string[] = [];

  const homeCrestUrl =
    match.homeTeam?.crestUrl ||
    getOfficialClubLogo(match.homeTeam?.id, match.homeTeam?.name);
  const awayCrestUrl =
    match.awayTeam?.crestUrl ||
    getOfficialClubLogo(match.awayTeam?.id, match.awayTeam?.name);
  const competitionLogoUrl = match.competitionEmblem || undefined;

  if (!homeCrestUrl) missingAssets.push(`home_crest:${match.homeTeam?.name || match.homeTeam?.id}`);
  if (!awayCrestUrl) missingAssets.push(`away_crest:${match.awayTeam?.name || match.awayTeam?.id}`);
  if (!competitionLogoUrl) missingAssets.push(`competition_logo:${match.competitionName}`);

  const homeColors = getTeamAccentColors(
    match.homeTeam?.name,
    match.homeTeam?.crestColor,
    match.homeTeam?.crestSecondaryColor,
    'home'
  );
  const awayColors = getTeamAccentColors(
    match.awayTeam?.name,
    match.awayTeam?.crestColor,
    match.awayTeam?.crestSecondaryColor,
    'away'
  );

  const hasScores =
    typeof match.score?.home === 'number' && typeof match.score?.away === 'number';
  const showScore =
    hasScores &&
    template.type !== 'UPCOMING' &&
    template.type !== 'POSTPONED';

  let winnerSide: GraphicModel['winnerSide'] = 'none';
  if (showScore) {
    if (match.score.penalties && match.score.penalties.home !== match.score.penalties.away) {
      winnerSide = match.score.penalties.home > match.score.penalties.away ? 'home' : 'away';
    } else if ((match.score.home as number) > (match.score.away as number)) {
      winnerSide = 'home';
    } else if ((match.score.away as number) > (match.score.home as number)) {
      winnerSide = 'away';
    } else {
      winnerSide = 'draw';
    }
  }

  const scoreText = showScore
    ? `${match.score.home} – ${match.score.away}`
    : template.type === 'POSTPONED'
    ? 'PPD'
    : 'VS';

  const statusSubline =
    template.type === 'UPCOMING'
      ? match.time
        ? `KO ${match.time}`
        : formatReadableDate(match.date)
      : template.type === 'LIVE'
      ? match.minute
        ? `${match.minute}'`
        : 'LIVE'
      : template.type === 'HALF_TIME'
      ? 'HT'
      : template.type === 'POSTPONED'
      ? 'RESCHEDULED'
      : 'FT';

  const penaltiesText = match.score?.penalties
    ? `PENALTIES  ${match.score.penalties.home} – ${match.score.penalties.away}`
    : undefined;

  const extraTimeText =
    match.status === 'ET' || (match.historicalContext && /extra time/i.test(match.historicalContext))
      ? 'AFTER EXTRA TIME'
      : undefined;

  const htText =
    showScore &&
    typeof match.score?.htHome === 'number' &&
    typeof match.score?.htAway === 'number'
      ? `HT  ${match.score.htHome} – ${match.score.htAway}`
      : undefined;

  const { homeGoals, awayGoals } = extractKeyEvents(match);
  const stats = extractVerifiedStats(match);

  const venueParts = [match.venue, match.city].filter(
    (p): p is string => Boolean(p && p.trim() && p.trim().toLowerCase() !== 'stadium')
  );
  const venueText = venueParts.join(', ');

  const hexToRgb = (hex: string): [number, number, number] => {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return [16, 185, 129];
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  };
  const colorDist = (a: string, b: string) => {
    const [r1, g1, b1] = hexToRgb(a);
    const [r2, g2, b2] = hexToRgb(b);
    return Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2);
  };

  let homeBarColor = homeColors.primary;
  let awayBarColor = awayColors.primary;
  // Ensure clear visual separation when two clubs have matching/similar accents (e.g., Real Madrid vs Juventus)
  if (colorDist(homeBarColor, awayBarColor) < 95) {
    homeBarColor = '#10B981'; // FootBuzz emerald
    awayBarColor = colorDist(homeBarColor, awayColors.primary) >= 95 ? awayColors.primary : '#38BDF8';
  }

  const isDarkCrestHint = (url?: string, name?: string) => {
    const s = `${url || ''} ${name || ''}`.toLowerCase();
    return (
      /\/soccer\/500\/(111|367|361|380|134)\.png/.test(s) ||
      /\b(juventus|tottenham|newcastle|blackburn|derby county)\b/.test(s)
    );
  };
  const isDarkCompHint = (url?: string, name?: string) => {
    const s = `${url || ''} ${name || ''}`.toLowerCase();
    return (
      /\/leaguelogos\/soccer\/500\/(2|23|1)\.png/.test(s) ||
      /\b(uefa champions league|champions league|premier league)\b/.test(s)
    );
  };

  return {
    template,
    homeColors,
    awayColors,
    homeBarColor,
    awayBarColor,
    homeCrestDark: isDarkCrestHint(homeCrestUrl, match.homeTeam?.name),
    awayCrestDark: isDarkCrestHint(awayCrestUrl, match.awayTeam?.name),
    compLogoDark: isDarkCompHint(competitionLogoUrl, match.competitionName),
    homeCrestUrl,
    awayCrestUrl,
    competitionLogoUrl,
    canonicalUrl: overrideCanonicalUrl || getCanonicalMatchUrl(match),
    winnerSide,
    scoreText,
    statusSubline,
    penaltiesText,
    extraTimeText,
    htText,
    dateFormatted: formatReadableDate(match.date),
    stageText: (match.round || '').trim(),
    venueText,
    homeGoals,
    awayGoals,
    stats,
    missingAssets,
    attribution: 'Data: ESPN',
  };
}
