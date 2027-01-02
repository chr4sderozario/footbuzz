/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz Universal Intelligent Multi-Entity Football Search Service
 *
 * Orchestrates fast, cached, timeout-safe parallel searches across:
 * 1. Verified historical match archives (HISTORICAL_VERIFIED_MATCHES)
 * 2. Live & date-based ESPN scoreboard feeds (timezone-aware)
 * 3. ESPN team schedules for matchups, rivalries & single-team queries
 * 4. Verified club, national & women's team registries (TEAMS_DATA + WOMENS_TOP_TEAMS)
 * 5. Verified player registries + ESPN player search (PLAYERS_DATA + WOMENS_SUPERSTARS)
 * 6. Verified competitions & leagues (COMPETITIONS_DATA + WOMENS_LEAGUES + OFFICIAL_PROVIDER_COMPETITIONS)
 * 7. Verified football news (fetchVerifiedFootballNews)
 * 8. Verified league standings (WSL_STANDINGS_2026 + IWL_STANDINGS_2026)
 *
 * Never fabricates matches, scores, players, standings, or historical results.
 */

import type { Competition, FootballNewsItem, Match, Player, Team } from '../types/football.js';
import type {
  NormalizedSearchItem,
  ParsedFootballQuery,
  SearchEntityRef,
  SearchStandingResult,
  UniversalSearchResponse,
} from '../types/search.js';
import { HISTORICAL_VERIFIED_MATCHES } from '../data/historicalMatches.js';
import { TEAMS_DATA } from '../data/teams.js';
import { PLAYERS_DATA } from '../data/players.js';
import { COMPETITIONS_DATA } from '../data/competitions.js';
import {
  IWL_STANDINGS_2026,
  WOMENS_LEAGUES,
  WOMENS_SUPERSTARS,
  WOMENS_TOP_TEAMS,
  WSL_STANDINGS_2026,
} from '../data/womensFootball.js';
import { OFFICIAL_PROVIDER_COMPETITIONS } from '../services/espnCompetitionService.js';
import { fetchLeagueStandingsAndLeaders, resolveEspnLeagueSlug } from './standingsService.js';
import { deduplicateMatches, reclassifyMatch } from '../utils/footballClassification.js';
import {
  SEARCH_TEAM_REGISTRY,
  filterLocalCatalog,
  getLocalDateString,
  isExactMatchup,
  matchInvolvesTeam,
  normalizeStrictKey,
  parseFootballQuery,
  rankAndFilterMatches,
  resolveTeamFromPhrase,
  scoreLocalTextMatch,
  splitMatchupQuery,
} from '../utils/footballSearchEngine.js';
import {
  fetchEspnEventSummary,
  fetchEspnMultiLeagueMatches,
  fetchEspnTeamSchedule,
  isValidEspnMatch,
  searchEspnPlayers,
  searchEspnTeams,
} from './espnService.js';
import { fetchVerifiedFootballNews } from './newsService.js';
import {
  getCompetitionPath,
  getMatchPath,
  getPlayerPath,
  getStandingsPath,
  getTeamPath,
} from '../utils/urlArchitecture.js';
import { slugRegistry } from './slugRegistry.js';

export interface UniversalSearchOptions {
  timezone?: string;
  category?: string;
  status?: string;
  page?: number;
  limit?: number;
  skipExternal?: boolean;
}

// =========================================================================
// IN-MEMORY TTL CACHE (fast repeated searches & rate-limit protection)
// =========================================================================

interface CacheEntry {
  expiresAt: number;
  response: UniversalSearchResponse;
}

const searchCache = new Map<string, CacheEntry>();
const MAX_CACHE_ENTRIES = 200;

function getCache(key: string): UniversalSearchResponse | null {
  const entry = searchCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    searchCache.delete(key);
    return null;
  }
  return entry.response;
}

function setCache(key: string, response: UniversalSearchResponse, ttlMs: number): void {
  if (searchCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = searchCache.keys().next().value;
    if (oldestKey) searchCache.delete(oldestKey);
  }
  searchCache.set(key, { expiresAt: Date.now() + ttlMs, response });
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise<T>((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch(() => {
        clearTimeout(timer);
        resolve(fallback);
      });
  });
}

// =========================================================================
// NORMALIZED LOCAL CATALOG ADAPTERS (MEN + WOMEN KEPT DISTINCT)
// =========================================================================

