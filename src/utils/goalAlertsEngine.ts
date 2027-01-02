/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz Live Goal Alerts & Web Notification Engine
 *
 * Honest browser/PWA alert system built on the Web Notifications API and
 * ServiceWorkerRegistration.showNotification. Never fabricates events or scores.
 */

import type { InAppNotification, Match, MatchEvent } from '../types/football';
import {
  buildMatchSlugFromMatch,
  getCanonicalMatchUrl,
  OFFICIAL_PUBLIC_DOMAIN,
} from './urlArchitecture';

export type AlertPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';

export interface NotificationPreferenceFlags {
  goals: boolean;
  redCards: boolean;
  fullTime: boolean;
  lineups: boolean;
  kickoffSoon: boolean;
  favoriteTeamOnly: boolean;
}

export interface MatchScoreSnapshot {
  matchId: string;
  status: Match['status'];
  homeScore: number;
  awayScore: number;
  homePen: number | null;
  awayPen: number | null;
  redCardCount: number;
  hasLineups: boolean;
  minute?: number;
}

export interface GoalAlertEvent {
  dedupeKey: string;
  type: InAppNotification['type'];
  title: string;
  body: string;
  matchId: string;
  canonicalUrl: string;
  tag: string;
  timestamp: number;
}

export function getAlertPermissionState(
  win: typeof window | undefined = typeof window !== 'undefined' ? window : undefined
): AlertPermissionState {
  if (!win || !('Notification' in win) || typeof win.Notification?.permission !== 'string') {
    return 'unsupported';
  }
  const perm = win.Notification.permission;
  if (perm === 'granted' || perm === 'denied' || perm === 'default') {
    return perm;
  }
  return 'unsupported';
}

export async function requestGoalAlertPermission(
  win: typeof window | undefined = typeof window !== 'undefined' ? window : undefined
): Promise<AlertPermissionState> {
  const current = getAlertPermissionState(win);
  if (current === 'unsupported') return 'unsupported';
  if (current === 'granted' || current === 'denied') return current;
  try {
    const result = await win!.Notification.requestPermission();
    if (result === 'granted' || result === 'denied' || result === 'default') {
      return result;
    }
    return 'unsupported';
  } catch {
    return getAlertPermissionState(win);
  }
}

function countRedCards(events?: MatchEvent[]): number {
  if (!Array.isArray(events)) return 0;
  return events.filter((e) => e.type === 'RED_CARD').length;
}

