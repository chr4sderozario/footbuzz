/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Authoritative ESPN Official Scoreboard Provider Service
 * Multi-endpoint provider fetching, canonical event resolution, and audit tracing.
 */

import { Match, MatchStatus } from '../types/football.js';
import { isNationalTeam } from '../utils/flagUtils.js';
import {
  deduplicateMatches,
  extractEspnLeagueIdFromUid,
  lookupCompetitionMetadata,
  normalizeMatchStatus,
  resolveCompetitionCategory,
  validateMatchIntegrity,
} from '../utils/footballClassification.js';
import {
  normalizeEspnEvents,
  normalizeEspnLineups,
} from '../utils/matchEventNormalizer.js';

export interface EspnLeagueMeta {
  id?: string;
  slug?: string;
  name?: string;
  emblem?: string;
  gender?: string;
}

const loggedUnmappedLeagues = new Set<string>();

export function isValidEspnMatch(m: any): boolean {
  if (!m) return false;
  const hasHome = Boolean(m.homeTeam?.id && m.homeTeam?.name);
  const hasAway = Boolean(m.awayTeam?.id && m.awayTeam?.name);
  const hasKickoff = Boolean(m.date && m.time);
  const hasStatus = Boolean(m.status);
  const hasComp = Boolean(m.competitionName);

  return hasHome && hasAway && hasKickoff && hasStatus && hasComp && validateMatchIntegrity(m);
}

