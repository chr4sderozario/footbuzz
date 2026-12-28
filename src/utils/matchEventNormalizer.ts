/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Centralized Football Event & Lineup Normalizer (ESPN / Provider Agnostic)
 *
 * STRICT DATA HONESTY RULES:
 * - Never substitute a team name for a missing player/goalscorer name.
 * - Extract scorer from `participants[0].athlete`, `athletesInvolved[0]`, or `athlete`.
 * - Extract assist from `participants[1].athlete` / `athletesInvolved[1]` ONLY on goals
 *   and ONLY when distinct from the scorer.
 * - Extract substitution order verified against ESPN live payloads:
 *   `participants[0]` = incoming player (subbed IN)
 *   `participants[1]` = outgoing player (subbed OUT)
 * - Never fabricate coach names ("Manager" / "Head Coach"), ratings, or stats.
 * - Parse stoppage time accurately ("90'+1'", "45+2'", addedClock).
 */

import type { EventType, LineupPlayer, MatchEvent, MatchLineups, TeamLineup } from '../types/football.js';

export interface ParsedClock {
  minute: number;
  addedTime?: number;
  display: string;
}

/**
 * Parses ESPN/provider clock objects or strings like "90'+1'", "45'+2", "67'", 5400 into
 * structured minute, optional addedTime, and clean display text.
 */
