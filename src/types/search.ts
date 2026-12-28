/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Normalized types for FootBuzz Universal Intelligent Football Search Engine.
 */

import type { Competition, FootballNewsItem, GlobalGenderFilter, Match, MatchStatus, Player, Team } from './football';

export type SearchEntityType =
  | 'match'
  | 'historical'
  | 'team'
  | 'player'
  | 'competition'
  | 'news'
  | 'standing'
  | 'rivalry';

export type SearchIntentType =
  | 'matchup'
  | 'rivalry'
  | 'team'
  | 'player'
  | 'competition'
  | 'standings'
  | 'news'
  | 'date_fixtures'
  | 'live_matches'
  | 'womens'
  | 'youth'
  | 'historical'
  | 'general';

export type SearchResultTab = 'all' | 'matches' | 'teams' | 'players' | 'competitions' | 'news';

export type SearchGenderScope = 'ALL' | 'MEN' | 'WOMEN' | 'YOUTH';

export interface SearchEntityRef {
  id: string;
  providerNumericId?: string;
  name: string;
  shortName?: string;
  code?: string;
  country?: string;
  gender: 'MEN' | 'WOMEN' | 'UNKNOWN';
  isNational?: boolean;
  crestUrl?: string;
  aliases: string[];
  popularity?: number;
}

export interface SearchRivalryRef {
  id: string;
  name: string;
  aliases: string[];
  teamAId: string;
  teamAName: string;
  teamBId: string;
  teamBName: string;
  gender: 'MEN' | 'WOMEN';
  country: string;
  description: string;
  competitions: string[];
}

export interface DisambiguationOption {
  label: string;
  query: string;
  entityType: 'team' | 'player' | 'competition';
  gender?: 'MEN' | 'WOMEN';
  subtitle?: string;
}

export interface DisambiguationGroup {
  term: string;
  reason: string;
  options: DisambiguationOption[];
}

export interface SearchStandingRow {
  position: number;
  team: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
  form?: string[];
}

export interface SearchStandingResult {
  id: string;
  competitionId: string;
  competitionName: string;
  season: string;
  gender: 'MEN' | 'WOMEN';
  sourceNote: string;
  rows: SearchStandingRow[];
  destinationUrl?: string;
}

export interface ParsedFootballQuery {
  rawQuery: string;
  normalizedQuery: string;
  tokens: string[];
  intent: SearchIntentType;
  secondaryIntents: SearchIntentType[];
  isMatchup: boolean;
  isExactPairRequired: boolean;
  teamA?: SearchEntityRef;
  teamB?: SearchEntityRef;
  rivalry?: SearchRivalryRef;
  matchedPlayer?: {
    id: string;
    name: string;
    gender: 'MEN' | 'WOMEN';
  };
  matchedCompetition?: {
    id: string;
    name: string;
    gender: 'MEN' | 'WOMEN' | 'MIXED' | 'UNKNOWN';
  };
  genderScope: SearchGenderScope;
  ageGroup?: string;
  statusFilter?: 'LIVE' | 'SCHEDULED' | 'FINISHED';
  year?: number;
  season?: string;
  dateStr?: string;
  relativeDate?: 'today' | 'tomorrow' | 'yesterday';
  roundFilter?: string;
  wantsStandings: boolean;
  wantsNews: boolean;
  wantsStats: boolean;
  wantsHistorical: boolean;
  isInvalid: boolean;
  ambiguous: DisambiguationGroup[];
  didYouMean?: string;
  opponentHints?: SearchEntityRef[];
}

export interface NormalizedSearchItem {
  type: SearchEntityType;
  id: string;
  title: string;
  subtitle?: string;
  imageUrl?: string;
  date?: string;
  competition?: string;
  status?: MatchStatus;
  destinationUrl: string;
  relevanceScore: number;
  gender?: GlobalGenderFilter;
  dataAvailability: 'verified' | 'partial' | 'archive';
}

export interface SearchResponseCounts {
  all: number;
  matches: number;
  teams: number;
  players: number;
  competitions: number;
  news: number;
  standings: number;
}

export interface UniversalSearchResponse {
  query: string;
  normalizedQuery: string;
  parsedIntent: ParsedFootballQuery;
  suggestion?: string;
  matches: Match[];
  relatedMatches: Match[];
  teams: Team[];
  players: Player[];
  competitions: Competition[];
  news: FootballNewsItem[];
  standings: SearchStandingResult[];
  rivalries: SearchRivalryRef[];
  disambiguation: DisambiguationGroup[];
  items: NormalizedSearchItem[];
  counts: SearchResponseCounts;
  hasMoreMatches?: boolean;
  notice?: string;
  errorType?:
    | 'none'
    | 'no_results'
    | 'limited_archive'
    | 'provider_unavailable'
    | 'invalid_query'
    | 'ambiguous'
    | 'rate_limited';
  timingMs?: number;
  cached?: boolean;
  source?: string;
}
