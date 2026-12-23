/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Authoritative Football Category Classification, Timezone Formatting,
 * Match Status Normalization, and Cross-Provider Deduplication.
 *
 * STRICT ACCURACY POLICY:
 * - Never classify an unidentified competition as Men's football automatically.
 * - Return 'UNKNOWN' (displayed as "Unclassified") when reliable metadata is unavailable.
 * - Never default unknown competitions to "International Friendly".
 */

import type { Match, MatchStatus, NormalizedMatchStatus } from '../types/football.js';

export type FootballCategory = 'MEN' | 'WOMEN' | 'YOUTH' | 'MIXED' | 'UNKNOWN';
export type FootballCategoryFilter = 'ALL' | 'MEN' | 'WOMEN' | 'YOUTH' | 'UNCLASSIFIED';

export const CATEGORY_LABELS: Record<FootballCategory, string> = {
  MEN: "Men's Football",
  WOMEN: "Women's Football",
  YOUTH: 'Youth Football',
  MIXED: 'Mixed Football',
  UNKNOWN: 'Unclassified',
};

export const CATEGORY_SHORT_LABELS: Record<FootballCategory, string> = {
  MEN: "Men's",
  WOMEN: "Women's",
  YOUTH: 'Youth',
  MIXED: 'Mixed',
  UNKNOWN: 'Unclassified',
};

/**
 * Verified authoritative competition slug -> category map (ESPN & football-data.org).
 * Only explicitly verified competitions belong here.
 */
const VERIFIED_COMPETITION_CATEGORIES: Record<string, FootballCategory> = {
  // Women's competitions
  'eng.w.1': 'WOMEN',
  'eng.w.fa': 'WOMEN',
  'eng.w.league_cup': 'WOMEN',
  'usa.nwsl': 'WOMEN',
  'usa.nwsl.cup': 'WOMEN',
  'esp.w.1': 'WOMEN',
  'fra.w.1': 'WOMEN',
  'ger.w.1': 'WOMEN',
  'ita.w.1': 'WOMEN',
  'aus.w.1': 'WOMEN',
  'uefa.wchampions': 'WOMEN',
  'uefa.weuro': 'WOMEN',
  'fifa.wwc': 'WOMEN',
  'fifa.w.friendly': 'WOMEN',
  'fifa.friendly.w': 'WOMEN',
  'ind.iwl': 'WOMEN',
  'conmebol.wcopa': 'WOMEN',
  'concacaf.wgold': 'WOMEN',
  'olympics.w.soccer': 'WOMEN',

  // Youth competitions
  'fifa.u20': 'YOUTH',
  'fifa.u17': 'YOUTH',
  'fifa.w.u20': 'YOUTH',
  'fifa.w.u17': 'YOUTH',
  'uefa.u21': 'YOUTH',
  'uefa.u19': 'YOUTH',
  'uefa.u17': 'YOUTH',
  'uefa.youth': 'YOUTH',
  'eng.pl2': 'YOUTH',

  // Verified Men's competitions
  'ind.1': 'MEN',
  'ind.2': 'MEN',
  'ind.supercup': 'MEN',
  'sau.1': 'MEN',
  'jpn.1': 'MEN',
  'kor.1': 'MEN',
  'chn.1': 'MEN',
  'aus.1': 'MEN',
  'afc.champions': 'MEN',
  'afc.champions2': 'MEN',
  'afc.asian': 'MEN',
  'eng.1': 'MEN',
  'eng.2': 'MEN',
  'eng.3': 'MEN',
  'eng.4': 'MEN',
  'eng.fa': 'MEN',
  'eng.league_cup': 'MEN',
  'eng.charity': 'MEN',
  'esp.1': 'MEN',
  'esp.2': 'MEN',
  'esp.copa_del_rey': 'MEN',
  'esp.super_cup': 'MEN',
  'ita.1': 'MEN',
  'ita.2': 'MEN',
  'ita.coppa_italia': 'MEN',
  'ger.1': 'MEN',
  'ger.2': 'MEN',
  'ger.dfb_pokal': 'MEN',
  'fra.1': 'MEN',
  'fra.2': 'MEN',
  'fra.coupe_de_france': 'MEN',
  'ned.1': 'MEN',
  'por.1': 'MEN',
  'bel.1': 'MEN',
  'sco.1': 'MEN',
  'tur.1': 'MEN',
  'uefa.champions': 'MEN',
  'uefa.europa': 'MEN',
  'uefa.europa.conf': 'MEN',
  'uefa.super_cup': 'MEN',
  'uefa.nations': 'MEN',
  'uefa.euro': 'MEN',
  'uefa.worldq': 'MEN',
  'bra.1': 'MEN',
  'arg.1': 'MEN',
  'conmebol.libertadores': 'MEN',
  'conmebol.sudamericana': 'MEN',
  'conmebol.copa.america': 'MEN',
  'usa.1': 'MEN',
  'mex.1': 'MEN',
  'caf.nations': 'MEN',
  'caf.champions': 'MEN',
  'concacaf.gold': 'MEN',
  'concacaf.nations.league': 'MEN',
  'fifa.world': 'MEN',
  'fifa.cwc': 'MEN',
  'fifa.friendly': 'MEN',
  // football-data.org short codes
  'pl': 'MEN',
  'pd': 'MEN',
  'bl1': 'MEN',
  'sa': 'MEN',
  'fl1': 'MEN',
  'cl': 'MEN',
  'el': 'MEN',
  'ec': 'MEN',
  'wc': 'MEN',
  'ded': 'MEN',
  'ppl': 'MEN',
  'bsa': 'MEN',
};