function buildAllTeamsCatalog(): Team[] {
  const womensAsTeams: Team[] = WOMENS_TOP_TEAMS.map((wt) => ({
    id: wt.id,
    name: wt.name,
    shortName: wt.shortName,
    code: wt.shortName.slice(0, 3).toUpperCase(),
    country: wt.country.replace(/[\u{1F1E6}-\u{1F1FF}]/gu, '').trim(),
    countryCode: '',
    city: '',
    founded: 0,
    stadium: wt.stadium,
    capacity: wt.capacity,
    manager: wt.manager,
    primaryColor: wt.primaryColor,
    secondaryColor: '#0B172A',
    crestUrl: wt.crestUrl,
    leagueId: wt.league.toLowerCase().includes('iwl')
      ? 'ind.w.1'
      : wt.league.toLowerCase().includes('nwsl')
      ? 'usa.nwsl'
      : wt.league.toLowerCase().includes('liga f')
      ? 'esp.w.1'
      : 'eng.w.1',
    leagueName: wt.league,
    form: [],
    trophies: [],
    stats: {
      matchesPlayed: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      cleanSheets: 0,
      possessionAvg: 0,
      passAccuracyAvg: 0,
    },
    squadPlayerIds: [],
  }));

  // Ensure registry-only clubs like East Bengal FC appear as searchable Team entities
  const existingIds = new Set<string>([...TEAMS_DATA.map((t) => t.id), ...womensAsTeams.map((t) => t.id)]);
  const extraTeams: Team[] = SEARCH_TEAM_REGISTRY.filter((e) => !existingIds.has(e.id) && e.gender === 'MEN').map(
    (e) => ({
      id: e.id,
      name: e.name,
      shortName: e.shortName || e.name,
      code: e.code || e.name.slice(0, 3).toUpperCase(),
      country: e.country || '',
      countryCode: '',
      city: '',
      founded: 0,
      stadium: '',
      capacity: 0,
      manager: '',
      primaryColor: '#008F72',
      secondaryColor: '#0B172A',
      crestUrl: e.crestUrl || '',
      leagueId: e.country === 'India' ? 'comp-isl' : e.country === 'Spain' ? 'comp-laliga' : e.country === 'England' ? 'comp-pl' : '',
      leagueName: e.isNational ? 'International' : e.country || 'Football Club',
      form: [],
      trophies: [],
      stats: {
        matchesPlayed: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        cleanSheets: 0,
        possessionAvg: 0,
        passAccuracyAvg: 0,
      },
      squadPlayerIds: [],
    })
  );

  return [...TEAMS_DATA, ...extraTeams, ...womensAsTeams];
}

function buildAllPlayersCatalog(): Player[] {
  const womensAsPlayers: Player[] = WOMENS_SUPERSTARS.map((wp) => ({
    id: wp.id,
    name: wp.name,
    shortName: wp.name,
    currentTeamId: `wteam-${wp.club.toLowerCase().replace(/[^a-z0-9]+/g, '')}`,
    currentTeamName: wp.club,
    nationality: (wp.country || '').replace(/[\u{1F1E6}-\u{1F1FF}]/gu, '').trim(),
    position: wp.position,
    number: wp.shirtNumber || 0,
    shirtNumber: wp.shirtNumber || 0,
    age: 0,
    height: '',
    preferredFoot: 'Right',
    photoUrl: wp.photoUrl || '',
    seasonStats: {
      appearances: 0,
      goals: 0,
      assists: 0,
      minutesPlayed: 0,
      yellowCards: 0,
      redCards: 0,
      avgRating: 0,
      xG: 0,
      xA: 0,
      passAccuracy: 0,
    },
    careerHistory: [],
  }));

  return [...PLAYERS_DATA, ...womensAsPlayers];
}

function buildAllCompetitionsCatalog(): Competition[] {
  const seen = new Set<string>(COMPETITIONS_DATA.map((c) => c.id));
  const womensAsComps: Competition[] = WOMENS_LEAGUES.filter((wl) => !seen.has(wl.id)).map((wl) => {
    seen.add(wl.id);
    return {
      id: wl.id,
      name: wl.name,
      shortName: wl.shortName,
      code: wl.shortName.slice(0, 4).toUpperCase(),
      category: 'league',
      country: wl.country,
      countryCode: '',
      founded: 0,
      trophyName: '',
      emblem: wl.logoUrl,
      primaryColor: '#008F72',
      season: wl.season,
      teamsCount: 0,
      historySummary: '',
      allTimeChampions: [],
      gender: 'WOMEN',
    };
  });

  const extraOfficial: Competition[] = OFFICIAL_PROVIDER_COMPETITIONS.filter(
    (oc) => !seen.has(oc.id) && !seen.has(oc.slug)
  ).map((oc) => {
    seen.add(oc.id);
    return {
      id: oc.id,
      name: oc.name,
      shortName: oc.shortName,
      code: oc.shortName.slice(0, 4).toUpperCase(),
      category: oc.category,
      country: oc.country,
      countryCode: '',
      founded: 0,
      trophyName: '',
      emblem: oc.logoUrl || '',
      primaryColor: '#008F72',
      season: oc.seasonDisplay || '',
      teamsCount: 0,
      historySummary: '',
      allTimeChampions: [],
      gender: oc.gender === 'Women' ? 'WOMEN' : 'MEN',
    };
  });

  return [...COMPETITIONS_DATA, ...womensAsComps, ...extraOfficial];
}

