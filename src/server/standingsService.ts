/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz Live Standings & Top Scorers Service (ESPN Public Telemetry)
 * Strictly validates league slugs against an allowlist to prevent SSRF.
 * Never fabricates points tables, form sequences, or goalscorer figures.
 */

import { OFFICIAL_PROVIDER_COMPETITIONS } from '../services/espnCompetitionService.js';

export interface LiveStandingRow {
  position: number;
  rankChange: number;
  teamId: string;
  providerTeamId: string;
  teamName: string;
  teamShortName: string;
  logoUrl?: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  zoneLabel?: string;
  zoneColor?: string;
}

export interface LiveLeaderRow {
  rank: number;
  playerId: string;
  playerName: string;
  teamName: string;
  teamLogoUrl?: string;
  value: number;
  matches: number | null;
  displayValue: string;
}

export interface LiveLeagueTableResponse {
  leagueSlug: string;
  leagueName: string;
  season?: string;
  standingsName?: string;
  rows: LiveStandingRow[];
  topScorers: LiveLeaderRow[];
  topAssists: LiveLeaderRow[];
  source: 'espn-live' | 'unavailable';
  lastUpdated: string;
  cached: boolean;
}

const COMP_ID_TO_ESPN_SLUG: Record<string, string> = {
  'comp-isl': 'ind.1',
  'comp-pl': 'eng.1',
  'comp-ucl': 'uefa.champions',
  'comp-laliga': 'esp.1',
  'comp-bundesliga': 'ger.1',
  'comp-seriea': 'ita.1',
  'comp-ligue1': 'fra.1',
  'comp-facup': 'eng.fa',
  'comp-copa-america': 'conmebol.america',
  'comp-euro': 'uefa.euro',
  'comp-fifa-worldcup': 'fifa.world',
  'comp-afc-asian-cup': 'afc.asian.cup',
  'comp-libertadores': 'conmebol.libertadores',
  'eng.w.1': 'eng.w.1',
  'usa.nwsl': 'usa.nwsl',
  'esp.w.1': 'esp.w.1',
  'ind.w.1': 'ind.w.1',
  'uefa.wchampions': 'uefa.wchampions',
};

const ALLOWED_SLUGS = new Set<string>([
  ...OFFICIAL_PROVIDER_COMPETITIONS.map((c) => c.slug.toLowerCase()),
  ...Object.values(COMP_ID_TO_ESPN_SLUG).map((s) => s.toLowerCase()),
]);

const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_ENTRIES = 100;
const standingsCache = new Map<string, { data: LiveLeagueTableResponse; expiresAt: number }>();

export function resolveEspnLeagueSlug(input: string): string | null {
  const clean = (input || '').trim().toLowerCase();
  if (!clean) return null;
  if (COMP_ID_TO_ESPN_SLUG[clean]) {
    return COMP_ID_TO_ESPN_SLUG[clean];
  }
  if (ALLOWED_SLUGS.has(clean)) {
    return clean;
  }
  return null;
}

function getCached(slug: string): LiveLeagueTableResponse | null {
  const hit = standingsCache.get(slug);
  if (hit && Date.now() < hit.expiresAt) {
    return { ...hit.data, cached: true };
  }
  if (hit) standingsCache.delete(slug);
  return null;
}

function setCached(slug: string, data: LiveLeagueTableResponse): void {
  if (standingsCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = standingsCache.keys().next().value;
    if (oldestKey) standingsCache.delete(oldestKey);
  }
  standingsCache.set(slug, { data, expiresAt: Date.now() + CACHE_TTL_MS });
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise<T>((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    promise
      .then((v) => {
        clearTimeout(timer);
        resolve(v);
      })
      .catch(() => {
        clearTimeout(timer);
        resolve(fallback);
      });
  });
}

function statNumber(stats: any[], name: string): number {
  const found = stats.find((s) => s?.name === name);
  if (!found) return 0;
  const val = Number(found.value ?? found.displayValue);
  return Number.isFinite(val) ? val : 0;
}

function parseLeaders(statsArray: any[], categoryName: string, limit = 15): LiveLeaderRow[] {
  const cat = (statsArray || []).find((s) => s?.name === categoryName);
  const leaders = Array.isArray(cat?.leaders) ? cat.leaders : [];
  return leaders.slice(0, limit).map((l: any, idx: number) => {
    const displayVal = String(l?.displayValue ?? '');
    const appsMatch = displayVal.match(/Matches:\s*(\d+)/i);
    const athleteId = String(l?.athlete?.id || `leader-${idx + 1}`);
    const teamLogo =
      l?.team?.logos?.[0]?.href || l?.athlete?.team?.logos?.[0]?.href || undefined;
    return {
      rank: idx + 1,
      playerId: athleteId,
      playerName: String(l?.athlete?.displayName || l?.athlete?.fullName || 'Unknown Player'),
      teamName: String(l?.team?.displayName || l?.athlete?.team?.displayName || ''),
      teamLogoUrl: teamLogo,
      value: Number(l?.value) || 0,
      matches: appsMatch ? Number(appsMatch[1]) : null,
      displayValue: displayVal,
    };
  });
}