export function normalizeSearchQuery(query: string): string {
  if (!query) return '';
  return query
    .toLowerCase()
    .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, ' ')
    .replace(/\b(vs|v|versus|against|and|&)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Parses raw ESPN event object into a canonical validated FootBuzz Match model.
 * Trace: RAW PROVIDER EVENT -> RAW SCORE -> NORMALIZED SCORE -> FOOTBUZZ MATCH
 */
export function extractScore(rawScore: any): number | null {
  if (rawScore === undefined || rawScore === null) return null;
  if (typeof rawScore === 'object') {
    const val = rawScore.value ?? rawScore.displayValue;
    if (val !== undefined && val !== null) {
      const parsed = parseInt(String(val), 10);
      return isNaN(parsed) ? null : parsed;
    }
    return null;
  }
  const parsed = parseInt(String(rawScore), 10);
  return isNaN(parsed) ? null : parsed;
}

export function parseEspnEvent(
  ev: any,
  fallbackDateStr?: string,
  leagueMeta?: EspnLeagueMeta
): Match | null {
  if (!ev || !ev.id) return null;
  const comp = ev.competitions?.[0] || ev;
  const competitors = comp.competitors || [];
  if (competitors.length < 2) return null;

  const homeComp = competitors.find((c: any) => c.homeAway === 'home') || competitors[0];
  const awayComp = competitors.find((c: any) => c.homeAway === 'away') || competitors[1];

  if (!homeComp?.team?.id || !awayComp?.team?.id) return null;

  const providerMatchId = String(ev.id);
  const fullId = `espn-${providerMatchId}`;

  const state = comp.status?.type?.state;
  const statusName = comp.status?.type?.name || comp.status?.type?.description || '';
  const isLive = state === 'in' || statusName.includes('IN_PROGRESS') || statusName.includes('HALFTIME') || statusName.includes('First Half') || statusName.includes('Second Half');
  const isFinished = state === 'post' || statusName.includes('FINAL') || statusName.includes('Full Time') || comp.status?.type?.completed === true;
  const isPostponed = statusName.includes('POSTPONED') || statusName.includes('SUSPENDED');
  const isCancelled = statusName.includes('CANCEL');

  let status: MatchStatus = 'SCHEDULED';
  if (isLive) {
    status = statusName.includes('HALFTIME') ? 'HT' : 'LIVE';
  } else if (isFinished) {
    status = 'FINISHED';
  } else if (isPostponed) {
    status = 'POSTPONED';
  } else if (isCancelled) {
    status = 'CANCELLED';
  }

  // Raw Provider Scores — NEVER fabricate 0 when missing
  const homeScoreRaw = extractScore(homeComp.score);
  const awayScoreRaw = extractScore(awayComp.score);
  const homeScore = isLive || isFinished ? homeScoreRaw : null;
  const awayScore = isLive || isFinished ? awayScoreRaw : null;

  // Live Minute — NEVER fabricate 30 or 70 when clock is unavailable
  const clockDisplay = comp.status?.displayClock || '';
  const parsedMinute = parseInt(String(clockDisplay), 10);
  const minute = isLive && !isNaN(parsedMinute) ? parsedMinute : undefined;

  const rawDateStr = ev.date || comp.date || fallbackDateStr || new Date().toISOString();
  const eventDateObj = new Date(rawDateStr);
  const hasValidDate = !isNaN(eventDateObj.getTime());
  const eventDateStr = hasValidDate
    ? eventDateObj.toISOString().split('T')[0]
    : (fallbackDateStr || new Date().toISOString().split('T')[0]);
  const eventTimeStr = hasValidDate
    ? eventDateObj.toISOString().slice(11, 16)
    : '00:00';
  const kickoffTimestamp = hasValidDate ? eventDateObj.getTime() : undefined;

  // Extract verified ESPN league ID from event uid (e.g. "s:600~l:700~e:401878737") or passed leagueMeta
  const uidLeagueId = extractEspnLeagueIdFromUid(ev.uid || comp.uid);
  const resolvedLeagueId = String(ev.league?.id || comp.league?.id || leagueMeta?.id || uidLeagueId || '').trim() || undefined;
  const rawLeagueSlug = String(
    ev.league?.slug ||
      comp.league?.slug ||
      (leagueMeta?.slug && leagueMeta.slug !== 'all' ? leagueMeta.slug : '') ||
      ''
  ).trim() || undefined;
  const rawLeagueName = ev.league?.name || comp.league?.name || leagueMeta?.name || undefined;
  const seasonSlug = ev.season?.slug || undefined;

  // Extract verified broadcast channels ("Where to watch") — never fabricate
  const broadcastNames = new Set<string>();
  const rawBroadcasts = Array.isArray(comp.broadcasts) ? comp.broadcasts : [];
  for (const b of rawBroadcasts) {
    if (Array.isArray(b?.names)) {
      for (const n of b.names) {
        const clean = String(n || '').trim();
        if (clean) broadcastNames.add(clean);
      }
    }
  }
  const whereToWatch = broadcastNames.size > 0 ? Array.from(broadcastNames) : undefined;

  const homeTeamName = homeComp.team.displayName || homeComp.team.name;
  const awayTeamName = awayComp.team.displayName || awayComp.team.name;

  // Parse goal events, cards, VAR, and substitutions using centralized verified normalizer
  const events = normalizeEspnEvents({
    keyEvents: ev.keyEvents || comp.keyEvents || [],
    headerDetails: comp.details || ev.details || ev.scoringPlays || comp.scoringPlays || [],
    plays: ev.plays || comp.plays || [],
    homeTeamId: String(homeComp.team.id || ''),
    homeTeamName,
    awayTeamId: String(awayComp.team.id || ''),
    awayTeamName,
  });

  // Parse Boxscore Statistics ONLY when verified provider stats exist (never fabricate 50/50)
  let statistics: any = undefined;
  const boxTeams = ev.boxscore?.teams || comp.boxscore?.teams;
  if (Array.isArray(boxTeams) && boxTeams.length >= 2) {
    const homeBox = boxTeams.find((b: any) => String(b.team?.id) === String(homeComp.team.id)) || boxTeams[0];
    const awayBox = boxTeams.find((b: any) => String(b.team?.id) === String(awayComp.team.id)) || boxTeams[1];

    const getStat = (box: any, name: string): number | null => {
      const s = (box.statistics || []).find((item: any) => item.name === name || item.label?.toLowerCase() === name.toLowerCase());
      if (!s || s.displayValue === undefined || s.displayValue === '') return null;
      const num = parseFloat(String(s.displayValue ?? s.value).replace('%', ''));
      return isNaN(num) ? null : num;
    };

    const homePoss = getStat(homeBox, 'possessionPct');
    const awayPoss = getStat(awayBox, 'possessionPct');
    const homeShots = getStat(homeBox, 'totalShots') ?? getStat(homeBox, 'shots');
    const awayShots = getStat(awayBox, 'totalShots') ?? getStat(awayBox, 'shots');
    const homeSot = getStat(homeBox, 'shotsOnTarget');
    const awaySot = getStat(awayBox, 'shotsOnTarget');
    const homeFouls = getStat(homeBox, 'foulsCommitted');
    const awayFouls = getStat(awayBox, 'foulsCommitted');
    const homeCorners = getStat(homeBox, 'wonCorners');
    const awayCorners = getStat(awayBox, 'wonCorners');
    const homeYellow = getStat(homeBox, 'yellowCards');
    const awayYellow = getStat(awayBox, 'yellowCards');
    const homeRed = getStat(homeBox, 'redCards');
    const awayRed = getStat(awayBox, 'redCards');
    const homeOff = getStat(homeBox, 'offsides');
    const awayOff = getStat(awayBox, 'offsides');
    const homeSaves = getStat(homeBox, 'saves');
    const awaySaves = getStat(awayBox, 'saves');

    const hasRealStats = [
      homePoss,
      awayPoss,
      homeShots,
      awayShots,
      homeSot,
      awaySot,
      homeFouls,
      awayFouls,
      homeCorners,
      awayCorners,
    ].some((v) => v !== null && v > 0);

    if (hasRealStats) {
      statistics = {
        possession: [
          homePoss ?? (awayPoss !== null ? Math.max(0, 100 - awayPoss) : 0),
          awayPoss ?? (homePoss !== null ? Math.max(0, 100 - homePoss) : 0),
        ],
        shotsTotal: [homeShots ?? 0, awayShots ?? 0],
        shotsOnTarget: [homeSot ?? 0, awaySot ?? 0],
        fouls: [homeFouls ?? 0, awayFouls ?? 0],
        corners: [homeCorners ?? 0, awayCorners ?? 0],
        yellowCards: [homeYellow ?? 0, awayYellow ?? 0],
        redCards: [homeRed ?? 0, awayRed ?? 0],
        offsides: [homeOff ?? 0, awayOff ?? 0],
        saves: [homeSaves ?? 0, awaySaves ?? 0],
      };
    }
  }

  // Parse Lineups from verified rosters (no fake coach names or hardcoded coords)
  const lineups = normalizeEspnLineups(
    ev.rosters || comp.rosters,
    String(homeComp.team.id || ''),
    homeTeamName,
    String(awayComp.team.id || ''),
    awayTeamName
  );

  const homeIsNational = isNationalTeam(homeTeamName, homeComp.team.location, homeComp.team.isNational);
  const awayIsNational = isNationalTeam(awayTeamName, awayComp.team.location, awayComp.team.isNational);

  const compMeta = lookupCompetitionMetadata({
    leagueId: resolvedLeagueId,
    slug: rawLeagueSlug,
    name: rawLeagueName,
    seasonSlug,
    homeTeamName,
    awayTeamName,
    explicitGender: ev.league?.gender || comp.league?.gender || leagueMeta?.gender,
  });

  // Development-only diagnostic logging for unmapped competition IDs
  const isDev = typeof process !== 'undefined' && process.env?.NODE_ENV !== 'production';
  if (isDev && !compMeta.entry) {
    const diagKey = `${resolvedLeagueId || 'no-id'}|${rawLeagueSlug || 'no-slug'}|${seasonSlug || 'no-season'}`;
    if (!loggedUnmappedLeagues.has(diagKey)) {
      loggedUnmappedLeagues.add(diagKey);
      console.info('[FootBuzz Classification] Unmapped competition:', {
        leagueId: resolvedLeagueId,
        slug: rawLeagueSlug,
        name: rawLeagueName,
        seasonSlug,
        resolvedName: compMeta.displayName,
        gender: compMeta.gender,
      });
    }
  }

  const leagueCode = compMeta.slug;
  const leagueName = compMeta.displayName;
  const competitionCategory = resolveCompetitionCategory(
    leagueName,
    leagueCode,
    homeIsNational,
    awayIsNational
  );
  const statusNormalized = normalizeMatchStatus(status);

  return {
    id: fullId,
    providerMatchId,
    leagueId: compMeta.leagueId || resolvedLeagueId,
    competitionSlug: compMeta.slug,
    competitionId: `comp-${leagueCode}`,
    competitionName: leagueName,
    competitionCountry: compMeta.country || undefined,
    competitionCategory,
    competitionEmblem: ev.league?.logos?.[0]?.href || leagueMeta?.emblem || undefined,
    gender: compMeta.gender,
    ageGroup: compMeta.ageGroup,
    competitionScope: compMeta.scope,
    competitionFormat: compMeta.format,
    priorityTier: compMeta.tier,
    sortPriority: compMeta.priority,
    whereToWatch,
    sourceVerified: true,
    statusNormalized,
    kickoffTimestamp,
    season: String(ev.season?.year || new Date().getFullYear()),
    round: comp.round ? `Round ${comp.round}` : undefined,
    date: eventDateStr,
    time: eventTimeStr,
    timezone: 'UTC',
    status,
    minute,
    homeTeam: {
      id: `team-${homeComp.team.id}`,
      name: homeTeamName,
      shortName: homeComp.team.shortDisplayName || homeComp.team.name,
      code: homeComp.team.abbreviation || homeComp.team.name?.substring(0, 3).toUpperCase(),
      crestUrl: homeComp.team.logo || homeComp.team.logos?.[0]?.href || undefined,
      country: homeComp.team.location || '',
      isNational: homeIsNational,
    },
    awayTeam: {
      id: `team-${awayComp.team.id}`,
      name: awayTeamName,
      shortName: awayComp.team.shortDisplayName || awayComp.team.name,
      code: awayComp.team.abbreviation || awayComp.team.name?.substring(0, 3).toUpperCase(),
      crestUrl: awayComp.team.logo || awayComp.team.logos?.[0]?.href || undefined,
      country: awayComp.team.location || '',
      isNational: awayIsNational,
    },
    score: {
      home: homeScore,
      away: awayScore,
    },
    venue: comp.venue?.fullName || comp.venue?.displayName || 'Stadium',
    city: comp.venue?.address?.city || '',
    referee: comp.officials?.[0]?.displayName || undefined,
    attendance: comp.attendance || undefined,
    events,
    statistics,
    lineups,
    ticketInfo: {
      available: false,
      providerName: 'Official Ticketing',
      ticketUrl: '',
      officialOrAuthorized: true,
    },
  };
}

/**
 * Fetches real ESPN scoreboard events for a specific date and league.
 */
interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const providerMatchesCache = new Map<string, CacheEntry<Match[]>>();
const multiLeagueCache = new Map<string, CacheEntry<Match[]>>();
const teamScheduleCache = new Map<string, CacheEntry<Match[]>>();
const espnTeamSearchCache = new Map<string, CacheEntry<any[]>>();
const espnPlayerSearchCache = new Map<string, CacheEntry<any[]>>();
const inflightRequests = new Map<string, Promise<any>>();

function readCache<T>(map: Map<string, CacheEntry<T>>, key: string): T | null {
  const hit = map.get(key);
  if (!hit) return null;
  if (Date.now() < hit.expiresAt) return hit.value;
  map.delete(key);
  return null;
}

function writeCache<T>(map: Map<string, CacheEntry<T>>, key: string, value: T, ttlMs: number, maxEntries = 200): void {
  if (map.size >= maxEntries) {
    const oldest = map.keys().next().value;
    if (oldest) map.delete(oldest);
  }
  map.set(key, { value, expiresAt: Date.now() + ttlMs });
}

function coalesce<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const existing = inflightRequests.get(key);
  if (existing) return existing as Promise<T>;
  const promise = fn().finally(() => {
    inflightRequests.delete(key);
  });
  inflightRequests.set(key, promise);
  return promise;
}