export function parseMatchClock(rawClock: any, rawAddedClock?: any): ParsedClock {
  const displayRaw =
    typeof rawClock === 'object' && rawClock !== null
      ? String(rawClock.displayValue ?? '').trim()
      : String(rawClock ?? '').trim();

  // Check for "90'+1'" or "90+1'" or "45'+2"
  const stoppageMatch = displayRaw.match(/(\d+)\s*'?\s*\+\s*(\d+)\s*'?/);
  if (stoppageMatch) {
    const minute = parseInt(stoppageMatch[1], 10) || 0;
    const added = parseInt(stoppageMatch[2], 10) || 0;
    return {
      minute,
      addedTime: added > 0 ? added : undefined,
      display: added > 0 ? `${minute}+${added}'` : `${minute}'`,
    };
  }

  // Standard "67'" or "67"
  const singleMatch = displayRaw.match(/^(\d+)\s*'?$/);
  let minute = 0;
  if (singleMatch) {
    minute = parseInt(singleMatch[1], 10) || 0;
  } else if (typeof rawClock === 'object' && rawClock !== null && typeof rawClock.value === 'number') {
    minute = rawClock.value > 150 ? Math.floor(rawClock.value / 60) : Math.floor(rawClock.value);
  } else if (typeof rawClock === 'number') {
    minute = rawClock > 150 ? Math.floor(rawClock / 60) : Math.floor(rawClock);
  }

  // Check explicit addedClock field from ESPN header.details
  let addedTime: number | undefined;
  const addedRaw =
    typeof rawAddedClock === 'object' && rawAddedClock !== null
      ? rawAddedClock.displayValue ?? rawAddedClock.value
      : rawAddedClock;
  if (addedRaw !== undefined && addedRaw !== null && String(addedRaw).trim() !== '') {
    const parsedAdded = parseInt(String(addedRaw).replace(/[^\d]/g, ''), 10);
    if (Number.isFinite(parsedAdded) && parsedAdded > 0) {
      // Header addedClock.value is in seconds (e.g. 59) while displayValue is minutes (e.g. "1")
      addedTime =
        typeof rawAddedClock === 'object' &&
        rawAddedClock?.displayValue &&
        parseInt(String(rawAddedClock.displayValue), 10) > 0
          ? parseInt(String(rawAddedClock.displayValue), 10)
          : parsedAdded > 30
          ? Math.max(1, Math.round(parsedAdded / 60))
          : parsedAdded;
    }
  }

  return {
    minute,
    addedTime,
    display: addedTime ? `${minute}+${addedTime}'` : `${minute}'`,
  };
}

function cleanAthleteName(athlete: any, knownTeamNames: string[] = []): string | undefined {
  if (!athlete || typeof athlete !== 'object') return undefined;
  const candidate = String(
    athlete.fullName || athlete.displayName || athlete.name || athlete.shortName || ''
  ).trim();
  if (!candidate) return undefined;

  const lower = candidate.toLowerCase();
  // Guardrail: reject values that are literally a team name
  for (const team of knownTeamNames) {
    const t = String(team || '').trim().toLowerCase();
    if (t && t === lower) return undefined;
  }
  // Reject generic placeholders
  if (/^(player\s*\d*|unknown|n\/a|tbd|manager|head coach|team)$/i.test(candidate)) {
    return undefined;
  }
  return candidate;
}

function extractParticipants(raw: any): any[] {
  if (Array.isArray(raw?.participants) && raw.participants.length > 0) {
    return raw.participants
      .map((p: any) => (p && typeof p === 'object' ? p.athlete || p : null))
      .filter(Boolean);
  }
  if (Array.isArray(raw?.athletesInvolved) && raw.athletesInvolved.length > 0) {
    return raw.athletesInvolved.filter(Boolean);
  }
  if (raw?.athlete && typeof raw.athlete === 'object') {
    return [raw.athlete];
  }
  return [];
}

function classifyEventType(d: any): {
  type: EventType | null;
  isPenalty: boolean;
  isOwnGoal: boolean;
  isDisallowed: boolean;
  isVar: boolean;
} {
  const typeId = String(d?.type?.id ?? '');
  const typeText = String(d?.type?.text ?? '').toLowerCase();
  const typeSlug = String(d?.type?.type ?? '').toLowerCase();
  const typeName = String(d?.type?.name ?? '').toLowerCase();
  const bodyText = String(d?.text ?? d?.description ?? d?.shortText ?? '').toLowerCase();
  const combined = `${typeText} ${typeSlug} ${typeName} ${bodyText}`;

  const isDisallowed =
    combined.includes('disallowed') ||
    combined.includes('goal overturned') ||
    combined.includes('no goal') ||
    combined.includes('ruled out') ||
    typeSlug.includes('disallowed');

  const isVar =
    typeText.includes('var') ||
    typeSlug.includes('var') ||
    combined.includes('video assistant referee') ||
    combined.includes('var decision') ||
    combined.includes('var check');

  if (isDisallowed) {
    return { type: 'DISALLOWED_GOAL', isPenalty: false, isOwnGoal: false, isDisallowed: true, isVar: isVar || true };
  }

  if (isVar && d?.scoringPlay !== true) {
    return { type: 'VAR_DECISION', isPenalty: false, isOwnGoal: false, isDisallowed: false, isVar: true };
  }

  const isMissedPenalty =
    combined.includes('penalty missed') ||
    combined.includes('missed penalty') ||
    combined.includes('penalty saved') ||
    typeSlug.includes('penalty-missed') ||
    typeId === '98';
  if (isMissedPenalty) {
    return { type: 'MISSED_PENALTY', isPenalty: true, isOwnGoal: false, isDisallowed: false, isVar: false };
  }

  const isOwnGoal =
    Boolean(d?.ownGoal) ||
    typeText.includes('own goal') ||
    typeSlug.includes('own-goal') ||
    bodyText.includes('own goal') ||
    typeId === '97';

  const isPenalty =
    Boolean(d?.penaltyKick) ||
    typeText.includes('penalty') ||
    typeSlug.includes('penalty') ||
    (d?.scoringPlay === true && bodyText.includes('converts the penalty'));

  const isRed =
    Boolean(d?.redCard) ||
    typeId === '93' ||
    typeId === '52' ||
    typeId === '95' ||
    typeSlug.includes('red-card') ||
    typeSlug.includes('yellow-red') ||
    typeText.includes('red card') ||
    typeText.includes('second yellow') ||
    typeName.includes('red card');

  const isYellow =
    !isRed &&
    (typeId === '94' ||
      typeId === '51' ||
      typeSlug.includes('yellow-card') ||
      typeText.includes('yellow card') ||
      typeName.includes('yellow card'));

  const isSub =
    typeId === '76' ||
    typeId === '11' ||
    typeSlug.includes('substitution') ||
    typeText.includes('substitution') ||
    typeName.includes('substitution');

  const isGoal =
    d?.scoringPlay === true ||
    typeId === '70' ||
    typeId === '97' ||
    typeId === '137' ||
    typeSlug === 'goal' ||
    typeSlug.includes('goal---') ||
    typeSlug.includes('penalty---scored') ||
    typeText === 'goal' ||
    typeText.includes('goal -') ||
    typeText.includes('penalty - scored') ||
    typeText.includes('own goal');

  if (isRed) return { type: 'RED_CARD', isPenalty: false, isOwnGoal: false, isDisallowed: false, isVar: false };
  if (isYellow) return { type: 'YELLOW_CARD', isPenalty: false, isOwnGoal: false, isDisallowed: false, isVar: false };
  if (isSub) return { type: 'SUBSTITUTION', isPenalty: false, isOwnGoal: false, isDisallowed: false, isVar: false };
  if (isOwnGoal && isGoal) return { type: 'OWN_GOAL', isPenalty: false, isOwnGoal: true, isDisallowed: false, isVar: false };
  if (isPenalty && isGoal) return { type: 'PENALTY_GOAL', isPenalty: true, isOwnGoal: false, isDisallowed: false, isVar: false };
  if (isGoal) return { type: 'GOAL', isPenalty: false, isOwnGoal: false, isDisallowed: false, isVar: false };

  return { type: null, isPenalty: false, isOwnGoal: false, isDisallowed: false, isVar: false };
}

/**
 * Extracts a reliable assist name from event commentary text ONLY if explicitly stated
 * as "Assisted by <Name>." — never guesses.
 */
function extractAssistFromText(text: string | undefined, scorerName: string | undefined): string | undefined {
  if (!text) return undefined;
  const match = text.match(/Assisted by\s+([^.,;]+?)(?:\s+with\b|\s+following\b|\s+from\b|[.,;]|$)/i);
  if (!match) return undefined;
  const candidate = match[1].trim();
  if (!candidate || candidate.length < 2 || candidate.length > 60) return undefined;
  if (scorerName && candidate.toLowerCase() === scorerName.toLowerCase()) return undefined;
  return candidate;
}

function isGoalEventType(type: EventType): boolean {
  return type === 'GOAL' || type === 'PENALTY_GOAL' || type === 'OWN_GOAL';
}

function buildCompactEventDetail(
  type: EventType,
  rawText: string | undefined,
  assistName?: string,
  playerIn?: string,
  playerOut?: string
): string | undefined {
  if (type === 'PENALTY_GOAL') return 'Penalty';
  if (type === 'OWN_GOAL') return 'Own Goal';
  if (type === 'DISALLOWED_GOAL') return 'Goal Disallowed (VAR)';
  if (type === 'MISSED_PENALTY') return 'Missed Penalty';
  if (type === 'VAR_DECISION') return rawText?.trim() || 'VAR Review';
  if (type === 'YELLOW_CARD') return 'Yellow Card';
  if (type === 'RED_CARD') {
    const low = (rawText || '').toLowerCase();
    return low.includes('second yellow') ? 'Second Yellow / Red Card' : 'Red Card';
  }
  if (type === 'SUBSTITUTION') {
    if (playerIn && playerOut) return `${playerIn} on for ${playerOut}`;
    return 'Substitution';
  }
  if (isGoalEventType(type)) {
    const low = (rawText || '').toLowerCase();
    if (low.includes('header')) return assistName ? `Header` : 'Header';
    if (low.includes('free kick')) return 'Free Kick';
    return undefined;
  }
  return rawText?.trim() || undefined;
}

export interface NormalizeEventsInput {
  keyEvents?: any[];
  headerDetails?: any[];
  plays?: any[];
  homeTeamId: string;
  homeTeamName: string;
  awayTeamId: string;
  awayTeamName: string;
}

/**
 * Merges and normalizes ESPN `keyEvents`, `header.competitions[0].details`, and `plays`.
 * Deduplicates matching events so a goal reported in both `header.details` and `keyEvents`
 * appears exactly once, enriched with the richest verified fields.
 */
export function normalizeEspnEvents(input: NormalizeEventsInput): MatchEvent[] {
  const {
    keyEvents = [],
    headerDetails = [],
    plays = [],
    homeTeamId,
    homeTeamName,
    awayTeamId,
    awayTeamName,
  } = input;

  const cleanHomeId = String(homeTeamId || '').replace(/^team-/, '');
  const cleanAwayId = String(awayTeamId || '').replace(/^team-/, '');
  const teamNames = [homeTeamName, awayTeamName].filter(Boolean);

  // Order matters: keyEvents first (richest metadata: text, assists, subs, cards, VAR),
  // then headerDetails (adds explicit penaltyKick / ownGoal / addedClock flags or missed goals),
  // then plays fallback only when both above are empty.
  const combined: Array<{ raw: any; source: 'keyEvents' | 'headerDetails' | 'plays' }> = [];
  if (Array.isArray(keyEvents)) {
    for (const raw of keyEvents) combined.push({ raw, source: 'keyEvents' });
  }
  if (Array.isArray(headerDetails)) {
    for (const raw of headerDetails) combined.push({ raw, source: 'headerDetails' });
  }
  if (combined.length === 0 && Array.isArray(plays)) {
    for (const raw of plays) combined.push({ raw, source: 'plays' });
  }

  const normalized: MatchEvent[] = [];

  for (let idx = 0; idx < combined.length; idx++) {
    const { raw: d, source } = combined[idx];
    if (!d || typeof d !== 'object') continue;

    // Skip penalty shootout kick markers mixed into regular events unless explicitly marked
    if (d.shootout === true && d.scoringPlay !== true) continue;

    const classification = classifyEventType(d);
    if (!classification.type) continue;

    const rawTeamId = String(d.team?.id ?? '').replace(/^team-/, '');
    const isHomeTeam = rawTeamId
      ? rawTeamId === cleanHomeId
      : d.team?.displayName
      ? d.team.displayName.toLowerCase() === homeTeamName.toLowerCase()
      : false;
    const teamId = rawTeamId ? `team-${rawTeamId}` : isHomeTeam ? `team-${cleanHomeId}` : `team-${cleanAwayId}`;
    const teamName =
      d.team?.displayName ||
      (isHomeTeam ? homeTeamName : awayTeamName) ||
      '';

    const clock = parseMatchClock(d.clock ?? d.time, d.addedClock);
    const participants = extractParticipants(d);
    const primaryAthlete = participants[0];
    const secondaryAthlete = participants[1];

    const primaryName = cleanAthleteName(primaryAthlete, teamNames);
    const primaryId = primaryAthlete?.id ? `p-${primaryAthlete.id}` : undefined;
    const secondaryName = cleanAthleteName(secondaryAthlete, teamNames);
    const secondaryId = secondaryAthlete?.id ? `p-${secondaryAthlete.id}` : undefined;

    let playerName = primaryName || '';
    let playerId = primaryId;
    let assistPlayerName: string | undefined;
    let assistPlayerId: string | undefined;
    let playerInName: string | undefined;
    let playerInId: string | undefined;
    let playerOutName: string | undefined;
    let playerOutId: string | undefined;

    const rawText = typeof d.text === 'string' ? d.text : typeof d.description === 'string' ? d.description : undefined;

    if (classification.type === 'SUBSTITUTION') {
      // Verified against live ESPN payloads (Real Madrid & Mohun Bagan):
      // participants[0] = subbedIn (incoming player)
      // participants[1] = subbedOut (outgoing player)
      playerInName = primaryName;
      playerInId = primaryId;
      playerOutName = secondaryName;
      playerOutId = secondaryId;
      playerName = playerInName || playerOutName || '';
      playerId = playerInId || playerOutId;
    } else if (isGoalEventType(classification.type)) {
      if (
        secondaryName &&
        (!primaryName || secondaryName.toLowerCase() !== primaryName.toLowerCase()) &&
        classification.type !== 'OWN_GOAL' &&
        classification.type !== 'PENALTY_GOAL'
      ) {
        assistPlayerName = secondaryName;
        assistPlayerId = secondaryId;
      } else if (classification.type === 'GOAL') {
        const textAssist = extractAssistFromText(rawText, primaryName);
        if (textAssist) assistPlayerName = textAssist;
      }
    }

    const detail = buildCompactEventDetail(
      classification.type,
      rawText,
      assistPlayerName,
      playerInName,
      playerOutName
    );

    const eventType = classification.type;

    // Deduplicate identical events across keyEvents & headerDetails
    const existing = normalized.find((ev) => {
      if (ev.id === `ev-${d.id}` && d.id) return true;
      const sameMinute = Math.abs(ev.minute - clock.minute) <= 1;
      const sameTeam = ev.teamId === teamId || ev.isHomeTeam === isHomeTeam;
      const sameKind =
        ev.type === eventType ||
        (isGoalEventType(ev.type) && isGoalEventType(eventType));
      if (!sameMinute || !sameTeam || !sameKind) return false;
      if (ev.playerId && playerId) return ev.playerId === playerId;
      if (ev.playerName && playerName) {
        return ev.playerName.toLowerCase() === playerName.toLowerCase();
      }
      return ev.minute === clock.minute && (ev.addedTime || 0) === (clock.addedTime || 0);
    });

    if (existing) {
      // Enrich existing event with any missing verified fields from headerDetails/keyEvents
      if (!existing.playerName && playerName) {
        existing.playerName = playerName;
        existing.playerId = playerId;
      }
      if (!existing.assistPlayerName && assistPlayerName) {
        existing.assistPlayerName = assistPlayerName;
        existing.assistPlayerId = assistPlayerId;
      }
      if (!existing.addedTime && clock.addedTime) {
        existing.addedTime = clock.addedTime;
        existing.clockDisplay = clock.display;
      }
      if (classification.isPenalty && existing.type === 'GOAL') {
        existing.type = 'PENALTY_GOAL';
        existing.isPenalty = true;
        existing.detail = 'Penalty';
      }
      if (classification.isOwnGoal && existing.type === 'GOAL') {
        existing.type = 'OWN_GOAL';
        existing.isOwnGoal = true;
        existing.detail = 'Own Goal';
      }
      if (!existing.description && rawText) {
        existing.description = rawText;
      }
      continue;
    }

    normalized.push({
      id: `ev-${d.id || `${source}-${clock.minute}-${clock.addedTime || 0}-${idx}`}`,
      minute: clock.minute,
      addedTime: clock.addedTime,
      clockDisplay: clock.display,
      type: classification.type,
      teamId,
      teamName,
      playerId,
      playerName, // Empty string ONLY if genuinely absent from provider — UI renders "Goal" instead of team name!
      assistPlayerId,
      assistPlayerName,
      playerInId,
      playerInName,
      playerOutId,
      playerOutName,
      detail,
      description: rawText,
      isHomeTeam,
      isPenalty: classification.isPenalty || undefined,
      isOwnGoal: classification.isOwnGoal || undefined,
      isDisallowed: classification.isDisallowed || undefined,
      isVar: classification.isVar || undefined,
      sourceVerified: Boolean(d?.source?.id || d?.id),
    });
  }

  // Sort chronologically (minute, then stoppage time)
  normalized.sort((a, b) => {
    if (a.minute !== b.minute) return a.minute - b.minute;
    return (a.addedTime || 0) - (b.addedTime || 0);
  });

  return normalized;
}

/**
 * Formats a match event minute including stoppage time ("90+1'").
 */
export function formatEventMinute(ev: Pick<MatchEvent, 'minute' | 'addedTime' | 'clockDisplay'>): string {
  if (ev.clockDisplay) return ev.clockDisplay;
  if (ev.addedTime && ev.addedTime > 0) return `${ev.minute}+${ev.addedTime}'`;
  return `${ev.minute}'`;
}

/**
 * Returns the truthful display label for an event's primary actor.
 * NEVER falls back to team name.
 */
export function getEventActorLabel(ev: MatchEvent, teamNames: string[] = []): string {
  const candidate = (ev.playerName || '').trim();
  const isTeamName =
    candidate &&
    teamNames.some((t) => t && t.trim().toLowerCase() === candidate.toLowerCase());

  if (candidate && !isTeamName) return candidate;

  switch (ev.type) {
    case 'PENALTY_GOAL':
      return 'Penalty Goal';
    case 'OWN_GOAL':
      return 'Own Goal';
    case 'DISALLOWED_GOAL':
      return 'Disallowed Goal';
    case 'MISSED_PENALTY':
      return 'Missed Penalty';
    case 'YELLOW_CARD':
      return 'Yellow Card';
    case 'RED_CARD':
      return 'Red Card';
    case 'SUBSTITUTION':
      return 'Substitution';
    case 'VAR_DECISION':
      return 'VAR Decision';
    case 'GOAL':
    default:
      return 'Goal';
  }
}

function parseNumericStat(stats: any[] | undefined, statName: string): number | undefined {
  if (!Array.isArray(stats)) return undefined;
  const found = stats.find((s: any) => s?.name === statName);
  if (!found) return undefined;
  const val = typeof found.value === 'number' ? found.value : parseFloat(String(found.displayValue ?? ''));
  return Number.isFinite(val) ? val : undefined;
}

function normalizeCoachName(rawCoach: any): string {
  if (!rawCoach) return '';
  if (typeof rawCoach === 'string') return rawCoach.trim();
  if (Array.isArray(rawCoach) && rawCoach.length > 0) {
    const first = rawCoach[0];
    if (typeof first === 'string') return first.trim();
    return String(first?.displayName || first?.fullName || first?.name || '').trim();
  }
  if (typeof rawCoach === 'object') {
    return String(rawCoach.displayName || rawCoach.fullName || rawCoach.name || '').trim();
  }
  return '';
}

/**
 * Extracts verified lineups from ESPN `rosters` without inventing coach names,
 * player names, ratings, or fake tactical coordinates.
 */
export function normalizeEspnLineups(
  rawRosters: any[] | undefined,
  homeTeamId: string,
  homeTeamName: string,
  awayTeamId: string,
  awayTeamName: string
): MatchLineups | undefined {
  if (!Array.isArray(rawRosters) || rawRosters.length < 2) return undefined;

  const cleanHomeId = String(homeTeamId || '').replace(/^team-/, '');
  const cleanAwayId = String(awayTeamId || '').replace(/^team-/, '');

  const homeRoster =
    rawRosters.find((r: any) => String(r?.team?.id || '') === cleanHomeId) ||
    rawRosters.find((r: any) => r?.homeAway === 'home') ||
    rawRosters[0];
  const awayRoster =
    rawRosters.find((r: any) => String(r?.team?.id || '') === cleanAwayId) ||
    rawRosters.find((r: any) => r?.homeAway === 'away') ||
    rawRosters[1];

  const parseSide = (roster: any, isHome: boolean): TeamLineup => {
    const teamLabel = isHome ? homeTeamName : awayTeamName;
    const rawList = Array.isArray(roster?.roster) ? roster.roster : [];
    const starting = rawList.filter((p: any) => p?.starter === true);
    const bench = rawList.filter((p: any) => p?.starter === false);

    // Never invent "Manager" or "Head Coach" placeholders
    const rawCoach = normalizeCoachName(roster?.coach);
    const coach = /^(manager|head coach|coach|unknown|n\/a|tbd)$/i.test(rawCoach) ? '' : rawCoach;

    const formatPlayer = (p: any, idx: number): LineupPlayer => {
      const jerseyRaw = parseInt(String(p?.jersey ?? p?.athlete?.jersey ?? '0'), 10);
      const jerseyNum = Number.isFinite(jerseyRaw) && jerseyRaw > 0 ? jerseyRaw : 0;

      const rawName = cleanAthleteName(p?.athlete || p, [teamLabel, homeTeamName, awayTeamName]);
      const name = rawName || (jerseyNum > 0 ? `#${jerseyNum}` : 'Unknown Player');
      const shortName =
        typeof p?.athlete?.shortName === 'string' && p.athlete.shortName.trim()
          ? p.athlete.shortName.trim()
          : undefined;

      const goals = parseNumericStat(p?.stats, 'totalGoals');
      const assists = parseNumericStat(p?.stats, 'goalAssists');
      const yellowCards = parseNumericStat(p?.stats, 'yellowCards');
      const redCards = parseNumericStat(p?.stats, 'redCards');
      const saves = parseNumericStat(p?.stats, 'saves');
      const shots = parseNumericStat(p?.stats, 'totalShots');
      const shotsOnTarget = parseNumericStat(p?.stats, 'shotsOnTarget');
      const foulsCommitted = parseNumericStat(p?.stats, 'foulsCommitted');
      const foulsSuffered = parseNumericStat(p?.stats, 'foulsSuffered');
      const ownGoals = parseNumericStat(p?.stats, 'ownGoals');
      const goalsConceded = parseNumericStat(p?.stats, 'goalsConceded');

      const headshotHref =
        typeof p?.athlete?.headshot?.href === 'string' && p.athlete.headshot.href.startsWith('https://')
          ? p.athlete.headshot.href
          : undefined;

      const formationPlaceRaw = parseInt(String(p?.formationPlace ?? ''), 10);
      const formationPlace =
        Number.isFinite(formationPlaceRaw) && formationPlaceRaw > 0 ? formationPlaceRaw : undefined;

      return {
        playerId: `p-${p?.athlete?.id || `${isHome ? 'h' : 'a'}-${jerseyNum}-${idx}`}`,
        providerPlayerId: p?.athlete?.id ? String(p.athlete.id) : undefined,
        name,
        shortName,
        number: jerseyNum,
        shirtNumber: jerseyNum,
        position: p?.position?.abbreviation || p?.athlete?.position?.abbreviation || 'MF',
        role: p?.position?.displayName || p?.position?.name || undefined,
        formationPlace,
        photoUrl: headshotHref,
        isCaptain: Boolean(p?.captain),
        isSubstituted: Boolean(p?.subbedOut || p?.subbedIn),
        subbedIn: Boolean(p?.subbedIn),
        subbedOut: Boolean(p?.subbedOut),
        goals: goals && goals > 0 ? goals : undefined,
        assists: assists && assists > 0 ? assists : undefined,
        yellowCards: yellowCards && yellowCards > 0 ? yellowCards : undefined,
        redCards: redCards && redCards > 0 ? redCards : undefined,
        matchStats: Array.isArray(p?.stats)
          ? {
              goals: goals ?? 0,
              assists: assists ?? 0,
              shots: shots ?? 0,
              shotsOnTarget: shotsOnTarget ?? 0,
              saves: saves ?? undefined,
              foulsCommitted: foulsCommitted ?? 0,
              foulsSuffered: foulsSuffered ?? 0,
              yellowCards: yellowCards ?? 0,
              redCards: redCards ?? 0,
              ownGoals: ownGoals ?? 0,
              goalsConceded: goalsConceded ?? undefined,
            }
          : undefined,
      };
    };

    const formation =
      typeof roster?.formation === 'string' && roster.formation.trim() && roster.formation.trim() !== '—'
        ? roster.formation.trim()
        : '';

    return {
      formation,
      coach,
      startingXI: starting.map(formatPlayer),
      bench: bench.map(formatPlayer),
    };
  };

  return {
    home: parseSide(homeRoster, true),
    away: parseSide(awayRoster, false),
  };
}