function parseNumericScore(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const parsed = Number(val);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

export function createMatchSnapshot(match: Match): MatchScoreSnapshot {
  const homePen =
    match.penaltyScore && match.penaltyScore.home !== null && match.penaltyScore.home !== undefined
      ? parseNumericScore(match.penaltyScore.home)
      : null;
  const awayPen =
    match.penaltyScore && match.penaltyScore.away !== null && match.penaltyScore.away !== undefined
      ? parseNumericScore(match.penaltyScore.away)
      : null;
  const hasLineups = Boolean(
    match.lineups &&
      (match.lineups.home?.startingXI?.length || match.lineups.away?.startingXI?.length)
  );

  return {
    matchId: match.id,
    status: match.status,
    homeScore: parseNumericScore(match.score?.home),
    awayScore: parseNumericScore(match.score?.away),
    homePen,
    awayPen,
    redCardCount: countRedCards(match.events),
    hasLineups,
    minute: match.minute,
  };
}

export function createScoreSnapshotMap(matches: Match[]): Map<string, MatchScoreSnapshot> {
  const map = new Map<string, MatchScoreSnapshot>();
  for (const m of matches) {
    if (m && m.id) {
      map.set(m.id, createMatchSnapshot(m));
    }
  }
  return map;
}

function matchesTeamFilter(match: Match, favoriteTeamIds: string[]): boolean {
  if (!favoriteTeamIds.length) return false;
  const set = new Set(favoriteTeamIds.map((id) => String(id).toLowerCase()));
  const candidates = [
    match.homeTeam?.id,
    match.awayTeam?.id,
    match.homeTeam?.shortName,
    match.awayTeam?.shortName,
  ]
    .filter(Boolean)
    .map((v) => String(v).toLowerCase());
  return candidates.some((c) => set.has(c));
}

function sanitizeCanonicalMatchUrl(match: Match, overrideFn?: (m: Match) => string): string {
  const raw = overrideFn ? overrideFn(match) : getCanonicalMatchUrl(buildMatchSlugFromMatch(match));
  if (raw.startsWith(OFFICIAL_PUBLIC_DOMAIN)) {
    return raw;
  }
  return getCanonicalMatchUrl(buildMatchSlugFromMatch(match));
}

export function diffLiveScoresForAlerts(params: {
  prevMap: Map<string, MatchScoreSnapshot>;
  currentMatches: Match[];
  watchedMatchIds: string[];
  favoriteTeamIds: string[];
  preferences: NotificationPreferenceFlags;
  emittedKeys: Set<string>;
  getMatchUrl?: (match: Match) => string;
  now?: number;
}): { alerts: GoalAlertEvent[]; nextMap: Map<string, MatchScoreSnapshot> } {
  const {
    prevMap,
    currentMatches,
    watchedMatchIds,
    favoriteTeamIds,
    preferences,
    emittedKeys,
    getMatchUrl,
    now = Date.now(),
  } = params;

  const watchedSet = new Set(watchedMatchIds);
  const alerts: GoalAlertEvent[] = [];
  const nextMap = new Map<string, MatchScoreSnapshot>(prevMap);

  const pushAlert = (alert: GoalAlertEvent) => {
    if (emittedKeys.has(alert.dedupeKey)) return;
    emittedKeys.add(alert.dedupeKey);
    alerts.push(alert);
  };

  for (const match of currentMatches) {
    if (!match || !match.id) continue;
    const curr = createMatchSnapshot(match);
    const prev = prevMap.get(match.id);
    nextMap.set(match.id, curr);

    if (!prev) continue; // First sighting establishes baseline without spamming alerts

    const isWatched = watchedSet.has(match.id);
    const isFavTeam = matchesTeamFilter(match, favoriteTeamIds);

    if (preferences.favoriteTeamOnly && !isFavTeam && !isWatched) {
      continue;
    }
    if (!isWatched && !isFavTeam) {
      continue;
    }

    const homeName = match.homeTeam?.shortName || match.homeTeam?.name || 'Home';
    const awayName = match.awayTeam?.shortName || match.awayTeam?.name || 'Away';
    const scoreLine = `${homeName} ${curr.homeScore}–${curr.awayScore} ${awayName}`;
    const canonicalUrl = sanitizeCanonicalMatchUrl(match, getMatchUrl);
    const minSuffix = curr.minute ? ` (${curr.minute}')` : '';

    // 1. Kickoff transition: SCHEDULED -> LIVE
    if (preferences.kickoffSoon && prev.status === 'SCHEDULED' && curr.status === 'LIVE') {
      pushAlert({
        dedupeKey: `ko:${match.id}`,
        type: 'KICKOFF_SOON',
        title: `Kickoff: ${homeName} vs ${awayName}`,
        body: `${match.competitionName} is now underway.`,
        matchId: match.id,
        canonicalUrl,
        tag: `footbuzz-ko-${match.id}`,
        timestamp: now,
      });
    }

    // 2. Goal scored (home or away increased)
    if (preferences.goals && (curr.status === 'LIVE' || curr.status === 'HT' || curr.status === 'FINISHED')) {
      if (curr.homeScore > prev.homeScore) {
        pushAlert({
          dedupeKey: `goal:${match.id}:${curr.homeScore}-${curr.awayScore}`,
          type: 'GOAL',
          title: `GOAL! ${homeName}${minSuffix}`,
          body: `${scoreLine} · ${match.competitionName}`,
          matchId: match.id,
          canonicalUrl,
          tag: `footbuzz-goal-${match.id}-${curr.homeScore}-${curr.awayScore}`,
          timestamp: now,
        });
      } else if (curr.awayScore > prev.awayScore) {
        pushAlert({
          dedupeKey: `goal:${match.id}:${curr.homeScore}-${curr.awayScore}`,
          type: 'GOAL',
          title: `GOAL! ${awayName}${minSuffix}`,
          body: `${scoreLine} · ${match.competitionName}`,
          matchId: match.id,
          canonicalUrl,
          tag: `footbuzz-goal-${match.id}-${curr.homeScore}-${curr.awayScore}`,
          timestamp: now,
        });
      }

      // Penalty shootout update
      const prevPenTotal = (prev.homePen ?? 0) + (prev.awayPen ?? 0);
      const currPenTotal = (curr.homePen ?? 0) + (curr.awayPen ?? 0);
      if (curr.homePen !== null && curr.awayPen !== null && currPenTotal > prevPenTotal) {
        pushAlert({
          dedupeKey: `pen:${match.id}:${curr.homePen}-${curr.awayPen}`,
          type: 'GOAL',
          title: `Penalties: ${homeName} ${curr.homePen}–${curr.awayPen} ${awayName}`,
          body: `${scoreLine} (Pens) · ${match.competitionName}`,
          matchId: match.id,
          canonicalUrl,
          tag: `footbuzz-pen-${match.id}-${curr.homePen}-${curr.awayPen}`,
          timestamp: now,
        });
      }
    }

    // 3. Red card detected
    if (preferences.redCards && curr.redCardCount > prev.redCardCount) {
      pushAlert({
        dedupeKey: `red:${match.id}:${curr.redCardCount}`,
        type: 'RED_CARD',
        title: `Red Card: ${homeName} vs ${awayName}${minSuffix}`,
        body: `${scoreLine} · ${match.competitionName}`,
        matchId: match.id,
        canonicalUrl,
        tag: `footbuzz-red-${match.id}-${curr.redCardCount}`,
        timestamp: now,
      });
    }

    // 4. Starting lineups confirmed
    if (preferences.lineups && !prev.hasLineups && curr.hasLineups && curr.status === 'SCHEDULED') {
      pushAlert({
        dedupeKey: `lineup:${match.id}`,
        type: 'LINEUP',
        title: `Lineups Confirmed: ${homeName} vs ${awayName}`,
        body: `Starting XIs are now available · ${match.competitionName}`,
        matchId: match.id,
        canonicalUrl,
        tag: `footbuzz-lineup-${match.id}`,
        timestamp: now,
      });
    }

    // 5. Full-Time whistle
    if (
      preferences.fullTime &&
      (prev.status === 'LIVE' || prev.status === 'HT') &&
      curr.status === 'FINISHED'
    ) {
      const penText =
        curr.homePen !== null && curr.awayPen !== null
          ? ` (Pens ${curr.homePen}–${curr.awayPen})`
          : '';
      pushAlert({
        dedupeKey: `ft:${match.id}`,
        type: 'FULL_TIME',
        title: `Full Time: ${scoreLine}${penText}`,
        body: `${match.competitionName} final result.`,
        matchId: match.id,
        canonicalUrl,
        tag: `footbuzz-ft-${match.id}`,
        timestamp: now,
      });
    }
  }

  return { alerts, nextMap };
}

export async function dispatchSystemNotification(params: {
  title: string;
  body: string;
  url: string;
  tag: string;
  icon?: string;
}): Promise<'sw' | 'notification' | 'skipped' | 'error'> {
  if (typeof window === 'undefined') return 'skipped';
  if (getAlertPermissionState(window) !== 'granted') return 'skipped';

  const icon = params.icon || '/favicon.png';
  const options: NotificationOptions = {
    body: params.body,
    icon,
    badge: '/favicon-48x48.png',
    tag: params.tag,
    data: { url: params.url },
  };

  // Prefer Service Worker notification so mobile PWAs show clean OS / lock-screen alerts
  if ('serviceWorker' in navigator) {
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration && typeof registration.showNotification === 'function') {
        await registration.showNotification(params.title, options);
        return 'sw';
      }
    } catch {
      // Fall through to standard Notification constructor
    }
  }

  try {
    const notif = new window.Notification(params.title, options);
    notif.onclick = () => {
      try {
        window.focus();
        if (params.url && params.url.startsWith(OFFICIAL_PUBLIC_DOMAIN)) {
          const path = new URL(params.url).pathname;
          if (window.location.pathname !== path) {
            window.location.assign(path);
          }
        }
      } catch {
        // Ignore navigation errors inside restricted frames
      }
      notif.close();
    };
    return 'notification';
  } catch {
    return 'error';
  }
}

export async function sendTestGoalNotification(): Promise<'sw' | 'notification' | 'skipped' | 'error'> {
  return dispatchSystemNotification({
    title: 'FootBuzz Goal Alerts Active',
    body: 'Instant match alerts are enabled for your followed clubs and reminded fixtures.',
    url: `${OFFICIAL_PUBLIC_DOMAIN}/`,
    tag: 'footbuzz-test-alert',
  });
}