const ESPN_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (FootBuzz Football Platform)',
  Accept: 'application/json',
};

async function fetchEspnEndpoint(apiPath: string): Promise<Response> {
  const webUrl = `https://site.web.api.espn.com${apiPath}`;
  try {
    const res = await fetch(webUrl, { headers: ESPN_HEADERS });
    if (res.ok) return res;
  } catch {
    // Fall through to legacy host
  }
  return fetch(`https://site.api.espn.com${apiPath}`, { headers: ESPN_HEADERS });
}

export async function fetchEspnProviderMatches(dateStr: string, leagueSlug: string = 'all'): Promise<Match[]> {
  const dateCompact = dateStr.replace(/-/g, '');
  const slugPath = leagueSlug && leagueSlug !== 'all' ? leagueSlug : 'all';
  const cacheKey = `${dateCompact}|${slugPath}`;
  const cached = readCache(providerMatchesCache, cacheKey);
  if (cached) return cached;

  return coalesce(`pm:${cacheKey}`, async () => {
    const matches: Match[] = [];
    const seenMatchIds = new Set<string>();
    let ok = false;

    try {
      const res = await fetchEspnEndpoint(`/apis/site/v2/sports/soccer/${slugPath}/scoreboard?dates=${dateCompact}`);

      if (res.ok) {
        ok = true;
        const data = await res.json();
        const firstLeague = Array.isArray(data.leagues) ? data.leagues[0] : undefined;
        const leagueMeta: EspnLeagueMeta = {
          id: firstLeague?.id ? String(firstLeague.id) : undefined,
          slug: firstLeague?.slug || (slugPath !== 'all' ? slugPath : undefined),
          name: firstLeague?.name || undefined,
          emblem: firstLeague?.logos?.[0]?.href || undefined,
          gender: firstLeague?.gender || undefined,
        };
        if (Array.isArray(data.events)) {
          for (const ev of data.events) {
            const match = parseEspnEvent(ev, dateStr, leagueMeta);
            if (match && !seenMatchIds.has(match.id) && isValidEspnMatch(match)) {
              seenMatchIds.add(match.id);
              matches.push(match);
            }
          }
        }
      }
    } catch (err) {
      console.error('ESPN Provider Fetch Error:', err);
    }

    if (ok) {
      writeCache(providerMatchesCache, cacheKey, matches, matches.length > 0 ? 120_000 : 30_000, 180);
    }
    return matches;
  });
}

