/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz Real Football Data API Handler
 * Authoritative provider pipeline querying live sports data with zero fake matches.
 */

import { Match, MatchStatus } from '../types/football.js';
import { isNationalTeam } from '../utils/flagUtils.js';
import {
  deduplicateMatches,
  lookupCompetitionMetadata,
  normalizeMatchStatus,
  resolveCompetitionCategory,
  validateMatchIntegrity,
} from '../utils/footballClassification.js';
import { parseEspnEvent, type EspnLeagueMeta } from './espnService.js';

// In-memory cache for live matches (20-second TTL)
const cache = new Map<string, { data: any; timestamp: number }>();
const CACHE_TTL_MS = 20 * 1000;

function getCached(key: string) {
  const cached = cache.get(key);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.data;
  }
  return null;
}

function setCache(key: string, data: any) {
  cache.set(key, { data, timestamp: Date.now() });
}

function levenshtein(a: string, b: string): number {
  const an = a ? a.length : 0;
  const bn = b ? b.length : 0;
  if (an === 0) return bn;
  if (bn === 0) return an;
  const matrix = Array.from({ length: bn + 1 }, () => new Array(an + 1).fill(0));
  for (let i = 0; i <= an; i++) matrix[0][i] = i;
  for (let j = 0; j <= bn; j++) matrix[j][0] = j;
  for (let j = 1; j <= bn; j++) {
    for (let i = 1; i <= an; i++) {
      if (a[i - 1] === b[j - 1]) {
        matrix[j][i] = matrix[j - 1][i - 1];
      } else {
        matrix[j][i] = Math.min(
          matrix[j - 1][i - 1] + 1,
          matrix[j][i - 1] + 1,
          matrix[j - 1][i] + 1
        );
      }
    }
  }
  return matrix[bn][an];
}