const ALL_TEAMS_CATALOG = buildAllTeamsCatalog();
const ALL_PLAYERS_CATALOG = buildAllPlayersCatalog();
const ALL_COMPETITIONS_CATALOG = buildAllCompetitionsCatalog();

function resolveStandingsForQuery(parsed: ParsedFootballQuery): SearchStandingResult[] {
  if (!parsed.wantsStandings && parsed.intent !== 'standings') return [];
  const results: SearchStandingResult[] = [];
  const q = normalizeStrictKey(parsed.rawQuery);

  if (
    parsed.matchedCompetition?.id === 'eng.w.1' ||
    /\bwsl\b|women.*super.*league/.test(q)
  ) {
    results.push({
      id: 'standings-wsl',
      competitionId: 'eng.w.1',
      competitionName: "Barclays Women's Super League",
      season: '2026',
      gender: 'WOMEN',
      sourceNote: 'FootBuzz Women’s Football Registry',
      rows: WSL_STANDINGS_2026,
      destinationUrl: '/womens-football',
    });
  }

  if (
    parsed.matchedCompetition?.id === 'ind.w.1' ||
    /\biwl\b|indian.*women/.test(q)
  ) {
    results.push({
      id: 'standings-iwl',
      competitionId: 'ind.w.1',
      competitionName: "Indian Women's League (IWL)",
      season: '2026',
      gender: 'WOMEN',
      sourceNote: 'FootBuzz Women’s Football Registry',
      rows: IWL_STANDINGS_2026,
      destinationUrl: '/womens-football',
    });
  }

  // For men's leagues where we have verified partial club rows in TEAMS_DATA, link honestly to the competition hub
  // without inventing missing teams or fake points tables.
  if (parsed.matchedCompetition && parsed.matchedCompetition.gender !== 'WOMEN' && results.length === 0) {
    results.push({
      id: `standings-${parsed.matchedCompetition.id}`,
      competitionId: parsed.matchedCompetition.id,
      competitionName: parsed.matchedCompetition.name,
      season: parsed.season || String(parsed.year || new Date().getFullYear()),
      gender: 'MEN',
      sourceNote: 'Live standings table is available on the competition hub; partial rows are not fabricated in search.',
      rows: [],
      destinationUrl: getStandingsPath(parsed.matchedCompetition.name || parsed.matchedCompetition.id),
    });
  }

  return results;
}

function isTeamRecordWomen(t: Team): boolean {
  return (
    t.id.startsWith('wteam-') ||
    /\b(women|woman|femeni|feminin|wsl|iwl|nwsl|uwcl|liga f)\b/i.test(`${t.name} ${t.leagueName || ''}`)
  );
}

// =========================================================================
// MAIN UNIVERSAL SEARCH ORCHESTRATOR
// =========================================================================