/**
 * Multi-league and multi-date scoreboard indexer.
 * Fetches today, yesterday, and key leagues to cover recent and live events.
 */
export async function fetchEspnMultiLeagueMatches(dateStr: string): Promise<Match[]> {
  const targetDate = dateStr || new Date().toISOString().split('T')[0];
  const cached = readCache(multiLeagueCache, targetDate);
  if (cached) return cached;

  return coalesce(`ml:${targetDate}`, async () => {
    const dateObj = new Date(targetDate);
    const yesterdayObj = new Date(dateObj);
    yesterdayObj.setDate(yesterdayObj.getDate() - 1);
    const yesterdayStr = yesterdayObj.toISOString().split('T')[0];

    const leagueSlugs = [
      'all',
      'eng.1',
      'esp.1',
      'uefa.champions',
      'ind.1',
      'ger.1',
      'ita.1',
      'fra.1',
      'eng.w.1',
      'usa.nwsl',
      'esp.w.1',
      'uefa.wchampions',
    ];

    const [todayResults, yesterdayResults] = await Promise.all([
      Promise.all(leagueSlugs.map((slug) => fetchEspnProviderMatches(targetDate, slug))),
      Promise.all(['all', 'ind.1', 'eng.w.1'].map((slug) => fetchEspnProviderMatches(yesterdayStr, slug))),
    ]);

    const combined: Match[] = [];
    for (const list of [...todayResults, ...yesterdayResults]) {
      for (const m of list) {
        if (isValidEspnMatch(m)) {
          combined.push(m);
        }
      }
    }

    const deduped = deduplicateMatches(combined);
    if (deduped.length > 0) {
      writeCache(multiLeagueCache, targetDate, deduped, 120_000, 40);
    }
    return deduped;
  });
}

/**
 * Fetches canonical match details directly from the provider's exact match endpoint.
 * URL: https://site.api.espn.com/apis/site/v2/sports/soccer/all/summary?event={id}
 */
