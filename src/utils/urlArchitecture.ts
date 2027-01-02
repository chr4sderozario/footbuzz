/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Centralized FootBuzz Public URL & Slug Architecture
 * Pure TypeScript module — safe in both browser client and Node/Express server.
 *
 * Official production domain: https://www.footbuzz.in
 * Conventions:
 *   /matches/{home-team}-vs-{away-team}-{date}
 *   /teams/{team-name}
 *   /players/{player-name}
 *   /competitions/{competition-name}
 *   /standings/{competition-name}
 *   /news/{article-slug}
 *
 * Internal provider identifiers (such as ESPN IDs) are preserved exclusively for
 * internal API retrieval and NEVER exposed in public URLs or share links.
 */

import type { Match, Team, Player, Competition, FootballNewsItem } from '../types/football.js';

export const OFFICIAL_PUBLIC_DOMAIN = 'https://www.footbuzz.in';
export const OFFICIAL_PUBLIC_HOST = 'www.footbuzz.in';

export type PublicEntityType = 'match' | 'team' | 'player' | 'competition' | 'standings' | 'news';

export interface ParsedFootBuzzRoute {
  kind:
    | 'matches-entity'
    | 'teams-entity'
    | 'players-entity'
    | 'competitions-entity'
    | 'standings-entity'
    | 'news-entity'
    | 'legacy-match'
    | 'legacy-team'
    | 'legacy-player'
    | 'legacy-competition'
    | 'legacy-standings'
    | 'unknown';
  slug: string;
  isLegacy: boolean;
}

/**
 * Normalizes any text into a clean, lowercase, hyphen-separated ASCII slug.
 */