export function normalizeQuery(query: string): string {
  if (!query) return '';
  return query
    .toLowerCase()
    .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, ' ')
    .replace(/\b(vs|v|versus|against|and|&)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Fetch and validate real matches from official sports data providers.
 */
export async function fetchRealProviderMatches(dateStr: string): Promise<Match[]> {
  const cacheKey = `matches_${dateStr}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const dateCompact = dateStr.replace(/-/g, '');
  const matches: Match[] = [];
  const seenMatchIds = new Set<string>();

  try {
    // 1. If FOOTBALL_DATA_API_KEY is configured
    if (process.env.FOOTBALL_DATA_API_KEY) {
      try {
        const fdRes = await fetch(
          `https://api.football-data.org/v4/matches?dateFrom=${dateStr}&dateTo=${dateStr}`,
          {
            headers: {
              'X-Auth-Token': process.env.FOOTBALL_DATA_API_KEY,
            },
          }
        );
        if (fdRes.ok) {
          const fdData: any = await fdRes.json();
          if (Array.isArray(fdData.matches)) {
            for (const m of fdData.matches) {
              if (!m.id || !m.homeTeam?.id || !m.awayTeam?.id) continue;
              const providerId = `fd-${m.id}`;
              if (seenMatchIds.has(providerId)) continue;
              seenMatchIds.add(providerId);

              const isLive = m.status === 'IN_PLAY' || m.status === 'PAUSED';
              const isFinished = m.status === 'FINISHED';
              const isScheduled = m.status === 'TIMED' || m.status === 'SCHEDULED';
              const isPostponed = m.status === 'POSTPONED' || m.status === 'SUSPENDED';
              const isCancelled = m.status === 'CANCELLED';

              let status: MatchStatus = 'SCHEDULED';
              if (isLive) status = m.status === 'PAUSED' ? 'HT' : 'LIVE';
              else if (isFinished) status = 'FINISHED';
              else if (isPostponed) status = 'POSTPONED';
              else if (isCancelled) status = 'CANCELLED';

              const matchDateObj = m.utcDate ? new Date(m.utcDate) : new Date(dateStr);
              const hasValidDate = !isNaN(matchDateObj.getTime());
              const matchDate = hasValidDate ? matchDateObj.toISOString().split('T')[0] : dateStr;
              const matchTime = hasValidDate ? matchDateObj.toISOString().slice(11, 16) : '00:00';
              const kickoffTimestamp = hasValidDate ? matchDateObj.getTime() : undefined;
              const compCode = String(m.competition?.code || 'other').toLowerCase();
              const compMeta = lookupCompetitionMetadata({
                leagueId: m.competition?.id ? String(m.competition.id) : undefined,
                slug: compCode,
                name: m.competition?.name,
                homeTeamName: m.homeTeam.name,
                awayTeamName: m.awayTeam.name,
              });
              const compName = compMeta.displayName;
              const homeIsNat = isNationalTeam(m.homeTeam.name, m.area?.name);
              const awayIsNat = isNationalTeam(m.awayTeam.name, m.area?.name);

              const fdMatch: Match = {
                id: providerId,
                providerMatchId: String(m.id),
                leagueId: compMeta.leagueId,
                competitionSlug: compMeta.slug,
                competitionId: compMeta.entry ? `comp-${compMeta.entry.slug}` : compCode,
                competitionName: compName,
                competitionCountry: compMeta.country || m.area?.name || undefined,
                competitionCategory: resolveCompetitionCategory(compName, compCode, homeIsNat, awayIsNat),
                competitionEmblem: m.competition?.emblem || undefined,
                gender: compMeta.gender,
                ageGroup: compMeta.ageGroup,
                competitionScope: compMeta.scope,
                competitionFormat: compMeta.format,
                priorityTier: compMeta.tier,
                sortPriority: compMeta.priority,
                sourceVerified: true,
                statusNormalized: normalizeMatchStatus(status),
                kickoffTimestamp,
                season: String(m.season?.startDate?.split('-')[0] || new Date().getFullYear()),
                round: m.matchday ? `Matchday ${m.matchday}` : undefined,
                date: matchDate,
                time: matchTime,
                timezone: 'UTC',
                status,
                minute: isLive ? m.minute || 45 : undefined,
                homeTeam: {
                  id: `team-${m.homeTeam.id}`,
                  name: m.homeTeam.name,
                  shortName: m.homeTeam.shortName || m.homeTeam.name,
                  code: m.homeTeam.tla || m.homeTeam.name.substring(0, 3).toUpperCase(),
                  crestUrl: m.homeTeam.crest || undefined,
                  country: m.area?.name || '',
                  isNational: homeIsNat,
                },
                awayTeam: {
                  id: `team-${m.awayTeam.id}`,
                  name: m.awayTeam.name,
                  shortName: m.awayTeam.shortName || m.awayTeam.name,
                  code: m.awayTeam.tla || m.awayTeam.name.substring(0, 3).toUpperCase(),
                  crestUrl: m.awayTeam.crest || undefined,
                  country: m.area?.name || '',
                  isNational: awayIsNat,
                },
                score: {
                  home: isScheduled || isPostponed || isCancelled ? null : (m.score?.fullTime?.home ?? null),
                  away: isScheduled || isPostponed || isCancelled ? null : (m.score?.fullTime?.away ?? null),
                  htHome: m.score?.halfTime?.home ?? undefined,
                  htAway: m.score?.halfTime?.away ?? undefined,
                },
                venue: m.venue || '',
                city: m.area?.name || '',
                referee: m.referees?.[0]?.name || undefined,
                events: [],
                ticketInfo: { available: false, providerName: '', ticketUrl: '', officialOrAuthorized: false },
              };
              if (validateMatchIntegrity(fdMatch)) {
                matches.push(fdMatch);
              }
            }
          }
        }
      } catch (e) {
        console.error('Football data org fetch error:', e);
      }
    }

    // 2. Fetch official sports scoreboard feed
    const espnHeaders = {
      'User-Agent': 'Mozilla/5.0 (FootBuzz Football Platform)',
      Accept: 'application/json',
    };
    const scoreboardPath = `/apis/site/v2/sports/soccer/all/scoreboard?dates=${dateCompact}`;
    let res = await fetch(`https://site.web.api.espn.com${scoreboardPath}`, { headers: espnHeaders });
    if (!res.ok) {
      res = await fetch(`https://site.api.espn.com${scoreboardPath}`, { headers: espnHeaders });
    }

    if (res.ok) {
      const data: any = await res.json();
      const firstLeague = Array.isArray(data.leagues) ? data.leagues[0] : undefined;
      const leagueMeta: EspnLeagueMeta = {
        id: firstLeague?.id ? String(firstLeague.id) : undefined,
        slug: firstLeague?.slug || undefined,
        name: firstLeague?.name || undefined,
        emblem: firstLeague?.logos?.[0]?.href || undefined,
        gender: firstLeague?.gender || undefined,
      };
      if (Array.isArray(data.events)) {
        for (const ev of data.events) {
          const parsed = parseEspnEvent(ev, dateStr, leagueMeta);
          if (parsed && !seenMatchIds.has(parsed.id) && validateMatchIntegrity(parsed)) {
            seenMatchIds.add(parsed.id);
            matches.push(parsed);
          }
        }
      }
    }
  } catch (error) {
    console.error('Real provider matches fetch error:', error);
  }

  const deduped = deduplicateMatches(matches);
  setCache(cacheKey, deduped);
  return deduped;
}

export async function fetchRealMatchSummary(providerMatchId: string): Promise<any> {
  const cleanId = providerMatchId.replace(/^(espn-|fd-)/, '');
  const cacheKey = `match_summary_${cleanId}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  try {
    const espnHeaders = {
      'User-Agent': 'Mozilla/5.0 (FootBuzz Football Platform)',
      Accept: 'application/json',
    };
    const summaryPath = `/apis/site/v2/sports/soccer/all/summary?event=${cleanId}`;
    let res = await fetch(`https://site.web.api.espn.com${summaryPath}`, { headers: espnHeaders });
    if (!res.ok) {
      res = await fetch(`https://site.api.espn.com${summaryPath}`, { headers: espnHeaders });
    }

    if (res.ok) {
      const data = await res.json();
      setCache(cacheKey, data);
      return data;
    }
  } catch (err) {
    console.error('Real provider summary error:', err);
  }
  return null;
}