export async function fetchEspnEventSummary(eventId: string): Promise<Match | null> {
  const numericId = eventId.replace(/^(espn-|fd-)/, '');
  try {
    const res = await fetchEspnEndpoint(`/apis/site/v2/sports/soccer/all/summary?event=${numericId}`);

    if (res.ok) {
      const data = await res.json();
      if (data.header) {
        return parseEspnEvent({
          id: numericId,
          ...data.header,
          boxscore: data.boxscore,
          rosters: data.rosters,
          keyEvents: data.keyEvents,
          details: data.header?.competitions?.[0]?.details,
          plays: data.plays,
        });
      }
    }
  } catch (err) {
    console.error(`ESPN Event Summary Fetch Error for ${eventId}:`, err);
  }

  return null;
}

/**
 * Known prominent clubs and national teams for instant, resilient ID resolution
 */
const KNOWN_FOOTBALL_ENTITIES: Array<{ id: string; name: string; aliases: string[]; country: string; isNational: boolean; logo?: string }> = [
  // National Teams
  { id: '4385', name: 'India', aliases: ['india', 'indian national team', 'blue tigers'], country: 'India', isNational: true, logo: 'https://flagcdn.com/w80/in.png' },
  { id: '205', name: 'Brazil', aliases: ['brazil', 'brasil', 'selecao'], country: 'Brazil', isNational: true, logo: 'https://flagcdn.com/w80/br.png' },
  { id: '202', name: 'Argentina', aliases: ['argentina', 'albiceleste'], country: 'Argentina', isNational: true, logo: 'https://flagcdn.com/w80/ar.png' },
  { id: '478', name: 'France', aliases: ['france', 'les bleus'], country: 'France', isNational: true, logo: 'https://flagcdn.com/w80/fr.png' },
  { id: '481', name: 'Germany', aliases: ['germany', 'deutschland'], country: 'Germany', isNational: true, logo: 'https://flagcdn.com/w80/de.png' },
  { id: '474', name: 'England', aliases: ['england', 'three lions'], country: 'England', isNational: true, logo: 'https://flagcdn.com/w80/gb-eng.png' },
  { id: '479', name: 'Spain', aliases: ['spain', 'la roja'], country: 'Spain', isNational: true, logo: 'https://flagcdn.com/w80/es.png' },
  { id: '480', name: 'Italy', aliases: ['italy', 'azzurri'], country: 'Italy', isNational: true, logo: 'https://flagcdn.com/w80/it.png' },
  { id: '477', name: 'Portugal', aliases: ['portugal'], country: 'Portugal', isNational: true, logo: 'https://flagcdn.com/w80/pt.png' },
  { id: '482', name: 'United States', aliases: ['usa', 'usmnt', 'united states'], country: 'United States', isNational: true, logo: 'https://flagcdn.com/w80/us.png' },

  // Indian Clubs
  { id: '20774', name: 'Mohun Bagan Super Giant', aliases: ['mohun bagan', 'mbsg', 'mohun bagan sg'], country: 'India', isNational: false, logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/20774.png' },
  { id: '8897', name: 'SC East Bengal', aliases: ['east bengal', 'sc east bengal'], country: 'India', isNational: false, logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/8897.png' },
  { id: '18851', name: 'Bengaluru FC', aliases: ['bengaluru', 'bengaluru fc', 'bfc'], country: 'India', isNational: false, logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/18851.png' },
  { id: '17997', name: 'Kerala Blasters FC', aliases: ['kerala blasters', 'kerala', 'kbfc'], country: 'India', isNational: false, logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/17997.png' },
  { id: '18002', name: 'Mumbai City FC', aliases: ['mumbai city', 'mumbai city fc'], country: 'India', isNational: false, logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/18002.png' },
  { id: '18000', name: 'Chennaiyin FC', aliases: ['chennaiyin', 'chennaiyin fc'], country: 'India', isNational: false, logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/18000.png' },
  { id: '18003', name: 'FC Goa', aliases: ['fc goa', 'goa'], country: 'India', isNational: false, logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/18003.png' },

  // Major European & Global Clubs
  { id: '86', name: 'Real Madrid', aliases: ['real madrid', 'madrid', 'los blancos'], country: 'Spain', isNational: false, logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/86.png' },
  { id: '83', name: 'Barcelona', aliases: ['barcelona', 'barca', 'fc barcelona'], country: 'Spain', isNational: false, logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/83.png' },
  { id: '359', name: 'Arsenal', aliases: ['arsenal', 'the gunners'], country: 'England', isNational: false, logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/359.png' },
  { id: '363', name: 'Chelsea', aliases: ['chelsea', 'the blues'], country: 'England', isNational: false, logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/363.png' },
  { id: '364', name: 'Liverpool', aliases: ['liverpool', 'the reds'], country: 'England', isNational: false, logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/364.png' },
  { id: '360', name: 'Manchester United', aliases: ['manchester united', 'man utd', 'man united'], country: 'England', isNational: false, logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/360.png' },
  { id: '382', name: 'Manchester City', aliases: ['manchester city', 'man city'], country: 'England', isNational: false, logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/382.png' },
  { id: '132', name: 'Bayern Munich', aliases: ['bayern munich', 'bayern', 'fc bayern'], country: 'Germany', isNational: false, logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/132.png' },
  { id: '160', name: 'Paris Saint-Germain', aliases: ['psg', 'paris saint germain', 'paris sg'], country: 'France', isNational: false, logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/160.png' },
  { id: '111', name: 'Juventus', aliases: ['juventus', 'juve'], country: 'Italy', isNational: false, logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/111.png' },
  { id: '110', name: 'Inter Milan', aliases: ['inter milan', 'inter'], country: 'Italy', isNational: false, logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/110.png' },
  { id: '103', name: 'AC Milan', aliases: ['ac milan', 'milan'], country: 'Italy', isNational: false, logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/103.png' },
  { id: '367', name: 'Tottenham Hotspur', aliases: ['tottenham', 'tottenham hotspur', 'spurs'], country: 'England', isNational: false, logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/367.png' },
  { id: '368', name: 'Everton', aliases: ['everton'], country: 'England', isNational: false, logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/368.png' },
  { id: '380', name: 'Wolverhampton Wanderers', aliases: ['wolverhampton', 'wolves'], country: 'England', isNational: false, logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/380.png' },
  { id: '331', name: 'Brighton & Hove Albion', aliases: ['brighton', 'brighton hove albion', 'seagulls'], country: 'England', isNational: false, logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/331.png' },
  { id: '11420', name: 'RB Leipzig', aliases: ['rb leipzig', 'leipzig'], country: 'Germany', isNational: false, logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/11420.png' },
  { id: '817', name: 'Al-Nassr', aliases: ['al nassr', 'al-nassr', 'alnassr'], country: 'Saudi Arabia', isNational: false, logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/817.png' },
  { id: '256', name: 'Celtic', aliases: ['celtic', 'celtic fc'], country: 'Scotland', isNational: false, logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/256.png' },
  { id: '20091', name: 'FC Barcelona Femení', aliases: ['barcelona women', 'barcelona femeni'], country: 'Spain', isNational: false, logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/20091.png' },
  { id: '21128', name: 'Real Madrid Femenino', aliases: ['real madrid women', 'real madrid femenino'], country: 'Spain', isNational: false, logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/21128.png' },
  { id: '19970', name: 'Chelsea FC Women', aliases: ['chelsea women'], country: 'England', isNational: false, logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/19970.png' },
  { id: '19973', name: 'Arsenal Women FC', aliases: ['arsenal women'], country: 'England', isNational: false, logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/19973.png' },
];

/**
 * Fetches real schedule events for a specific team and optional season (5-min cached + coalesced).
 */
export async function fetchEspnTeamSchedule(teamId: string, season?: string | number): Promise<Match[]> {
  const cleanId = String(teamId).replace(/^(team-|espn-|wteam-)/, '');
  const seasonKey = season ? String(season) : 'current';
  const cacheKey = `${cleanId}|${seasonKey}`;
  const cached = readCache(teamScheduleCache, cacheKey);
  if (cached) return cached;

  return coalesce(`sched:${cacheKey}`, async () => {
    const seasonParam = season ? `?season=${season}` : '';
    const matches: Match[] = [];
    let ok = false;

    try {
      const res = await fetchEspnEndpoint(`/apis/site/v2/sports/soccer/all/teams/${cleanId}/schedule${seasonParam}`);

      if (res.ok) {
        ok = true;
        const data = await res.json();
        if (Array.isArray(data.events)) {
          for (const ev of data.events) {
            const match = parseEspnEvent(ev);
            if (match && isValidEspnMatch(match)) {
              matches.push(match);
            }
          }
        }
      }
    } catch (err) {
      console.error(`ESPN Team Schedule Fetch Error for ${teamId} (season: ${season}):`, err);
    }

    if (ok) {
      writeCache(teamScheduleCache, cacheKey, matches, matches.length > 0 ? 5 * 60_000 : 30_000, 250);
    }
    return matches;
  });
}

/**
 * Searches ESPN strictly for SOCCER teams (10-min cached, rejects NBA/NHL/NFL noise).
 */
export async function searchEspnTeams(query: string): Promise<any[]> {
  const norm = normalizeSearchQuery(query);
  if (!norm) return [];
  const cached = readCache(espnTeamSearchCache, norm);
  if (cached) return cached;

  return coalesce(`tsearch:${norm}`, async () => {
    const found: any[] = [];
    const seenIds = new Set<string>();

    // 1. Check known entities
    for (const ent of KNOWN_FOOTBALL_ENTITIES) {
      if (ent.aliases.some((a) => norm === a || norm.includes(a) || (norm.length >= 4 && a.includes(norm)))) {
        seenIds.add(ent.id);
        found.push({
          id: `team-${ent.id}`,
          numericId: ent.id,
          name: ent.name,
          shortName: ent.name,
          code: ent.name.substring(0, 3).toUpperCase(),
          crestUrl: ent.logo,
          country: ent.country,
          isNational: ent.isNational,
        });
      }
    }

    // 2. Query ESPN Official Search API — strictly require soccer UID prefix "s:600~t:"
    let ok = false;
    try {
      const searchUrl = `https://site.web.api.espn.com/apis/search/v2?query=${encodeURIComponent(query)}&type=team&sport=soccer`;
      const res = await fetch(searchUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (FootBuzz Football Platform)',
          Accept: 'application/json',
        },
      });

      if (res.ok) {
        ok = true;
        const data = await res.json();
        const items = data.results?.[0]?.contents || [];
        for (const item of items) {
          const uid = String(item.uid || '');
          if (!uid.startsWith('s:600~t:')) {
            continue;
          }
          const numId = uid.split('~t:')[1];
          if (numId && !seenIds.has(numId)) {
            seenIds.add(numId);
            const isNat = isNationalTeam(item.displayName, item.subtitle);
            found.push({
              id: `team-${numId}`,
              numericId: numId,
              name: item.displayName,
              shortName: item.displayName,
              code: item.displayName.substring(0, 3).toUpperCase(),
              crestUrl: item.image?.default,
              country: item.subtitle || '',
              isNational: isNat,
            });
          }
        }
      }
    } catch (err) {
      console.error('ESPN Team Search Error:', err);
    }

    if (ok || found.length > 0) {
      writeCache(espnTeamSearchCache, norm, found, 10 * 60_000, 200);
    }
    return found;
  });
}

/**
 * Searches ESPN for soccer players (10-min cached)
 */
export async function searchEspnPlayers(query: string): Promise<any[]> {
  const norm = normalizeSearchQuery(query);
  if (!norm) return [];
  const cached = readCache(espnPlayerSearchCache, norm);
  if (cached) return cached;

  return coalesce(`psearch:${norm}`, async () => {
    const players: any[] = [];
    let ok = false;
    try {
      const url = `https://site.web.api.espn.com/apis/search/v2?query=${encodeURIComponent(query)}&type=player&sport=soccer`;
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (FootBuzz Football Platform)',
          Accept: 'application/json',
        },
      });

      if (res.ok) {
        ok = true;
        const data = await res.json();
        const items = data.results?.[0]?.contents || [];
        for (const p of items) {
          const uid = String(p.uid || '');
          if (uid && !uid.startsWith('s:600~')) continue;
          players.push({
            id: `player-${p.id}`,
            name: p.displayName,
            position: p.subtitle || 'Player',
            photoUrl: p.image?.default,
            currentTeamName: p.team?.displayName || 'Club',
          });
        }
      }
    } catch (err) {
      console.error('ESPN Player Search Error:', err);
    }
    if (ok) {
      writeCache(espnPlayerSearchCache, norm, players, 10 * 60_000, 200);
    }
    return players;
  });
}

/**
 * Comprehensive Match Search Engine
 * Searches real provider data across:
 * - Matchups (Team A vs Team B) across current and past/historic seasons
 * - Single club and national team schedules
 * - Competitions & tournament fixtures
 * - Players & direct event IDs
 * - Today's multi-league matches
 */
export async function searchVerifiedMatches(rawQuery: string): Promise<{
  matches: Match[];
  teams: any[];
  players?: any[];
  notice?: string;
}> {
  const query = rawQuery.trim();
  const normalized = normalizeSearchQuery(query);

  if (!normalized) {
    return { matches: [], teams: [] };
  }

  const matchedMatchesMap = new Map<string, Match>();
  const matchedTeamsMap = new Map<string, any>();
  let notice: string | undefined = undefined;

  // 1. Direct Event ID lookup (e.g. "401903233" or "704656")
  const idMatch = query.match(/\b(\d{6,10})\b/);
  if (idMatch) {
    const directMatch = await fetchEspnEventSummary(idMatch[1]);
    if (directMatch && isValidEspnMatch(directMatch)) {
      matchedMatchesMap.set(directMatch.id, directMatch);
      matchedTeamsMap.set(directMatch.homeTeam.id, directMatch.homeTeam);
      matchedTeamsMap.set(directMatch.awayTeam.id, directMatch.awayTeam);
      return {
        matches: [directMatch],
        teams: Array.from(matchedTeamsMap.values()),
      };
    }
  }

  // 2. Check for Durand Cup mention
  if (normalized.includes('durand')) {
    notice = 'Durand Cup is an Indian domestic tournament not currently syndicated in ESPN digital soccer telemetry feeds. Displaying verified Indian Super League and club fixtures below.';
  }

  // 3. Matchup Query Resolution (e.g. "Brazil vs India", "Arsenal vs Chelsea", "Real Madrid vs Barcelona")
  const vsPattern = /\b(vs|v|versus|-)\b/i;
  let teamParts: string[] = [];
  if (vsPattern.test(query)) {
    teamParts = query.split(vsPattern).map((p) => p.trim()).filter((p) => p && !/^(vs|v|versus|-)$/i.test(p));
  }

  if (teamParts.length >= 2) {
    const [teamASearch, teamBSearch] = await Promise.all([
      searchEspnTeams(teamParts[0]),
      searchEspnTeams(teamParts[1]),
    ]);

    const teamA = teamASearch[0];
    const teamB = teamBSearch[0];

    if (teamA) matchedTeamsMap.set(teamA.id, teamA);
    if (teamB) matchedTeamsMap.set(teamB.id, teamB);

    if (teamA && teamB) {
      // Query current schedule + historical seasons (2024, 2023, 2022) to discover all past/present encounters
      const seasonsToQuery = ['', '2024', '2023', '2022'];
      const schedulePromises = seasonsToQuery.map((s) => fetchEspnTeamSchedule(teamA.numericId, s));
      const scheduleResults = await Promise.all(schedulePromises);

      const targetBId = String(teamB.numericId);
      const targetBName = teamB.name.toLowerCase();

      for (const list of scheduleResults) {
        for (const m of list) {
          const homeNum = m.homeTeam.id.replace('team-', '');
          const awayNum = m.awayTeam.id.replace('team-', '');
          const targetAId = String(teamA.numericId);
          const targetAName = teamA.name.toLowerCase();
          const homeMatchesA = homeNum === targetAId || m.homeTeam.name.toLowerCase().includes(targetAName);
          const awayMatchesA = awayNum === targetAId || m.awayTeam.name.toLowerCase().includes(targetAName);
          const homeMatchesB = homeNum === targetBId || m.homeTeam.name.toLowerCase().includes(targetBName);
          const awayMatchesB = awayNum === targetBId || m.awayTeam.name.toLowerCase().includes(targetBName);

          if ((homeMatchesA && awayMatchesB) || (homeMatchesB && awayMatchesA)) {
            matchedMatchesMap.set(m.id, m);
          }
        }
      }
    }
  }

  // 4. Single Team or Club Search (e.g. "Arsenal", "Real Madrid", "Brazil", "India", "Mohun Bagan")
  if (matchedMatchesMap.size === 0) {
    const teams = await searchEspnTeams(query);
    for (const t of teams.slice(0, 3)) {
      matchedTeamsMap.set(t.id, t);
    }

    if (teams.length > 0) {
      const primaryTeam = teams[0];
      // Fetch current season + previous season schedules for comprehensive past/present match coverage
      const [currentSeason, prevSeason] = await Promise.all([
        fetchEspnTeamSchedule(primaryTeam.numericId),
        fetchEspnTeamSchedule(primaryTeam.numericId, '2024'),
      ]);

      for (const m of [...currentSeason, ...prevSeason]) {
        if (isValidEspnMatch(m)) {
          matchedMatchesMap.set(m.id, m);
          matchedTeamsMap.set(m.homeTeam.id, m.homeTeam);
          matchedTeamsMap.set(m.awayTeam.id, m.awayTeam);
        }
      }
    }
  }

  // 5. Multi-League Scoreboard Query (Today & Yesterday)
  const todayStr = new Date().toISOString().split('T')[0];
  const liveMatches = await fetchEspnMultiLeagueMatches(todayStr);
  const tokens = normalized.split(' ').filter(Boolean);

  for (const match of liveMatches) {
    const homeNorm = normalizeSearchQuery(`${match.homeTeam.name} ${match.homeTeam.shortName || ''} ${match.homeTeam.code || ''}`);
    const awayNorm = normalizeSearchQuery(`${match.awayTeam.name} ${match.awayTeam.shortName || ''} ${match.awayTeam.code || ''}`);
    const compNorm = normalizeSearchQuery(match.competitionName || '');
    const fullText = `${homeNorm} ${awayNorm} ${compNorm}`;

    const matchesAll = tokens.every((tok) => fullText.includes(tok));
    const pairMatch =
      tokens.length >= 2 &&
      ((tokens.some((t) => homeNorm.includes(t)) && tokens.some((t) => awayNorm.includes(t))) ||
        (tokens.some((t) => awayNorm.includes(t)) && tokens.some((t) => homeNorm.includes(t))));

    if (matchesAll || pairMatch || fullText.includes(normalized)) {
      matchedMatchesMap.set(match.id, match);
      matchedTeamsMap.set(match.homeTeam.id, match.homeTeam);
      matchedTeamsMap.set(match.awayTeam.id, match.awayTeam);
    }
  }

  // 6. Enrich top matches with full event summary (boxscore statistics & lineups)
  const matchesList = Array.from(matchedMatchesMap.values());
  const enrichedMatches = await Promise.all(
    matchesList.slice(0, 10).map(async (m) => {
      // If statistics already attached, keep it
      if (m.statistics && m.events && m.events.length > 0) return m;
      try {
        const summary = await fetchEspnEventSummary(m.providerMatchId || m.id);
        if (summary) {
          return {
            ...m,
            statistics: summary.statistics || m.statistics,
            events: summary.events && summary.events.length > 0 ? summary.events : m.events,
            lineups: summary.lineups || m.lineups,
          };
        }
      } catch (e) {
        // ignore
      }
      return m;
    })
  );

  // Combine enriched top matches with the rest
  const finalMatches = [...enrichedMatches, ...matchesList.slice(10)];

  // Also query players if query could be a player name
  let players: any[] = [];
  if (finalMatches.length < 5 && tokens.length <= 3) {
    players = await searchEspnPlayers(query);
  }

  return {
    matches: finalMatches,
    teams: Array.from(matchedTeamsMap.values()),
    players,
    notice,
  };
}