const WOMEN_REGEX = /\b(women|women's|womens|woman|ladies|féminine|feminin|femenina|femenino|femminile|frauen|nwsl|wsl|uwcl|liga f|iwl|shebelieves)\b/i;
const YOUTH_REGEX = /\b(u-?15|u-?16|u-?17|u-?18|u-?19|u-?20|u-?21|u-?23|under[- ]?(15|16|17|18|19|20|21|23)|youth|juvenil|academy|next gen|primavera|premier league 2|pl2)\b/i;

const CLUB_COMPETITION_KEYWORDS = /\b(premier league|la liga|laliga|serie a|bundesliga|ligue 1|isl|indian super league|i-league|champions league|europa league|conference league|libertadores|sudamericana|eredivisie|primeira liga|fa cup|copa del rey|coppa italia|dfb-pokal|coupe de france|mls|liga mx|brasileir|saudi pro|j1 league|k league|chinese super|a-league|efl|carabao|nwsl|wsl|club|super lig)\b/i;
const INTL_COMPETITION_KEYWORDS = /\b(world cup|euro|copa america|copa américa|africa cup|afcon|asian cup|nations league|gold cup|world cup qualifying|international friendly|international friendlies|fifa)\b/i;
const CUP_KEYWORDS = /\b(cup|copa|coppa|pokal|coupe|trophy|shield|playoff|super cup|supercopa|fa cup)\b/i;

/**
 * Classifies a match, competition, or news item into MEN, WOMEN, YOUTH, MIXED, or UNKNOWN.
 * Returns 'UNKNOWN' ("Unclassified") whenever reliable metadata is missing.
 */
export function classifyFootballCategory(input: {
  competitionSlug?: string;
  competitionId?: string;
  competitionName?: string;
  homeTeamName?: string;
  awayTeamName?: string;
  headline?: string;
  explicitGender?: string;
}): FootballCategory {
  const explicit = (input.explicitGender || '').toUpperCase().trim();
  if (explicit === 'MEN' || explicit === 'MALE') return 'MEN';
  if (explicit === 'WOMEN' || explicit === 'FEMALE') return 'WOMEN';
  if (explicit === 'YOUTH') return 'YOUTH';
  if (explicit === 'MIXED') return 'MIXED';

  const rawSlug = (input.competitionSlug || input.competitionId || '')
    .toLowerCase()
    .replace(/^comp-/, '')
    .trim();

  // 1. Check YOUTH before MEN/WOMEN because U20/U17 takes precedence for youth filter
  const combinedText = [
    rawSlug,
    input.competitionName || '',
    input.homeTeamName || '',
    input.awayTeamName || '',
    input.headline || '',
  ].join(' ');

  if (YOUTH_REGEX.test(combinedText)) {
    return 'YOUTH';
  }

  // 2. Check Women's markers explicitly before slug table (e.g. Women's Champions League vs Champions League)
  if (WOMEN_REGEX.test(combinedText)) {
    return 'WOMEN';
  }

  // 3. Verified exact competition slug lookup
  if (rawSlug && VERIFIED_COMPETITION_CATEGORIES[rawSlug]) {
    return VERIFIED_COMPETITION_CATEGORIES[rawSlug];
  }

  // 4. Verified canonical competition name matches
  const nameLower = (input.competitionName || '').toLowerCase().trim();
  if (
    /\b(premier league|la liga|laliga ea sports|serie a|bundesliga|ligue 1|indian super league|i-league|uefa champions league|uefa europa league|uefa europa conference league|conmebol libertadores|major league soccer|saudi pro league|eredivisie|liga portugal|fa cup|copa del rey|coppa italia|dfb-pokal|english football league|efl championship|carabao cup)\b/i.test(
      nameLower
    )
  ) {
    // Only safe because we already checked YOUTH_REGEX and WOMEN_REGEX above
    return 'MEN';
  }

  if (/\bmen's|mens\b/i.test(combinedText)) {
    return 'MEN';
  }

  // Never guess Men's for unknown/unverified competitions
  return 'UNKNOWN';
}

export function getCategoryLabel(category?: string): string {
  const key = (category || 'UNKNOWN').toUpperCase() as FootballCategory;
  return CATEGORY_LABELS[key] || 'Unclassified';
}

export function getCategoryShortLabel(category?: string): string {
  const key = (category || 'UNKNOWN').toUpperCase() as FootballCategory;
  return CATEGORY_SHORT_LABELS[key] || 'Unclassified';
}

export function matchesCategoryFilter(
  category: string | undefined,
  filter: FootballCategoryFilter
): boolean {
  if (filter === 'ALL') return true;
  const norm = ((category || 'UNKNOWN').toUpperCase()) as FootballCategory;
  if (filter === 'UNCLASSIFIED') return norm === 'UNKNOWN';
  return norm === filter;
}

/**
 * Classifies competition category accurately: prevents club fixtures from being labeled international friendlies.
 */
export function resolveCompetitionCategory(
  competitionName: string,
  competitionSlug: string,
  homeIsNational: boolean,
  awayIsNational: boolean
): 'league' | 'cup' | 'international' | 'club-friendly' {
  const text = `${competitionName} ${competitionSlug}`.toLowerCase();

  if (CLUB_COMPETITION_KEYWORDS.test(text)) {
    if (CUP_KEYWORDS.test(text) && !text.includes('league')) return 'cup';
    return 'league';
  }

  if (homeIsNational && awayIsNational) {
    return 'international';
  }

  if (INTL_COMPETITION_KEYWORDS.test(text) && !homeIsNational && !awayIsNational && text.includes('friendly')) {
    return 'club-friendly';
  }

  if (INTL_COMPETITION_KEYWORDS.test(text)) {
    return 'international';
  }

  if (CUP_KEYWORDS.test(text)) {
    return 'cup';
  }

  return 'league';
}

/**
 * Resolves a clean competition display name without inventing "International Friendly".
 */
export function resolveCompetitionName(
  rawLeagueName?: string,
  compLeagueName?: string,
  seasonDisplayName?: string,
  leagueSlug?: string
): string {
  const candidate = (rawLeagueName || compLeagueName || '').trim();
  if (candidate && candidate.toLowerCase() !== 'soccer') {
    return candidate;
  }
  if (seasonDisplayName && seasonDisplayName.trim() && !/^\d{4}(-\d{2,4})?$/.test(seasonDisplayName.trim())) {
    return seasonDisplayName.trim();
  }
  if (leagueSlug && leagueSlug !== 'soccer-league' && leagueSlug !== 'all') {
    return leagueSlug.toUpperCase().replace(/\./g, ' ');
  }
  return 'Unclassified Competition';
}

/**
 * Normalizes raw provider match status into explicit UI/domain status values.
 */
export function normalizeMatchStatus(status?: string): NormalizedMatchStatus {
  const s = (status || '').toUpperCase();
  if (s === 'HT' || s === 'HALF_TIME' || s === 'HALFTIME') return 'HALF_TIME';
  if (s === 'ET' || s === 'EXTRA_TIME') return 'EXTRA_TIME';
  if (s === 'LIVE' || s === 'IN_PLAY' || s === 'PEN') return 'LIVE';
  if (s === 'FINISHED' || s === 'FT' || s === 'FINAL' || s === 'COMPLETED') return 'FINISHED';
  if (s === 'POSTPONED' || s === 'SUSPENDED' || s === 'DELAYED') return 'POSTPONED';
  if (s === 'CANCELLED' || s === 'CANCELED' || s === 'ABANDONED') return 'CANCELLED';
  return 'SCHEDULED';
}

/**
 * Returns default browser IANA timezone safely.
 */
export function getBrowserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

/**
 * Formats a match kickoff time into the user's preferred timezone (defaults to browser local timezone).
 */
export function formatKickoffTime(
  match: { kickoffTimestamp?: number; date?: string; time?: string; timezone?: string },
  preferredTimezone?: string
): string {
  const tz = preferredTimezone || getBrowserTimezone();
  let ts = match.kickoffTimestamp;

  if (!ts && match.date && match.time) {
    // If provider stored UTC time explicitly, parse with Z; otherwise parse safely
    const isoCandidate = match.timezone === 'UTC'
      ? `${match.date}T${match.time.slice(0, 5)}:00Z`
      : `${match.date}T${match.time.slice(0, 5)}:00`;
    const parsed = Date.parse(isoCandidate);
    if (!Number.isNaN(parsed)) ts = parsed;
  }

  if (ts && !Number.isNaN(ts)) {
    try {
      return new Intl.DateTimeFormat(undefined, {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
        timeZone: tz,
      }).format(new Date(ts));
    } catch {
      return new Intl.DateTimeFormat(undefined, {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(new Date(ts));
    }
  }

  return match.time || 'TBD';
}

export function formatKickoffDate(
  match: { kickoffTimestamp?: number; date?: string },
  preferredTimezone?: string
): string {
  const tz = preferredTimezone || getBrowserTimezone();
  if (match.kickoffTimestamp && !Number.isNaN(match.kickoffTimestamp)) {
    try {
      return new Intl.DateTimeFormat(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        timeZone: tz,
      }).format(new Date(match.kickoffTimestamp));
    } catch {
      // fallback below
    }
  }
  return match.date || '';
}

function normalizeTeamKey(name: string): string {
  return (name || '')
    .toLowerCase()
    .replace(/\b(fc|sc|cf|ac|afc|club|the)\b/g, '')
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

/**
 * Deduplicates fixtures across providers using both ID and normalized (date, sorted teams, category).
 * Retains the record with richer verified data (statistics, events, lineups, crests).
 */
export function deduplicateMatches(matches: Match[]): Match[] {
  const byId = new Map<string, Match>();
  for (const m of matches) {
    if (!m || !m.id) continue;
    const existing = byId.get(m.id);
    if (!existing || matchRichnessScore(m) > matchRichnessScore(existing)) {
      byId.set(m.id, m);
    }
  }

  const bySignature = new Map<string, Match>();
  for (const m of byId.values()) {
    const a = normalizeTeamKey(m.homeTeam?.name || '');
    const b = normalizeTeamKey(m.awayTeam?.name || '');
    const sortedTeams = [a, b].sort().join('_vs_');
    const dateKey = m.kickoffTimestamp
      ? new Date(m.kickoffTimestamp).toISOString().slice(0, 10)
      : (m.date || '');
    const genderKey = (m.gender || 'UNKNOWN').toUpperCase();
    const signature = `${dateKey}__${sortedTeams}__${genderKey}`;

    const existing = bySignature.get(signature);
    if (!existing || matchRichnessScore(m) > matchRichnessScore(existing)) {
      bySignature.set(signature, m);
    }
  }

  return Array.from(bySignature.values());
}

function matchRichnessScore(m: Match): number {
  let score = 0;
  if (m.statistics) score += 4;
  if (m.events && m.events.length > 0) score += 3;
  if (m.lineups) score += 3;
  if (m.homeTeam?.crestUrl) score += 1;
  if (m.awayTeam?.crestUrl) score += 1;
  if (m.competitionEmblem) score += 1;
  if (m.gender && m.gender !== 'UNKNOWN') score += 2;
  if (m.kickoffTimestamp) score += 1;
  return score;
}