export function toSlug(input: string, maxLength = 72): string {
  if (!input) return '';
  const cleaned = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // strip diacritics
    .replace(/['’`]/g, '')
    .replace(/&/g, ' and ')
    .replace(/ß/g, 'ss')
    .replace(/ø/gi, 'o')
    .replace(/æ/gi, 'ae')
    .replace(/đ/gi, 'd')
    .replace(/ł/gi, 'l')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');

  if (!cleaned) return '';
  if (cleaned.length <= maxLength) return cleaned;
  const cut = cleaned.slice(0, maxLength);
  const lastDash = cut.lastIndexOf('-');
  return (lastDash > Math.floor(maxLength * 0.5) ? cut.slice(0, lastDash) : cut).replace(/-+$/, '');
}

/**
 * Produces a deterministic, provider-free FootBuzz short disambiguation code.
 * Never embeds raw provider prefixes like "espn-" or numeric upstream IDs.
 */
export function createFootBuzzShortId(internalId: string): string {
  const input = String(internalId || 'fb').trim().toLowerCase();
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const token = (hash >>> 0).toString(36).padStart(6, '0').slice(-6);
  return `fb${token}`;
}

/**
 * Validates and extracts a clean YYYY-MM-DD fixture date.
 */
export function normalizeFixtureDate(dateInput?: string): string {
  if (!dateInput) return '';
  const raw = String(dateInput).trim();
  const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`;
  const compactMatch = raw.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (compactMatch) return `${compactMatch[1]}-${compactMatch[2]}-${compactMatch[3]}`;
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().split('T')[0];
  }
  return '';
}

/**
 * Checks whether a slug contains a leaked provider prefix or raw upstream format.
 */
export function containsProviderLeak(pathOrSlug: string): boolean {
  const s = (pathOrSlug || '').toLowerCase();
  return (
    /\bespn[-_]/i.test(s) ||
    /\bfd[-_]\d+/i.test(s) ||
    /\b(ais-dev-|ais-pre-|localhost|127\.0\.0\.1)/i.test(s) ||
    /\/(match|team|player|league)\/espn-/i.test(s)
  );
}

/**
 * Generates canonical slug for a match:
 *   {home-team}-vs-{away-team}-{YYYY-MM-DD}
 * Optionally appends a stable FootBuzz identifier when disambiguating collisions.
 */
export function buildMatchSlug(
  input: {
    homeTeamName: string;
    awayTeamName: string;
    date?: string;
    internalId?: string;
    disambiguate?: boolean;
  }
): string {
  const home = toSlug(input.homeTeamName || 'home', 32) || 'home';
  const away = toSlug(input.awayTeamName || 'away', 32) || 'away';
  const date = normalizeFixtureDate(input.date);
  const base = date ? `${home}-vs-${away}-${date}` : `${home}-vs-${away}`;
  if (input.disambiguate && input.internalId) {
    return `${base}-${createFootBuzzShortId(input.internalId)}`;
  }
  return base;
}

export function buildMatchSlugFromMatch(match: Match, disambiguate = false): string {
  return buildMatchSlug({
    homeTeamName: match.homeTeam?.name || match.homeTeam?.shortName || 'home',
    awayTeamName: match.awayTeam?.name || match.awayTeam?.shortName || 'away',
    date: match.date,
    internalId: match.id || match.providerMatchId,
    disambiguate,
  });
}

export function buildTeamSlug(teamName: string, internalId?: string, disambiguate = false): string {
  const base = toSlug(teamName || 'club', 56) || 'club';
  if (disambiguate && internalId) {
    return `${base}-${createFootBuzzShortId(internalId)}`;
  }
  return base;
}

export function buildPlayerSlug(playerName: string, internalId?: string, disambiguate = false): string {
  const base = toSlug(playerName || 'player', 56) || 'player';
  if (disambiguate && internalId) {
    return `${base}-${createFootBuzzShortId(internalId)}`;
  }
  return base;
}

/**
 * Canonical competition slug table mapping internal IDs & provider slugs
 * to clean, permanent, human-readable FootBuzz slugs.
 */
export const CANONICAL_COMPETITION_SLUGS: Array<{
  slug: string;
  name: string;
  internalIds: string[];
  providerSlugs: string[];
}> = [
  { slug: 'premier-league', name: 'Premier League', internalIds: ['comp-pl'], providerSlugs: ['eng.1'] },
  { slug: 'la-liga', name: 'La Liga', internalIds: ['comp-laliga'], providerSlugs: ['esp.1'] },
  { slug: 'serie-a', name: 'Serie A', internalIds: ['comp-seriea'], providerSlugs: ['ita.1'] },
  { slug: 'bundesliga', name: 'Bundesliga', internalIds: ['comp-bundesliga'], providerSlugs: ['ger.1'] },
  { slug: 'ligue-1', name: 'Ligue 1', internalIds: ['comp-ligue1'], providerSlugs: ['fra.1'] },
  { slug: 'uefa-champions-league', name: 'UEFA Champions League', internalIds: ['comp-ucl'], providerSlugs: ['uefa.champions'] },
  { slug: 'uefa-europa-league', name: 'UEFA Europa League', internalIds: ['comp-uel'], providerSlugs: ['uefa.europa'] },
  { slug: 'uefa-conference-league', name: 'UEFA Conference League', internalIds: ['comp-uecl'], providerSlugs: ['uefa.europa.conf'] },
  { slug: 'indian-super-league', name: 'Indian Super League', internalIds: ['comp-isl'], providerSlugs: ['ind.1'] },
  { slug: 'fa-cup', name: 'FA Cup', internalIds: ['comp-facup'], providerSlugs: ['eng.fa'] },
  { slug: 'efl-cup', name: 'EFL Cup', internalIds: ['comp-carabao'], providerSlugs: ['eng.league_cup'] },
  { slug: 'copa-del-rey', name: 'Copa del Rey', internalIds: ['comp-cdr'], providerSlugs: ['esp.copa_del_rey'] },
  { slug: 'coppa-italia', name: 'Coppa Italia', internalIds: ['comp-coppa'], providerSlugs: ['ita.coppa_italia'] },
  { slug: 'dfb-pokal', name: 'DFB-Pokal', internalIds: ['comp-dfb'], providerSlugs: ['ger.dfb_pokal'] },
  { slug: 'fifa-world-cup', name: 'FIFA World Cup', internalIds: ['comp-fifa-worldcup'], providerSlugs: ['fifa.world'] },
  { slug: 'uefa-euro', name: 'UEFA European Championship', internalIds: ['comp-euro'], providerSlugs: ['uefa.euro'] },
  { slug: 'copa-america', name: 'Copa América', internalIds: ['comp-copa-america'], providerSlugs: ['conmebol.america'] },
  { slug: 'afc-asian-cup', name: 'AFC Asian Cup', internalIds: ['comp-afc-asian-cup'], providerSlugs: ['afc.asian.cup'] },
  { slug: 'copa-libertadores', name: 'Copa Libertadores', internalIds: ['comp-libertadores'], providerSlugs: ['conmebol.libertadores'] },
  { slug: 'major-league-soccer', name: 'Major League Soccer', internalIds: ['comp-mls'], providerSlugs: ['usa.1'] },
  { slug: 'saudi-pro-league', name: 'Saudi Pro League', internalIds: ['comp-spl'], providerSlugs: ['ksa.1'] },
  { slug: 'eredivisie', name: 'Eredivisie', internalIds: ['comp-eredivisie'], providerSlugs: ['ned.1'] },
  { slug: 'primeira-liga', name: 'Primeira Liga', internalIds: ['comp-primeira'], providerSlugs: ['por.1'] },
  { slug: 'scottish-premiership', name: 'Scottish Premiership', internalIds: ['comp-scottish'], providerSlugs: ['sco.1'] },
  { slug: 'womens-super-league', name: "Women's Super League", internalIds: ['comp-wsl'], providerSlugs: ['eng.w.1'] },
  { slug: 'liga-f', name: 'Liga F', internalIds: ['comp-ligaf'], providerSlugs: ['esp.w.1'] },
  { slug: 'nwsl', name: 'NWSL', internalIds: ['comp-nwsl'], providerSlugs: ['usa.nwsl'] },
  { slug: 'uefa-womens-champions-league', name: "UEFA Women's Champions League", internalIds: ['comp-uwcl'], providerSlugs: ['uefa.wchampions'] },
  { slug: 'fifa-womens-world-cup', name: "FIFA Women's World Cup", internalIds: ['comp-fwwc'], providerSlugs: ['fifa.wwc'] },
  { slug: 'indian-womens-league', name: "Indian Women's League", internalIds: ['comp-iwl'], providerSlugs: ['ind.w.1'] },
  { slug: 'i-league', name: 'I-League', internalIds: ['comp-ileague'], providerSlugs: ['ind.2'] },
  { slug: 'durand-cup', name: 'Durand Cup', internalIds: ['comp-durand'], providerSlugs: ['ind.durand'] },
  { slug: 'brasileirao', name: 'Campeonato Brasileiro Série A', internalIds: ['comp-brasileirao'], providerSlugs: ['bra.1'] },
  { slug: 'liga-mx', name: 'Liga MX', internalIds: ['comp-ligamx'], providerSlugs: ['mex.1'] },
  { slug: 'j1-league', name: 'J1 League', internalIds: ['comp-j1'], providerSlugs: ['jpn.1'] },
  { slug: 'super-lig', name: 'Süper Lig', internalIds: ['comp-superlig'], providerSlugs: ['tur.1'] },
];

export function buildCompetitionSlug(nameOrId: string, internalId?: string): string {
  const candidates = [nameOrId, internalId].filter(Boolean).map((v) => String(v).toLowerCase().trim());
  for (const entry of CANONICAL_COMPETITION_SLUGS) {
    if (
      candidates.includes(entry.slug) ||
      candidates.some((c) => entry.internalIds.includes(c)) ||
      candidates.some((c) => entry.providerSlugs.includes(c))
    ) {
      return entry.slug;
    }
  }
  const cleanName = String(nameOrId || internalId || 'competition')
    .replace(/^(comp-|league-)/i, '')
    .trim();
  return toSlug(cleanName, 56) || 'competition';
}

export function resolveCompetitionRecordBySlugOrId(input: string): {
  slug: string;
  name: string;
  internalId?: string;
  providerSlug?: string;
} | null {
  const key = decodeURIComponent(String(input || '')).toLowerCase().trim();
  if (!key) return null;
  for (const entry of CANONICAL_COMPETITION_SLUGS) {
    if (
      entry.slug === key ||
      entry.internalIds.includes(key) ||
      entry.providerSlugs.includes(key) ||
      toSlug(entry.name) === key
    ) {
      return {
        slug: entry.slug,
        name: entry.name,
        internalId: entry.internalIds[0],
        providerSlug: entry.providerSlugs[0],
      };
    }
  }
  return null;
}

export function buildNewsSlug(article: Pick<FootballNewsItem, 'id' | 'headline'>, disambiguate = false): string {
  const base = toSlug(article.headline || 'football-news', 68) || 'football-news';
  if (disambiguate && article.id) {
    return `${base}-${createFootBuzzShortId(article.id)}`;
  }
  return base;
}

// =========================================================================
// PUBLIC PATH & CANONICAL URL BUILDERS
// =========================================================================

export function getMatchPath(matchOrSlug: Match | string, disambiguate = false): string {
  const slug =
    typeof matchOrSlug === 'string'
      ? matchOrSlug.replace(/^\/?(matches|match)\//i, '').replace(/\/+$/, '')
      : buildMatchSlugFromMatch(matchOrSlug, disambiguate);
  return `/matches/${encodeURIComponent(slug)}`;
}

export function getTeamPath(
  teamOrSlug: (Pick<Team, 'id' | 'name'> & { shortName?: string }) | string,
  disambiguate = false
): string {
  const slug =
    typeof teamOrSlug === 'string'
      ? teamOrSlug.replace(/^\/?(teams|team)\//i, '').replace(/\/+$/, '')
      : buildTeamSlug(teamOrSlug.shortName || teamOrSlug.name, teamOrSlug.id, disambiguate);
  return `/teams/${encodeURIComponent(slug)}`;
}

export function getPlayerPath(playerOrSlug: Pick<Player, 'id' | 'name'> | string, disambiguate = false): string {
  const slug =
    typeof playerOrSlug === 'string'
      ? playerOrSlug.replace(/^\/?(players|player)\//i, '').replace(/\/+$/, '')
      : buildPlayerSlug(playerOrSlug.name, playerOrSlug.id, disambiguate);
  return `/players/${encodeURIComponent(slug)}`;
}

export function getCompetitionPath(compOrId: Pick<Competition, 'id' | 'name'> | string): string {
  const slug =
    typeof compOrId === 'string'
      ? buildCompetitionSlug(compOrId)
      : buildCompetitionSlug(compOrId.name, compOrId.id);
  return `/competitions/${encodeURIComponent(slug)}`;
}

export function getStandingsPath(compOrId: Pick<Competition, 'id' | 'name'> | string): string {
  const slug =
    typeof compOrId === 'string'
      ? buildCompetitionSlug(compOrId)
      : buildCompetitionSlug(compOrId.name, compOrId.id);
  return `/standings/${encodeURIComponent(slug)}`;
}

export function getNewsArticlePath(articleOrSlug: Pick<FootballNewsItem, 'id' | 'headline'> | string): string {
  const slug =
    typeof articleOrSlug === 'string'
      ? toSlug(articleOrSlug.replace(/^\/?news\//i, '').replace(/\/+$/, ''), 76)
      : buildNewsSlug(articleOrSlug);
  return `/news/${encodeURIComponent(slug || 'latest')}`;
}

/**
 * Always returns an official production URL under https://www.footbuzz.in.
 * NEVER exposes development preview domains, localhost, or ephemeral hostnames.
 */
export function buildCanonicalUrl(pathname: string): string {
  const cleanPath = pathname.startsWith('/') ? pathname : `/${pathname}`;
  const normalized = cleanPath === '/' ? '/' : cleanPath.replace(/\/+$/, '');
  return `${OFFICIAL_PUBLIC_DOMAIN}${normalized}`;
}

export function getCanonicalMatchUrl(matchOrSlug: Match | string, disambiguate = false): string {
  return buildCanonicalUrl(getMatchPath(matchOrSlug, disambiguate));
}

export function getCanonicalTeamUrl(
  teamOrSlug: (Pick<Team, 'id' | 'name'> & { shortName?: string }) | string,
  disambiguate = false
): string {
  return buildCanonicalUrl(getTeamPath(teamOrSlug, disambiguate));
}

export function getCanonicalPlayerUrl(playerOrSlug: Pick<Player, 'id' | 'name'> | string, disambiguate = false): string {
  return buildCanonicalUrl(getPlayerPath(playerOrSlug, disambiguate));
}

export function getCanonicalCompetitionUrl(compOrId: Pick<Competition, 'id' | 'name'> | string): string {
  return buildCanonicalUrl(getCompetitionPath(compOrId));
}

export function getCanonicalStandingsUrl(compOrId: Pick<Competition, 'id' | 'name'> | string): string {
  return buildCanonicalUrl(getStandingsPath(compOrId));
}

export function getCanonicalNewsUrl(articleOrSlug: Pick<FootballNewsItem, 'id' | 'headline'> | string): string {
  return buildCanonicalUrl(getNewsArticlePath(articleOrSlug));
}

/**
 * Parses both canonical new URLs and legacy URLs so bookmarks & old shared links
 * seamlessly redirect to canonical destinations.
 */
export function parseFootBuzzPathname(pathname: string): ParsedFootBuzzRoute | null {
  const clean = (pathname || '/').replace(/\/+$/, '') || '/';

  // New canonical routes
  const matchesNew = clean.match(/^\/matches\/([^/]+)$/i);
  if (matchesNew) return { kind: 'matches-entity', slug: decodeURIComponent(matchesNew[1]), isLegacy: false };

  const teamsNew = clean.match(/^\/teams\/([^/]+)$/i);
  if (teamsNew) return { kind: 'teams-entity', slug: decodeURIComponent(teamsNew[1]), isLegacy: false };

  const playersNew = clean.match(/^\/players\/([^/]+)$/i);
  if (playersNew) return { kind: 'players-entity', slug: decodeURIComponent(playersNew[1]), isLegacy: false };

  const compNew = clean.match(/^\/competitions\/([^/]+)$/i);
  if (compNew) return { kind: 'competitions-entity', slug: decodeURIComponent(compNew[1]), isLegacy: false };

  const standingsNew = clean.match(/^\/standings\/([^/]+)$/i);
  if (standingsNew) return { kind: 'standings-entity', slug: decodeURIComponent(standingsNew[1]), isLegacy: false };

  const newsNew = clean.match(/^\/news\/([^/]+)$/i);
  if (newsNew) return { kind: 'news-entity', slug: decodeURIComponent(newsNew[1]), isLegacy: false };

  // Legacy routes (redirect 301 on server, replaceState in SPA)
  const matchLegacy = clean.match(/^\/match\/([^/]+)$/i);
  if (matchLegacy) return { kind: 'legacy-match', slug: decodeURIComponent(matchLegacy[1]), isLegacy: true };

  const teamLegacy = clean.match(/^\/team\/([^/]+)$/i);
  if (teamLegacy) return { kind: 'legacy-team', slug: decodeURIComponent(teamLegacy[1]), isLegacy: true };

  const playerLegacy = clean.match(/^\/player\/([^/]+)$/i);
  if (playerLegacy) return { kind: 'legacy-player', slug: decodeURIComponent(playerLegacy[1]), isLegacy: true };

  const leagueStandingsLegacy = clean.match(/^\/(?:league|competition)\/([^/]+)\/standings$/i);
  if (leagueStandingsLegacy) {
    return { kind: 'legacy-standings', slug: decodeURIComponent(leagueStandingsLegacy[1]), isLegacy: true };
  }

  const leagueLegacy = clean.match(/^\/(?:league|competition)\/([^/]+)$/i);
  if (leagueLegacy) return { kind: 'legacy-competition', slug: decodeURIComponent(leagueLegacy[1]), isLegacy: true };

  return null;
}

/**
 * Generates clean, readable, provider-free social graphic filename.
 * Example: footbuzz-real-madrid-vs-juventus-2025-10-22.png
 */
export function buildShareGraphicFilename(
  match: Pick<Match, 'homeTeam' | 'awayTeam' | 'date'>,
  format: 'png' | 'webp' = 'png',
  sizeKey?: 'ultra-portrait' | 'portrait' | 'story' | 'square' | 'landscape' | 'og'
): string {
  const base = buildMatchSlug({
    homeTeamName: match.homeTeam?.name || match.homeTeam?.shortName || 'home',
    awayTeamName: match.awayTeam?.name || match.awayTeam?.shortName || 'away',
    date: match.date,
  });
  const suffix =
    !sizeKey || sizeKey === 'ultra-portrait'
      ? ''
      : `-${sizeKey}`;
  return `footbuzz-${base}${suffix}.${format}`;
}

/**
 * Parses a match slug back into team hints + optional date for resilient historical lookup
 * even on cold server restarts.
 */
export function parseMatchSlugHints(slug: string): {
  homeHint: string;
  awayHint: string;
  date?: string;
  shortId?: string;
} | null {
  const clean = decodeURIComponent(slug || '').toLowerCase().trim();
  const shortMatch = clean.match(/-(fb[a-z0-9]{6})$/);
  const shortId = shortMatch ? shortMatch[1] : undefined;
  const withoutShort = shortMatch ? clean.slice(0, -shortMatch[0].length) : clean;

  const dateMatch = withoutShort.match(/-(\d{4}-\d{2}-\d{2})$/);
  const date = dateMatch ? dateMatch[1] : undefined;
  const withoutDate = dateMatch ? withoutShort.slice(0, -dateMatch[0].length) : withoutShort;

  const vsIdx = withoutDate.indexOf('-vs-');
  if (vsIdx <= 0) return null;
  const homeHint = withoutDate.slice(0, vsIdx).replace(/-/g, ' ').trim();
  const awayHint = withoutDate.slice(vsIdx + 4).replace(/-/g, ' ').trim();
  if (!homeHint || !awayHint) return null;
  return { homeHint, awayHint, date, shortId };
}