export async function runUniversalSearch(
  rawQuery: string,
  options: UniversalSearchOptions = {}
): Promise<UniversalSearchResponse> {
  const startedAt = Date.now();
  const query = (rawQuery || '').trim();
  const tz = options.timezone || 'UTC';
  const page = Math.max(1, Number(options.page) || 1);
  const limit = Math.min(50, Math.max(5, Number(options.limit) || 24));
  const parsed = parseFootballQuery(query, tz);

  if (parsed.isInvalid) {
    return {
      query,
      normalizedQuery: parsed.normalizedQuery,
      parsedIntent: parsed,
      matches: [],
      relatedMatches: [],
      teams: [],
      players: [],
      competitions: [],
      news: [],
      standings: [],
      rivalries: [],
      disambiguation: [],
      items: [],
      counts: { all: 0, matches: 0, teams: 0, players: 0, competitions: 0, news: 0, standings: 0 },
      notice: query
        ? 'Please enter a club name, player, competition, rivalry, or matchup (for example: "Real Madrid vs Barcelona").'
        : undefined,
      errorType: query ? 'invalid_query' : 'none',
      timingMs: Date.now() - startedAt,
      cached: false,
      source: 'local',
    };
  }

  // Optional explicit UI filter overrides
  if (options.category === 'WOMEN') parsed.genderScope = 'WOMEN';
  else if (options.category === 'MEN') parsed.genderScope = 'MEN';
  else if (options.category === 'YOUTH') parsed.genderScope = 'YOUTH';
  if (options.status === 'LIVE' || options.status === 'SCHEDULED' || options.status === 'FINISHED') {
    parsed.statusFilter = options.status;
  }

  const cacheKey = `${parsed.normalizedQuery}|${tz}|${parsed.genderScope}|${parsed.statusFilter || ''}|${options.skipExternal ? 'local' : 'full'}`;
  const cachedResp = getCache(cacheKey);
  if (cachedResp) {
    return {
      ...cachedResp,
      timingMs: Date.now() - startedAt,
      cached: true,
    };
  }

  let providerUnavailable = false;
  let notice: string | undefined;
  const candidateMatches: Match[] = [...HISTORICAL_VERIFIED_MATCHES.map((m) => reclassifyMatch(m))];
  const matchedTeamsMap = new Map<string, Team>();
  const matchedPlayersMap = new Map<string, Player>();
  const matchedCompsMap = new Map<string, Competition>();
  let newsArticles: FootballNewsItem[] = [];

  // Special coverage note for Durand Cup (honest limitation)
  if (parsed.normalizedQuery.includes('durand')) {
    notice =
      'Durand Cup is an Indian domestic tournament not currently syndicated in ESPN soccer telemetry feeds. Showing available verified Indian football fixtures and clubs.';
  }

  // 1. Direct numeric ESPN Event ID lookup
  const eventIdMatch = query.match(/^\s*(\d{6,10})\s*$/);
  if (eventIdMatch && !options.skipExternal) {
    const direct = await withTimeout(fetchEspnEventSummary(eventIdMatch[1]), 4000, null);
    if (direct && isValidEspnMatch(direct)) {
      candidateMatches.push(reclassifyMatch(direct));
    }
  }

  // 2. Filter local verified catalogs immediately (Men's / Women's kept distinct!)
  const genderFilteredTeams = ALL_TEAMS_CATALOG.filter((t) => {
    const isW = isTeamRecordWomen(t);
    if (parsed.genderScope === 'WOMEN') return isW;
    if (parsed.genderScope === 'MEN') return !isW;
    return true;
  });

  const localHits = filterLocalCatalog(parsed, genderFilteredTeams, ALL_PLAYERS_CATALOG, ALL_COMPETITIONS_CATALOG);
  for (const t of localHits.teams) matchedTeamsMap.set(t.id, t);
  for (const p of localHits.players) matchedPlayersMap.set(p.id, p);
  for (const c of localHits.competitions) matchedCompsMap.set(c.id, c);

  // Guarantee resolved teamA/teamB and matchedCompetition are included in entity tabs
  for (const ref of [parsed.teamA, parsed.teamB].filter(Boolean) as SearchEntityRef[]) {
    if (!matchedTeamsMap.has(ref.id)) {
      const fromCat = ALL_TEAMS_CATALOG.find((t) => t.id === ref.id);
      if (fromCat) {
        matchedTeamsMap.set(fromCat.id, fromCat);
      } else {
        matchedTeamsMap.set(ref.id, {
          id: ref.id,
          name: ref.name,
          shortName: ref.shortName || ref.name,
          code: ref.code || ref.name.slice(0, 3).toUpperCase(),
          country: ref.country || '',
          countryCode: '',
          city: '',
          founded: 0,
          stadium: '',
          capacity: 0,
          manager: '',
          primaryColor: '#008F72',
          secondaryColor: '#0B172A',
          crestUrl: ref.crestUrl || '',
          leagueId: '',
          leagueName: ref.isNational ? 'International' : ref.country || '',
          form: [],
          trophies: [],
          stats: {
            matchesPlayed: 0,
            wins: 0,
            draws: 0,
            losses: 0,
            goalsFor: 0,
            goalsAgainst: 0,
            cleanSheets: 0,
            possessionAvg: 0,
            passAccuracyAvg: 0,
          },
          squadPlayerIds: [],
        });
      }
    }
  }

  // 3. Parallel external provider queries (timeout-safe so 403/slowness never breaks local/archive results)
  if (!options.skipExternal) {
    const tasks: Array<Promise<void>> = [];

    // 3a. Matchup or rivalry team resolution & schedule fetch
    if (parsed.isMatchup && (parsed.teamA || parsed.teamB || splitMatchupQuery(parsed.normalizedQuery))) {
      tasks.push(
        (async () => {
          let resolvedA = parsed.teamA;
          let resolvedB = parsed.teamB;

          if (!resolvedA || !resolvedB) {
            const pair = splitMatchupQuery(parsed.normalizedQuery);
            if (pair) {
              const [aRes, bRes] = await Promise.all([
                resolvedA ? Promise.resolve([]) : withTimeout(searchEspnTeams(pair[0]), 3500, []),
                resolvedB ? Promise.resolve([]) : withTimeout(searchEspnTeams(pair[1]), 3500, []),
              ]);
              if (!resolvedA && aRes[0]) {
                resolvedA = {
                  id: aRes[0].id,
                  providerNumericId: aRes[0].numericId,
                  name: aRes[0].name,
                  shortName: aRes[0].shortName,
                  code: aRes[0].code,
                  country: aRes[0].country,
                  crestUrl: aRes[0].crestUrl,
                  gender: parsed.genderScope === 'WOMEN' ? 'WOMEN' : 'MEN',
                  aliases: [aRes[0].name.toLowerCase()],
                };
                parsed.teamA = resolvedA;
              }
              if (!resolvedB && bRes[0]) {
                resolvedB = {
                  id: bRes[0].id,
                  providerNumericId: bRes[0].numericId,
                  name: bRes[0].name,
                  shortName: bRes[0].shortName,
                  code: bRes[0].code,
                  country: bRes[0].country,
                  crestUrl: bRes[0].crestUrl,
                  gender: parsed.genderScope === 'WOMEN' ? 'WOMEN' : 'MEN',
                  aliases: [bRes[0].name.toLowerCase()],
                };
                parsed.teamB = resolvedB;
              }
            }
          }

          const numericA = resolvedA?.providerNumericId;
          const numericB = resolvedB?.providerNumericId;
          const primaryNumeric = numericA || numericB;
          if (primaryNumeric) {
            const seasons = parsed.year ? [String(parsed.year), ''] : ['', '2025', '2024'];
            const schedResults = await Promise.all(
              seasons.map((s) => withTimeout(fetchEspnTeamSchedule(primaryNumeric, s || undefined), 4000, []))
            );
            let gotAny = false;
            const addedFromPrimary: Match[] = [];
            for (const list of schedResults) {
              if (list.length > 0) gotAny = true;
              for (const m of list) {
                const rc = reclassifyMatch(m);
                addedFromPrimary.push(rc);
                candidateMatches.push(rc);
              }
            }
            // If primary returned no exact H2H matches and we also have a distinct numericB, try teamB's schedule once
            if (
              numericA &&
              numericB &&
              numericA !== numericB &&
              resolvedA &&
              resolvedB &&
              !addedFromPrimary.some((m) => isExactMatchup(m, resolvedA!, resolvedB!))
            ) {
              const fallbackSched = await withTimeout(fetchEspnTeamSchedule(numericB), 4000, []);
              if (fallbackSched.length > 0) gotAny = true;
              for (const m of fallbackSched) candidateMatches.push(reclassifyMatch(m));
            }
            if (!gotAny && candidateMatches.length === HISTORICAL_VERIFIED_MATCHES.length) {
              providerUnavailable = true;
            }
          }
        })()
      );
    } else if (parsed.teamA?.providerNumericId) {
      // 3b. Single team schedule fetch
      tasks.push(
        (async () => {
          const seasons = parsed.year ? [String(parsed.year)] : [''];
          const schedResults = await Promise.all(
            seasons.map((s) => withTimeout(fetchEspnTeamSchedule(parsed.teamA!.providerNumericId!, s || undefined), 4000, []))
          );
          for (const list of schedResults) {
            for (const m of list) candidateMatches.push(reclassifyMatch(m));
          }
        })()
      );
    }

    // 3c. Scoreboard fetch for today/tomorrow/yesterday/live/general queries
    // Skip redundant scoreboard bursts on resolved historical/two-team matchup queries!
    const targetDate = parsed.dateStr && /^\d{4}-\d{2}-\d{2}$/.test(parsed.dateStr)
      ? parsed.dateStr
      : getLocalDateString(0, tz);
    const shouldFetchScoreboard =
      !parsed.wantsHistorical &&
      !(parsed.isMatchup && parsed.teamA?.providerNumericId && parsed.teamB?.providerNumericId && !parsed.dateStr && parsed.statusFilter !== 'LIVE') &&
      parsed.intent !== 'standings' &&
      parsed.intent !== 'player';
    if (shouldFetchScoreboard) {
      tasks.push(
        (async () => {
          const board = await withTimeout(fetchEspnMultiLeagueMatches(targetDate), 4000, []);
          if (board.length === 0) providerUnavailable = true;
          for (const m of board) candidateMatches.push(reclassifyMatch(m));
        })()
      );
    }

    // 3d. ESPN team & player search when local index is sparse (NEVER skip players just because matches >= 5!)
    if (matchedTeamsMap.size === 0 && !parsed.isMatchup && parsed.intent !== 'player' && parsed.intent !== 'date_fixtures' && parsed.intent !== 'live_matches') {
      tasks.push(
        (async () => {
          const espnTeams = await withTimeout(searchEspnTeams(query), 3500, []);
          for (const et of espnTeams.slice(0, 6)) {
            if (!matchedTeamsMap.has(et.id)) {
              matchedTeamsMap.set(et.id, {
                id: et.id,
                name: et.name,
                shortName: et.shortName || et.name,
                code: et.code || et.name.slice(0, 3).toUpperCase(),
                country: et.country || '',
                countryCode: '',
                city: '',
                founded: 0,
                stadium: '',
                capacity: 0,
                manager: '',
                primaryColor: '#008F72',
                secondaryColor: '#0B172A',
                crestUrl: et.crestUrl || '',
                leagueId: '',
                leagueName: et.isNational ? 'International' : et.country || '',
                form: [],
                trophies: [],
                stats: {
                  matchesPlayed: 0,
                  wins: 0,
                  draws: 0,
                  losses: 0,
                  goalsFor: 0,
                  goalsAgainst: 0,
                  cleanSheets: 0,
                  possessionAvg: 0,
                  passAccuracyAvg: 0,
                },
                squadPlayerIds: [],
              });
            }
          }
        })()
      );
    }

    if (
      (parsed.intent === 'player' || (parsed.tokens.length <= 3 && !parsed.isMatchup && !parsed.wantsStandings)) &&
      matchedPlayersMap.size < 3
    ) {
      tasks.push(
        (async () => {
          const espnPlayers = await withTimeout(searchEspnPlayers(query), 3500, []);
          for (const ep of espnPlayers.slice(0, 6)) {
            if (!matchedPlayersMap.has(ep.id)) {
              matchedPlayersMap.set(ep.id, {
                id: ep.id,
                name: ep.name,
                shortName: ep.name,
                currentTeamId: '',
                currentTeamName: ep.currentTeamName || '',
                nationality: '',
                position: ep.position || 'Player',
                number: 0,
                shirtNumber: 0,
                age: 0,
                height: '',
                preferredFoot: 'Right',
                photoUrl: ep.photoUrl || '',
                seasonStats: {
                  appearances: 0,
                  goals: 0,
                  assists: 0,
                  minutesPlayed: 0,
                  yellowCards: 0,
                  redCards: 0,
                  avgRating: 0,
                  xG: 0,
                  xA: 0,
                  passAccuracy: 0,
                },
                careerHistory: [],
              });
            }
          }
        })()
      );
    }

    // 3e. News search in parallel
    tasks.push(
      (async () => {
        const allNews = await withTimeout(fetchVerifiedFootballNews(30), 3500, []);
        newsArticles = allNews.filter((a) => {
          const text = `${a.headline} ${a.description || ''} ${a.footballer || ''}`;
          if (parsed.wantsNews && parsed.tokens.length <= 2) return true;
          return scoreLocalTextMatch(parsed.teamA?.name || parsed.matchedPlayer?.name || query, text, [], 0) > 0;
        });
      })()
    );

    await Promise.allSettled(tasks);
  }

  // 4. Deduplicate & rank matches STRICTLY (never leaking 1-team matches into exact matchups!)
  const dedupedCandidates = deduplicateMatches(candidateMatches.filter(Boolean));
  const { exact: exactMatches, related: relatedMatches } = rankAndFilterMatches(dedupedCandidates, parsed);

  // Double safety assertion for matchup/rivalry queries
  const safeExactMatches =
    parsed.isExactPairRequired && parsed.teamA && parsed.teamB
      ? exactMatches.filter((m) => isExactMatchup(m, parsed.teamA!, parsed.teamB!))
      : exactMatches;

  const safeRelatedMatches =
    parsed.isExactPairRequired && parsed.teamA && parsed.teamB
      ? relatedMatches.filter((m) => matchInvolvesTeam(m, parsed.teamA!) || matchInvolvesTeam(m, parsed.teamB!))
      : relatedMatches;

  // Apply pagination to exact matches
  const startIdx = (page - 1) * limit;
  const pagedMatches = safeExactMatches.slice(startIdx, startIdx + limit);
  const hasMoreMatches = safeExactMatches.length > startIdx + limit;

  // 5. Standings & rivalries
  const standings = resolveStandingsForQuery(parsed);
  if (!options.skipExternal && (parsed.wantsStandings || parsed.intent === 'standings') && parsed.matchedCompetition) {
    const espnSlug = resolveEspnLeagueSlug(parsed.matchedCompetition.id);
    if (espnSlug) {
      const liveTable = await withTimeout(fetchLeagueStandingsAndLeaders(espnSlug), 4000, null);
      if (liveTable && liveTable.rows.length > 0) {
        const mappedRows = liveTable.rows.map((r) => ({
          position: r.position,
          team: r.teamName,
          played: r.played,
          won: r.won,
          drawn: r.drawn,
          lost: r.lost,
          gf: r.goalsFor,
          ga: r.goalsAgainst,
          gd: r.goalDifference,
          points: r.points,
        }));
        const existingIdx = standings.findIndex((s) => s.competitionId === parsed.matchedCompetition!.id || s.competitionId === espnSlug);
        const liveEntry: SearchStandingResult = {
          id: `standings-${espnSlug}`,
          competitionId: espnSlug,
          competitionName: liveTable.leagueName || parsed.matchedCompetition.name,
          season: liveTable.season || parsed.season || String(parsed.year || new Date().getFullYear()),
          gender: parsed.matchedCompetition.gender === 'WOMEN' ? 'WOMEN' : 'MEN',
          sourceNote: 'Live ESPN Standings',
          rows: mappedRows,
          destinationUrl: getStandingsPath(parsed.matchedCompetition.name || espnSlug),
        };
        if (existingIdx >= 0) standings[existingIdx] = liveEntry;
        else standings.unshift(liveEntry);
      }
    }
  }
  const rivalries = parsed.rivalry ? [parsed.rivalry] : [];

  // 6. Entity lists
  const teamsList = Array.from(matchedTeamsMap.values()).slice(0, 12);
  const playersList = Array.from(matchedPlayersMap.values()).slice(0, 12);
  const compsList = Array.from(matchedCompsMap.values()).slice(0, 12);
  const newsList = newsArticles.slice(0, 12);

  // 7. Determine honest errorType & notice
  const totalResults =
    safeExactMatches.length +
    teamsList.length +
    playersList.length +
    compsList.length +
    newsList.length +
    standings.length;

  let errorType: UniversalSearchResponse['errorType'] = 'none';
  if (parsed.ambiguous.length > 0 && !parsed.isMatchup) {
    errorType = 'ambiguous';
  } else if (safeExactMatches.length === 0 && parsed.isExactPairRequired) {
    if (providerUnavailable && !HISTORICAL_VERIFIED_MATCHES.some((m) => parsed.teamA && parsed.teamB && isExactMatchup(m, parsed.teamA, parsed.teamB))) {
      errorType = 'provider_unavailable';
      notice = notice || 'Live match schedules could not be retrieved from the data provider right now. Please try again shortly.';
    } else if (parsed.wantsHistorical) {
      errorType = 'limited_archive';
      notice = notice || 'Historical coverage is currently limited for this matchup in our available archive.';
    } else {
      errorType = 'no_results';
      notice = notice || 'No matches between these teams were found in our available archive.';
    }
  } else if (totalResults === 0) {
    if (providerUnavailable) {
      errorType = 'provider_unavailable';
      notice = notice || 'We couldn’t retrieve live results from the football data provider right now. Please try again.';
    } else if (parsed.wantsHistorical) {
      errorType = 'limited_archive';
      notice = notice || 'Historical coverage is currently limited for this query.';
    } else {
      errorType = 'no_results';
    }
  } else if (providerUnavailable && safeExactMatches.length === 0 && (parsed.intent === 'date_fixtures' || parsed.intent === 'live_matches')) {
    errorType = 'provider_unavailable';
    notice = notice || 'Live fixture feed is temporarily unavailable from the provider. Please try again shortly.';
  }

  // 8. Normalized cross-entity items sorted by context-aware relevance score
  const items: NormalizedSearchItem[] = [];
  for (const r of rivalries) {
    items.push({
      type: 'rivalry',
      id: r.id,
      title: r.name,
      subtitle: `${r.teamAName} vs ${r.teamBName} · ${r.country}`,
      destinationUrl: `/search?q=${encodeURIComponent(`${r.teamAName} vs ${r.teamBName}`)}`,
      relevanceScore: 1050,
      gender: r.gender,
      dataAvailability: 'verified',
    });
  }
  for (const st of standings) {
    items.push({
      type: 'standing',
      id: st.id,
      title: `${st.competitionName} Standings`,
      subtitle: `${st.season} · ${st.rows.length > 0 ? `${st.rows.length} teams` : 'View table'}`,
      destinationUrl: st.destinationUrl || '/competitions',
      relevanceScore: parsed.wantsStandings ? 1020 : 600,
      gender: st.gender,
      dataAvailability: st.rows.length > 0 ? 'verified' : 'partial',
    });
  }
  for (const m of pagedMatches) {
    const scoreStr =
      m.status === 'FINISHED' || m.status === 'LIVE' || m.status === 'HT'
        ? ` ${m.score.home ?? '-'}–${m.score.away ?? '-'}`
        : '';
    items.push({
      type: m.isHistorical ? 'historical' : 'match',
      id: m.id,
      title: `${m.homeTeam.name} vs ${m.awayTeam.name}${scoreStr}`,
      subtitle: `${m.competitionName || 'Match'}${m.round ? ` · ${m.round}` : ''}`,
      date: m.date,
      competition: m.competitionName,
      status: m.status,
      imageUrl: m.homeTeam.crestUrl,
      destinationUrl: getMatchPath(slugRegistry.registerMatch(m).slug),
      relevanceScore: parsed.isMatchup || parsed.intent === 'rivalry' ? 980 : parsed.intent === 'live_matches' ? 960 : 800,
      gender: m.gender === 'MIXED' || m.gender === 'UNKNOWN' ? 'ALL' : m.gender,
      dataAvailability: m.isHistorical ? 'archive' : 'verified',
    });
  }
  for (const t of teamsList) {
    const isExact = parsed.teamA?.id === t.id || parsed.teamB?.id === t.id;
    items.push({
      type: 'team',
      id: t.id,
      title: t.name,
      subtitle: [t.country, t.leagueName].filter(Boolean).join(' · '),
      imageUrl: t.crestUrl,
      destinationUrl: getTeamPath(slugRegistry.registerTeam({ id: t.id, name: t.name }).slug),
      relevanceScore: parsed.intent === 'team' && isExact ? 990 : 720,
      gender: isTeamRecordWomen(t) ? 'WOMEN' : 'MEN',
      dataAvailability: 'verified',
    });
  }
  for (const p of playersList) {
    const isExact = parsed.matchedPlayer?.id === p.id;
    items.push({
      type: 'player',
      id: p.id,
      title: p.name,
      subtitle: [p.currentTeamName, p.position, p.nationality].filter(Boolean).join(' · '),
      imageUrl: p.photoUrl,
      destinationUrl: getPlayerPath(slugRegistry.registerPlayer({ id: p.id, name: p.name }).slug),
      relevanceScore: parsed.intent === 'player' && isExact ? 1000 : 710,
      dataAvailability: 'verified',
    });
  }
  for (const c of compsList) {
    const isExact = parsed.matchedCompetition?.id === c.id;
    items.push({
      type: 'competition',
      id: c.id,
      title: c.name,
      subtitle: [c.country, c.season].filter(Boolean).join(' · '),
      imageUrl: c.emblem,
      destinationUrl: getCompetitionPath(c),
      relevanceScore: parsed.intent === 'competition' && isExact ? 990 : 680,
      gender: c.gender,
      dataAvailability: 'verified',
    });
  }
  for (const n of newsList) {
    items.push({
      type: 'news',
      id: n.id,
      title: n.headline,
      subtitle: n.byline || 'FootBuzz News',
      date: n.published,
      imageUrl: n.imageUrl,
      destinationUrl: n.url,
      relevanceScore: parsed.wantsNews ? 900 : 540,
      gender: n.gender === 'MIXED' || n.gender === 'UNKNOWN' ? 'ALL' : n.gender,
      dataAvailability: 'verified',
    });
  }
  items.sort((a, b) => b.relevanceScore - a.relevanceScore);

  const response: UniversalSearchResponse = {
    query,
    normalizedQuery: parsed.normalizedQuery,
    parsedIntent: parsed,
    suggestion: parsed.didYouMean,
    matches: pagedMatches,
    relatedMatches: safeRelatedMatches.slice(0, 8),
    teams: teamsList,
    players: playersList,
    competitions: compsList,
    news: newsList,
    standings,
    rivalries,
    disambiguation: parsed.ambiguous,
    items,
    counts: {
      all: totalResults,
      matches: safeExactMatches.length,
      teams: teamsList.length,
      players: playersList.length,
      competitions: compsList.length,
      news: newsList.length,
      standings: standings.length,
    },
    hasMoreMatches,
    notice,
    errorType,
    timingMs: Date.now() - startedAt,
    cached: false,
    source: options.skipExternal ? 'local' : providerUnavailable ? 'local+archive' : 'live+archive',
  };

  // Cache shorter for live/today, longer for historical/entity queries
  const ttl = parsed.wantsHistorical ? 5 * 60 * 1000 : parsed.intent === 'live_matches' ? 30 * 1000 : 60 * 1000;
  setCache(cacheKey, response, ttl);

  return response;
}

export { resolveTeamFromPhrase };