export async function fetchLeagueStandingsAndLeaders(
  leagueInput: string
): Promise<LiveLeagueTableResponse> {
  const slug = resolveEspnLeagueSlug(leagueInput);
  if (!slug) {
    return {
      leagueSlug: leagueInput,
      leagueName: leagueInput,
      rows: [],
      topScorers: [],
      topAssists: [],
      source: 'unavailable',
      lastUpdated: new Date().toISOString(),
      cached: false,
    };
  }

  const cached = getCached(slug);
  if (cached) return cached;

  const meta = OFFICIAL_PROVIDER_COMPETITIONS.find((c) => c.slug.toLowerCase() === slug);
  const headers = {
    'User-Agent': 'Mozilla/5.0 (FootBuzz Football Platform)',
    Accept: 'application/json',
  };

  const fetchJson = async (apiPath: string): Promise<any> => {
    try {
      const r = await fetch(`https://site.web.api.espn.com${apiPath}`, { headers });
      if (r.ok) return r.json();
    } catch {
      // fall through
    }
    const r2 = await fetch(`https://site.api.espn.com${apiPath}`, { headers });
    return r2.ok ? r2.json() : null;
  };

  const [standingsJson, statsJson] = await Promise.all([
    withTimeout<any>(
      fetchJson(`/apis/v2/sports/soccer/${encodeURIComponent(slug)}/standings`),
      4500,
      null
    ),
    withTimeout<any>(
      fetchJson(`/apis/site/v2/sports/soccer/${encodeURIComponent(slug)}/statistics`),
      4500,
      null
    ),
  ]);

  const rows: LiveStandingRow[] = [];
  const child = standingsJson?.children?.[0];
  const entries = Array.isArray(child?.standings?.entries)
    ? child.standings.entries
    : Array.isArray(standingsJson?.standings?.entries)
    ? standingsJson.standings.entries
    : [];

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    const team = entry?.team;
    const stats = Array.isArray(entry?.stats) ? entry.stats : [];
    if (!team?.displayName && !team?.name) continue;
    const providerTeamId = String(team.id || '');
    const rank = statNumber(stats, 'rank') || i + 1;
    rows.push({
      position: rank,
      rankChange: statNumber(stats, 'rankChange'),
      teamId: providerTeamId ? `team-${providerTeamId}` : `team-${String(team.displayName).toLowerCase().replace(/[^a-z0-9]+/g, '')}`,
      providerTeamId,
      teamName: String(team.displayName || team.name),
      teamShortName: String(team.shortDisplayName || team.displayName || team.name),
      logoUrl: team.logos?.[0]?.href || undefined,
      played: statNumber(stats, 'gamesPlayed'),
      won: statNumber(stats, 'wins'),
      drawn: statNumber(stats, 'ties'),
      lost: statNumber(stats, 'losses'),
      goalsFor: statNumber(stats, 'pointsFor'),
      goalsAgainst: statNumber(stats, 'pointsAgainst'),
      goalDifference: statNumber(stats, 'pointDifferential'),
      points: statNumber(stats, 'points'),
      zoneLabel: entry?.note?.description || undefined,
      zoneColor: entry?.note?.color || undefined,
    });
  }

  rows.sort((a, b) => a.position - b.position);

  const statsArr = Array.isArray(statsJson?.stats) ? statsJson.stats : [];
  const topScorers = parseLeaders(statsArr, 'goalsLeaders', 15);
  const topAssists = parseLeaders(statsArr, 'assistsLeaders', 15);

  const response: LiveLeagueTableResponse = {
    leagueSlug: slug,
    leagueName: String(
      standingsJson?.name || statsJson?.league?.name || meta?.name || slug.toUpperCase()
    ),
    season: String(child?.standings?.seasonDisplayName || statsJson?.season?.displayName || ''),
    standingsName: child?.standings?.name || undefined,
    rows,
    topScorers,
    topAssists,
    source: rows.length > 0 || topScorers.length > 0 ? 'espn-live' : 'unavailable',
    lastUpdated: new Date().toISOString(),
    cached: false,
  };

  if (response.source === 'espn-live') {
    setCached(slug, response);
  }
  return response;
}
