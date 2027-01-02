/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz Universal Intelligent Football Search Engine — Core Pure Logic
 *
 * Zero-dependency, deterministic query parser, alias registry, rivalry registry,
 * typo-tolerant matcher (Damerau-Levenshtein), intent resolver, and ranker.
 * Shared identically across client autocomplete, fallback search, and server API.
 */

import type { Competition, Match, Player, Team } from '../types/football';
import type {
  DisambiguationGroup,
  ParsedFootballQuery,
  SearchEntityRef,
  SearchGenderScope,
  SearchIntentType,
  SearchRivalryRef,
} from '../types/search';

// =========================================================================
// 1. NORMALIZATION & FUZZY MATCHING
// =========================================================================

export function stripDiacritics(input: string): string {
  return (input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/ø/g, 'o')
    .replace(/Ø/g, 'O')
    .replace(/ł/g, 'l')
    .replace(/Ł/g, 'L');
}

export function normalizeSearchText(input: string): string {
  if (!input) return '';
  return stripDiacritics(input)
    .toLowerCase()
    .replace(/[’'`]/g, '')
    .replace(/[^a-z0-9\s\-./]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeStrictKey(input: string): string {
  return stripDiacritics(input || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function compactKey(input: string): string {
  return stripDiacritics(input || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Damerau-Levenshtein distance (supports insertions, deletions, substitutions,
 * and adjacent transpositions like "Madird" -> "Madrid", "Untied" -> "United").
 */
export function damerauLevenshtein(a: string, b: string): number {
  const s = a.toLowerCase();
  const t = b.toLowerCase();
  const m = s.length;
  const n = t.length;
  if (m === 0) return n;
  if (n === 0) return m;
  if (Math.abs(m - n) > 16) return Math.max(m, n);

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 && s[i - 1] === t[j - 2] && s[i - 2] === t[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
      }
    }
  }
  return dp[m][n];
}

export function fuzzySimilarity(a: string, b: string): number {
  const na = normalizeStrictKey(a);
  const nb = normalizeStrictKey(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  const maxLen = Math.max(na.length, nb.length);
  if (maxLen <= 3) return 0; // Strict matching for short abbreviations/codes
  const dist = damerauLevenshtein(na, nb);
  return Math.max(0, 1 - dist / maxLen);
}

/**
 * Checks whether a single query word strongly matches a target word with
 * typo tolerance scaled by word length (strict for <= 3 chars).
 */
export function tokenFuzzyMatch(queryTok: string, targetTok: string): boolean {
  const q = normalizeStrictKey(queryTok);
  const t = normalizeStrictKey(targetTok);
  if (!q || !t) return false;
  if (q === t) return true;
  if (q.length <= 3 || t.length <= 3) return false;
  if (t.startsWith(q) && q.length >= 4) return true;
  const dist = damerauLevenshtein(q, t);
  if (q.length <= 5 && dist <= 1) return true;
  if (q.length >= 6 && dist <= 2) return true;
  return false;
}

// =========================================================================
// 2. VERIFIED TEAM, PLAYER & COMPETITION ALIAS REGISTRIES
// All numeric ESPN IDs below are sourced directly from src/utils/officialClubLogos.ts
// and src/data/* — zero fabricated or guessed provider IDs.
// =========================================================================

export const SEARCH_TEAM_REGISTRY: SearchEntityRef[] = [
  // --- La Liga (Men) ---
  {
    id: 'team-realmadrid',
    providerNumericId: '86',
    name: 'Real Madrid',
    shortName: 'Real Madrid',
    code: 'RMA',
    country: 'Spain',
    gender: 'MEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/86.png',
    aliases: ['real madrid', 'real madrid cf', 'real madrid club de futbol', 'rma', 'madrid', 'los blancos'],
    popularity: 100,
  },
  {
    id: 'team-barcelona',
    providerNumericId: '83',
    name: 'Barcelona',
    shortName: 'FC Barcelona',
    code: 'BAR',
    country: 'Spain',
    gender: 'MEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/83.png',
    aliases: ['barcelona', 'fc barcelona', 'futbol club barcelona', 'barca', 'bar', 'fcb', 'blaugrana'],
    popularity: 99,
  },
  {
    id: 'team-atletico',
    providerNumericId: '1068',
    name: 'Atlético Madrid',
    shortName: 'Atlético',
    code: 'ATM',
    country: 'Spain',
    gender: 'MEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/1068.png',
    aliases: ['atletico madrid', 'atletico', 'atleti', 'atm', 'club atletico de madrid'],
    popularity: 85,
  },

  // --- Premier League (Men) ---
  {
    id: 'team-manutd',
    providerNumericId: '360',
    name: 'Manchester United',
    shortName: 'Man United',
    code: 'MUN',
    country: 'England',
    gender: 'MEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/360.png',
    aliases: ['manchester united', 'man united', 'man utd', 'mufc', 'mun', 'man u', 'red devils'],
    popularity: 98,
  },
  {
    id: 'team-mancity',
    providerNumericId: '382',
    name: 'Manchester City',
    shortName: 'Man City',
    code: 'MCI',
    country: 'England',
    gender: 'MEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/382.png',
    aliases: ['manchester city', 'man city', 'mcfc', 'mci', 'citizens'],
    popularity: 95,
  },
  {
    id: 'team-arsenal',
    providerNumericId: '359',
    name: 'Arsenal',
    shortName: 'Arsenal',
    code: 'ARS',
    country: 'England',
    gender: 'MEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/359.png',
    aliases: ['arsenal', 'arsenal fc', 'ars', 'the gunners', 'gunners'],
    popularity: 94,
  },
  {
    id: 'team-liverpool',
    providerNumericId: '364',
    name: 'Liverpool',
    shortName: 'Liverpool',
    code: 'LIV',
    country: 'England',
    gender: 'MEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/364.png',
    aliases: ['liverpool', 'liverpool fc', 'lfc', 'liv', 'the reds'],
    popularity: 96,
  },
  {
    id: 'team-chelsea',
    providerNumericId: '363',
    name: 'Chelsea',
    shortName: 'Chelsea',
    code: 'CHE',
    country: 'England',
    gender: 'MEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/363.png',
    aliases: ['chelsea', 'chelsea fc', 'cfc', 'che', 'the blues'],
    popularity: 91,
  },
  {
    id: 'team-astonvilla',
    providerNumericId: '362',
    name: 'Aston Villa',
    shortName: 'Aston Villa',
    code: 'AVL',
    country: 'England',
    gender: 'MEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/362.png',
    aliases: ['aston villa', 'villa', 'avl', 'avfc'],
    popularity: 76,
  },
  {
    id: 'team-tottenham',
    providerNumericId: '367',
    name: 'Tottenham Hotspur',
    shortName: 'Tottenham',
    code: 'TOT',
    country: 'England',
    gender: 'MEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/367.png',
    aliases: ['tottenham hotspur', 'tottenham', 'spurs', 'thfc', 'tot'],
    popularity: 84,
  },
  {
    id: 'team-everton',
    providerNumericId: '368',
    name: 'Everton',
    shortName: 'Everton',
    code: 'EVE',
    country: 'England',
    gender: 'MEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/368.png',
    aliases: ['everton', 'everton fc', 'efc', 'toffees'],
    popularity: 72,
  },
  {
    id: 'team-wolves',
    providerNumericId: '380',
    name: 'Wolverhampton Wanderers',
    shortName: 'Wolves',
    code: 'WOL',
    country: 'England',
    gender: 'MEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/380.png',
    aliases: ['wolverhampton wanderers', 'wolverhampton', 'wolves', 'wwfc', 'wol'],
    popularity: 71,
  },
  {
    id: 'team-brighton',
    providerNumericId: '331',
    name: 'Brighton & Hove Albion',
    shortName: 'Brighton',
    code: 'BHA',
    country: 'England',
    gender: 'MEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/331.png',
    aliases: ['brighton & hove albion', 'brighton and hove albion', 'brighton hove albion', 'brighton', 'bha', 'bhafc', 'seagulls'],
    popularity: 70,
  },
  {
    id: 'team-leipzig',
    providerNumericId: '11420',
    name: 'RB Leipzig',
    shortName: 'RB Leipzig',
    code: 'RBL',
    country: 'Germany',
    gender: 'MEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/11420.png',
    aliases: ['rb leipzig', 'rasenballsport leipzig', 'leipzig', 'rbl'],
    popularity: 74,
  },
  {
    id: 'team-alnassr',
    providerNumericId: '817',
    name: 'Al-Nassr',
    shortName: 'Al-Nassr',
    code: 'ALN',
    country: 'Saudi Arabia',
    gender: 'MEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/817.png',
    aliases: ['al-nassr', 'al nassr', 'alnassr', 'al-nassr fc'],
    popularity: 80,
  },

  // --- Bundesliga / Serie A / Ligue 1 / Scottish (Men) ---
  {
    id: 'team-bayern',
    providerNumericId: '132',
    name: 'Bayern Munich',
    shortName: 'Bayern',
    code: 'BAY',
    country: 'Germany',
    gender: 'MEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/132.png',
    aliases: ['bayern munich', 'fc bayern', 'fc bayern munchen', 'bayern munchen', 'bayern', 'fcb', 'bay'],
    popularity: 93,
  },
  {
    id: 'team-dortmund',
    providerNumericId: '124',
    name: 'Borussia Dortmund',
    shortName: 'Dortmund',
    code: 'BVB',
    country: 'Germany',
    gender: 'MEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/124.png',
    aliases: ['borussia dortmund', 'dortmund', 'bvb'],
    popularity: 84,
  },
  {
    id: 'team-leverkusen',
    providerNumericId: '131',
    name: 'Bayer Leverkusen',
    shortName: 'Leverkusen',
    code: 'B04',
    country: 'Germany',
    gender: 'MEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/131.png',
    aliases: ['bayer leverkusen', 'leverkusen', 'b04'],
    popularity: 78,
  },
  {
    id: 'team-inter',
    providerNumericId: '110',
    name: 'Inter Milan',
    shortName: 'Inter',
    code: 'INT',
    country: 'Italy',
    gender: 'MEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/110.png',
    aliases: ['inter milan', 'internazionale', 'fc internazionale milano', 'inter', 'int'],
    popularity: 87,
  },
  {
    id: 'team-acmilan',
    providerNumericId: '103',
    name: 'AC Milan',
    shortName: 'AC Milan',
    code: 'MIL',
    country: 'Italy',
    gender: 'MEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/103.png',
    aliases: ['ac milan', 'milan', 'rossoneri'],
    popularity: 87,
  },
  {
    id: 'team-juventus',
    providerNumericId: '111',
    name: 'Juventus',
    shortName: 'Juventus',
    code: 'JUV',
    country: 'Italy',
    gender: 'MEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/111.png',
    aliases: ['juventus', 'juve', 'juv'],
    popularity: 88,
  },
  {
    id: 'team-psg',
    providerNumericId: '160',
    name: 'Paris Saint-Germain',
    shortName: 'PSG',
    code: 'PSG',
    country: 'France',
    gender: 'MEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/160.png',
    aliases: ['paris saint germain', 'paris saint-germain', 'paris sg', 'psg', 'paris'],
    popularity: 92,
  },
  {
    id: 'team-celtic',
    providerNumericId: '256',
    name: 'Celtic',
    shortName: 'Celtic',
    code: 'CEL',
    country: 'Scotland',
    gender: 'MEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/256.png',
    aliases: ['celtic', 'celtic fc'],
    popularity: 70,
  },
  {
    id: 'team-rangers',
    name: 'Rangers',
    shortName: 'Rangers',
    code: 'RAN',
    country: 'Scotland',
    gender: 'MEN',
    aliases: ['rangers', 'rangers fc'],
    popularity: 69,
  },

  // --- Indian Super League (Men) ---
  {
    id: 'team-mohunbagan',
    providerNumericId: '20774',
    name: 'Mohun Bagan Super Giant',
    shortName: 'Mohun Bagan SG',
    code: 'MBSG',
    country: 'India',
    gender: 'MEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/20774.png',
    aliases: ['mohun bagan super giant', 'mohun bagan sg', 'mohun bagan', 'mbsg', 'atk mohun bagan', 'mariners', 'mb'],
    popularity: 86,
  },
  {
    id: 'team-eastbengal',
    providerNumericId: '8897',
    name: 'East Bengal FC',
    shortName: 'East Bengal',
    code: 'EBFC',
    country: 'India',
    gender: 'MEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/8897.png',
    aliases: ['east bengal fc', 'east bengal', 'ebfc', 'red and gold', 'sc east bengal', 'eb'],
    popularity: 85,
  },
  {
    id: 'team-mumbaicity',
    providerNumericId: '18002',
    name: 'Mumbai City FC',
    shortName: 'Mumbai City',
    code: 'MCFC',
    country: 'India',
    gender: 'MEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/18002.png',
    aliases: ['mumbai city fc', 'mumbai city', 'islanders'],
    popularity: 77,
  },
  {
    id: 'team-bengaluru',
    providerNumericId: '18851',
    name: 'Bengaluru FC',
    shortName: 'Bengaluru FC',
    code: 'BFC',
    country: 'India',
    gender: 'MEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/18851.png',
    aliases: ['bengaluru fc', 'bengaluru', 'bfc'],
    popularity: 78,
  },
  {
    id: 'team-keralablasters',
    providerNumericId: '17997',
    name: 'Kerala Blasters',
    shortName: 'Kerala Blasters',
    code: 'KBFC',
    country: 'India',
    gender: 'MEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/17997.png',
    aliases: ['kerala blasters', 'kerala blasters fc', 'kbfc', 'blasters'],
    popularity: 80,
  },
  {
    id: 'team-fcgoa',
    providerNumericId: '18003',
    name: 'FC Goa',
    shortName: 'FC Goa',
    code: 'FCG',
    country: 'India',
    gender: 'MEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/18003.png',
    aliases: ['fc goa', 'football club goa', 'goa', 'gaurs', 'fcg'],
    popularity: 75,
  },
  {
    id: 'team-chennaiyin',
    providerNumericId: '18000',
    name: 'Chennaiyin FC',
    shortName: 'Chennaiyin',
    code: 'CFC',
    country: 'India',
    gender: 'MEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/18000.png',
    aliases: ['chennaiyin fc', 'chennaiyin'],
    popularity: 71,
  },

  // --- National Teams (Men — verified against live ESPN API) ---
  {
    id: 'team-argentina-nat',
    providerNumericId: '202',
    name: 'Argentina',
    shortName: 'Argentina',
    code: 'ARG',
    country: 'Argentina',
    gender: 'MEN',
    isNational: true,
    crestUrl: 'https://a.espncdn.com/i/teamlogos/countries/500/arg.png',
    aliases: ['argentina', 'arg', 'albiceleste'],
    popularity: 95,
  },
  {
    id: 'team-france-nat',
    providerNumericId: '478',
    name: 'France',
    shortName: 'France',
    code: 'FRA',
    country: 'France',
    gender: 'MEN',
    isNational: true,
    crestUrl: 'https://a.espncdn.com/i/teamlogos/countries/500/fra.png',
    aliases: ['france', 'fra', 'les bleus'],
    popularity: 94,
  },
  {
    id: 'team-brazil-nat',
    providerNumericId: '205',
    name: 'Brazil',
    shortName: 'Brazil',
    code: 'BRA',
    country: 'Brazil',
    gender: 'MEN',
    isNational: true,
    crestUrl: 'https://a.espncdn.com/i/teamlogos/countries/500/bra.png',
    aliases: ['brazil', 'brasil', 'bra', 'selecao'],
    popularity: 95,
  },
  {
    id: 'team-spain-nat',
    providerNumericId: '164',
    name: 'Spain',
    shortName: 'Spain',
    code: 'ESP',
    country: 'Spain',
    gender: 'MEN',
    isNational: true,
    crestUrl: 'https://a.espncdn.com/i/teamlogos/countries/500/esp.png',
    aliases: ['spain', 'esp', 'la roja'],
    popularity: 92,
  },
  {
    id: 'team-germany-nat',
    providerNumericId: '481',
    name: 'Germany',
    shortName: 'Germany',
    code: 'GER',
    country: 'Germany',
    gender: 'MEN',
    isNational: true,
    crestUrl: 'https://a.espncdn.com/i/teamlogos/countries/500/ger.png',
    aliases: ['germany', 'ger', 'deutschland', 'die mannschaft'],
    popularity: 90,
  },
  {
    id: 'team-italy-nat',
    providerNumericId: '162',
    name: 'Italy',
    shortName: 'Italy',
    code: 'ITA',
    country: 'Italy',
    gender: 'MEN',
    isNational: true,
    crestUrl: 'https://a.espncdn.com/i/teamlogos/countries/500/ita.png',
    aliases: ['italy', 'italia', 'ita', 'azzurri'],
    popularity: 88,
  },
  {
    id: 'team-england-nat',
    providerNumericId: '448',
    name: 'England',
    shortName: 'England',
    code: 'ENG',
    country: 'England',
    gender: 'MEN',
    isNational: true,
    crestUrl: 'https://a.espncdn.com/i/teamlogos/countries/500/eng.png',
    aliases: ['england', 'eng', 'three lions'],
    popularity: 90,
  },
  {
    id: 'team-portugal-nat',
    providerNumericId: '482',
    name: 'Portugal',
    shortName: 'Portugal',
    code: 'POR',
    country: 'Portugal',
    gender: 'MEN',
    isNational: true,
    crestUrl: 'https://a.espncdn.com/i/teamlogos/countries/500/por.png',
    aliases: ['portugal', 'por'],
    popularity: 89,
  },
  {
    id: 'team-india-nat',
    name: 'India',
    shortName: 'India',
    code: 'IND',
    country: 'India',
    gender: 'MEN',
    isNational: true,
    aliases: ['india', 'blue tigers', 'ind'],
    popularity: 82,
  },

  // --- Women's Teams (STRICTLY DISTINCT FROM MEN'S TEAMS) ---
  {
    id: 'wteam-barca',
    providerNumericId: '20091',
    name: 'FC Barcelona Femení',
    shortName: 'Barcelona Women',
    code: 'FCB',
    country: 'Spain',
    gender: 'WOMEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/20091.png',
    aliases: ['barcelona women', 'fc barcelona femeni', 'barca femeni', 'barcelona femeni', 'barca women', 'fc barcelona women', 'barcelona'],
    popularity: 84,
  },
  {
    id: 'wteam-realmadrid',
    providerNumericId: '21128',
    name: 'Real Madrid Femenino',
    shortName: 'Real Madrid Women',
    code: 'RMA',
    country: 'Spain',
    gender: 'WOMEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/21128.png',
    aliases: ['real madrid women', 'real madrid femenino', 'real madrid w', 'rm femenino'],
    popularity: 82,
  },
  {
    id: 'wteam-chelsea',
    providerNumericId: '19970',
    name: 'Chelsea FC Women',
    shortName: 'Chelsea Women',
    code: 'CHE',
    country: 'England',
    gender: 'WOMEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/19970.png',
    aliases: ['chelsea women', 'chelsea fc women', 'chelsea w', 'chelsea'],
    popularity: 80,
  },
  {
    id: 'wteam-arsenal',
    providerNumericId: '19973',
    name: 'Arsenal Women FC',
    shortName: 'Arsenal Women',
    code: 'ARS',
    country: 'England',
    gender: 'WOMEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/19973.png',
    aliases: ['arsenal women', 'arsenal women fc', 'arsenal w', 'arsenal'],
    popularity: 79,
  },
  {
    id: 'wteam-mancity',
    name: 'Manchester City Women',
    shortName: 'Man City Women',
    code: 'MCI',
    country: 'England',
    gender: 'WOMEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/382.png',
    aliases: ['manchester city women', 'man city women', 'mci women'],
    popularity: 76,
  },
  {
    id: 'wteam-lyon',
    name: 'Olympique Lyonnais Féminin',
    shortName: 'Lyon Féminin',
    code: 'OL',
    country: 'France',
    gender: 'WOMEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/165.png',
    aliases: ['lyon feminin', 'olympique lyonnais feminin', 'lyon women'],
    popularity: 78,
  },
  {
    id: 'wteam-eastbengal',
    name: 'East Bengal FC Women',
    shortName: 'East Bengal Women',
    code: 'EBW',
    country: 'India',
    gender: 'WOMEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/8897.png',
    aliases: ['east bengal women', 'east bengal fc women'],
    popularity: 72,
  },
  {
    id: 'wteam-odisha',
    name: 'Odisha FC Women',
    shortName: 'Odisha FC Women',
    code: 'OFC',
    country: 'India',
    gender: 'WOMEN',
    crestUrl: 'https://a.espncdn.com/i/teamlogos/soccer/500/18003.png',
    aliases: ['odisha fc women', 'odisha women'],
    popularity: 68,
  },
];

export const SEARCH_PLAYER_ALIASES: Array<{
  id: string;
  name: string;
  gender: 'MEN' | 'WOMEN';
  aliases: string[];
}> = [
  { id: 'player-ronaldo', name: 'Cristiano Ronaldo', gender: 'MEN', aliases: ['cristiano ronaldo', 'christiano ronaldo', 'cr7', 'cristiano', 'ronaldo'] },
  { id: 'player-messi', name: 'Lionel Messi', gender: 'MEN', aliases: ['lionel messi', 'leo messi', 'messi', 'lm10'] },
  { id: 'player-mbappe', name: 'Kylian Mbappé', gender: 'MEN', aliases: ['kylian mbappe', 'mbappe'] },
  { id: 'player-haaland', name: 'Erling Haaland', gender: 'MEN', aliases: ['erling haaland', 'haaland'] },
  { id: 'player-bellingham', name: 'Jude Bellingham', gender: 'MEN', aliases: ['jude bellingham', 'bellingham'] },
  { id: 'player-vinicius', name: 'Vinícius Júnior', gender: 'MEN', aliases: ['vinicius junior', 'vinicius', 'vini jr', 'vini'] },
  { id: 'player-yamal', name: 'Lamine Yamal', gender: 'MEN', aliases: ['lamine yamal', 'yamal'] },
  { id: 'player-salah', name: 'Mohamed Salah', gender: 'MEN', aliases: ['mohamed salah', 'mo salah', 'salah'] },
  { id: 'player-saka', name: 'Bukayo Saka', gender: 'MEN', aliases: ['bukayo saka', 'saka'] },
  { id: 'player-chhetri', name: 'Sunil Chhetri', gender: 'MEN', aliases: ['sunil chhetri', 'chhetri'] },
  { id: 'player-petratos', name: 'Dimitri Petratos', gender: 'MEN', aliases: ['dimitri petratos', 'petratos'] },
  { id: 'player-colaco', name: 'Liston Colaco', gender: 'MEN', aliases: ['liston colaco', 'colaco'] },
  { id: 'player-chhangte', name: 'Lallianzuala Chhangte', gender: 'MEN', aliases: ['lallianzuala chhangte', 'chhangte'] },
  { id: 'player-kane', name: 'Harry Kane', gender: 'MEN', aliases: ['harry kane', 'kane'] },
  { id: 'player-lewandowski', name: 'Robert Lewandowski', gender: 'MEN', aliases: ['robert lewandowski', 'lewandowski', 'lewy'] },
  { id: 'player-debruyne', name: 'Kevin De Bruyne', gender: 'MEN', aliases: ['kevin de bruyne', 'de bruyne', 'kdb'] },
  { id: 'player-rodri', name: 'Rodri', gender: 'MEN', aliases: ['rodri', 'rodrigo hernandez'] },
  { id: 'player-palmer', name: 'Cole Palmer', gender: 'MEN', aliases: ['cole palmer', 'palmer'] },
];

export const SEARCH_COMPETITION_ALIASES: Array<{
  id: string;
  name: string;
  gender: 'MEN' | 'WOMEN' | 'MIXED' | 'UNKNOWN';
  aliases: string[];
}> = [
  { id: 'comp-ucl', name: 'UEFA Champions League', gender: 'MEN', aliases: ['ucl', 'champions league', 'uefa champions league'] },
  { id: 'comp-isl', name: 'Indian Super League (ISL)', gender: 'MEN', aliases: ['isl', 'indian super league'] },
  { id: 'comp-pl', name: 'Premier League', gender: 'MEN', aliases: ['premier league', 'epl', 'pl', 'english premier league'] },
  { id: 'comp-laliga', name: 'La Liga', gender: 'MEN', aliases: ['la liga', 'laliga', 'spanish league', 'primera division'] },
  { id: 'comp-bundesliga', name: 'Bundesliga', gender: 'MEN', aliases: ['bundesliga', 'german bundesliga'] },
  { id: 'comp-seriea', name: 'Serie A', gender: 'MEN', aliases: ['serie a', 'italian serie a'] },
  { id: 'comp-ligue1', name: 'Ligue 1', gender: 'MEN', aliases: ['ligue 1', 'french league'] },
  { id: 'comp-fifa-worldcup', name: 'FIFA World Cup', gender: 'MEN', aliases: ['world cup', 'fifa world cup', 'wc'] },
  { id: 'comp-euro', name: 'UEFA European Championship', gender: 'MEN', aliases: ['euro', 'euros', 'european championship', 'uefa euro'] },
  { id: 'comp-copa-america', name: 'CONMEBOL Copa América', gender: 'MEN', aliases: ['copa america', 'conmebol copa america'] },
  { id: 'comp-facup', name: 'The Emirates FA Cup', gender: 'MEN', aliases: ['fa cup', 'emirates fa cup'] },
  { id: 'comp-afc-asian-cup', name: 'AFC Asian Cup', gender: 'MEN', aliases: ['asian cup', 'afc asian cup'] },
  { id: 'eng.w.1', name: "Barclays Women's Super League", gender: 'WOMEN', aliases: ['wsl', 'womens super league', 'women super league', 'barclays wsl'] },
  { id: 'uefa.wchampions', name: "UEFA Women's Champions League", gender: 'WOMEN', aliases: ['uwcl', 'womens champions league'] },
  { id: 'ind.w.1', name: "Indian Women's League", gender: 'WOMEN', aliases: ['iwl', 'indian womens league', 'indian women league'] },
  { id: 'usa.nwsl', name: 'NWSL', gender: 'WOMEN', aliases: ['nwsl', 'national womens soccer league'] },
  { id: 'esp.w.1', name: 'Liga F', gender: 'WOMEN', aliases: ['liga f'] },
];

// =========================================================================
// 3. VERIFIED RIVALRY REGISTRY
// =========================================================================

export const SEARCH_RIVALRY_REGISTRY: SearchRivalryRef[] = [
  {
    id: 'rivalry-el-clasico',
    name: 'El Clásico',
    aliases: ['el clasico', 'elclasico', 'clasico'],
    teamAId: 'team-realmadrid',
    teamAName: 'Real Madrid',
    teamBId: 'team-barcelona',
    teamBName: 'Barcelona',
    gender: 'MEN',
    country: 'Spain',
    description: 'Historic Spanish football rivalry between Real Madrid and FC Barcelona.',
    competitions: ['La Liga', 'Copa del Rey', 'UEFA Champions League'],
  },
  {
    id: 'rivalry-kolkata-derby',
    name: 'Kolkata Derby',
    aliases: ['kolkata derby', 'boro match', 'bodo match', 'calcutta derby'],
    teamAId: 'team-mohunbagan',
    teamAName: 'Mohun Bagan Super Giant',
    teamBId: 'team-eastbengal',
    teamBName: 'East Bengal FC',
    gender: 'MEN',
    country: 'India',
    description: 'Asia’s oldest football derby between Mohun Bagan Super Giant and East Bengal FC.',
    competitions: ['Indian Super League', 'Calcutta Football League', 'Durand Cup'],
  },
  {
    id: 'rivalry-manchester-derby',
    name: 'Manchester Derby',
    aliases: ['manchester derby', 'manc derby'],
    teamAId: 'team-mancity',
    teamAName: 'Manchester City',
    teamBId: 'team-manutd',
    teamBName: 'Manchester United',
    gender: 'MEN',
    country: 'England',
    description: 'City rivalry between Manchester City and Manchester United.',
    competitions: ['Premier League', 'FA Cup', 'EFL Cup'],
  },
  {
    id: 'rivalry-north-london-derby',
    name: 'North London Derby',
    aliases: ['north london derby', 'nld'],
    teamAId: 'team-arsenal',
    teamAName: 'Arsenal',
    teamBId: 'team-tottenham',
    teamBName: 'Tottenham Hotspur',
    gender: 'MEN',
    country: 'England',
    description: 'Premier League derby between Arsenal and Tottenham Hotspur.',
    competitions: ['Premier League', 'FA Cup'],
  },
  {
    id: 'rivalry-merseyside-derby',
    name: 'Merseyside Derby',
    aliases: ['merseyside derby'],
    teamAId: 'team-liverpool',
    teamAName: 'Liverpool',
    teamBId: 'team-everton',
    teamBName: 'Everton',
    gender: 'MEN',
    country: 'England',
    description: 'Liverpool city derby between Liverpool FC and Everton FC.',
    competitions: ['Premier League', 'FA Cup'],
  },
  {
    id: 'rivalry-milan-derby',
    name: 'Milan Derby (Derby della Madonnina)',
    aliases: ['milan derby', 'derby della madonnina', 'madonnina'],
    teamAId: 'team-acmilan',
    teamAName: 'AC Milan',
    teamBId: 'team-inter',
    teamBName: 'Inter Milan',
    gender: 'MEN',
    country: 'Italy',
    description: 'Iconic Serie A derby between AC Milan and Inter Milan.',
    competitions: ['Serie A', 'Coppa Italia', 'UEFA Champions League'],
  },
  {
    id: 'rivalry-der-klassiker',
    name: 'Der Klassiker',
    aliases: ['der klassiker', 'klassiker'],
    teamAId: 'team-bayern',
    teamAName: 'Bayern Munich',
    teamBId: 'team-dortmund',
    teamBName: 'Borussia Dortmund',
    gender: 'MEN',
    country: 'Germany',
    description: 'German heavyweight clash between Bayern Munich and Borussia Dortmund.',
    competitions: ['Bundesliga', 'DFB-Pokal'],
  },
  {
    id: 'rivalry-madrid-derby',
    name: 'Madrid Derby',
    aliases: ['madrid derby', 'derbi madrileno'],
    teamAId: 'team-realmadrid',
    teamAName: 'Real Madrid',
    teamBId: 'team-atletico',
    teamBName: 'Atlético Madrid',
    gender: 'MEN',
    country: 'Spain',
    description: 'Spanish capital derby between Real Madrid and Atlético Madrid.',
    competitions: ['La Liga', 'Copa del Rey', 'UEFA Champions League'],
  },
  {
    id: 'rivalry-old-firm',
    name: 'Old Firm',
    aliases: ['old firm', 'glasgow derby'],
    teamAId: 'team-celtic',
    teamAName: 'Celtic',
    teamBId: 'team-rangers',
    teamBName: 'Rangers',
    gender: 'MEN',
    country: 'Scotland',
    description: 'Scottish derby between Celtic and Rangers.',
    competitions: ['Scottish Premiership', 'Scottish Cup'],
  },
];

// =========================================================================
// 4. AMBIGUOUS ALIASES (DO NOT AUTO-PICK WITHOUT CONTEXT)
// =========================================================================

const AMBIGUOUS_TERMS: Record<string, DisambiguationGroup> = {
  ronaldo: {
    term: 'Ronaldo',
    reason: '"Ronaldo" can refer to multiple famous footballers.',
    options: [
      { label: 'Cristiano Ronaldo', query: 'Cristiano Ronaldo', entityType: 'player', gender: 'MEN', subtitle: 'Portugal · Forward (CR7)' },
      { label: 'Ronaldo Nazário (Archive)', query: 'Brazil 2002 World Cup', entityType: 'player', gender: 'MEN', subtitle: 'Historical Brazil striker' },
    ],
  },
  united: {
    term: 'United',
    reason: '"United" matches multiple football clubs.',
    options: [
      { label: 'Manchester United', query: 'Manchester United', entityType: 'team', gender: 'MEN', subtitle: 'England · Premier League' },
      { label: 'Newcastle United', query: 'Newcastle United', entityType: 'team', gender: 'MEN', subtitle: 'England · Premier League' },
      { label: 'West Ham United', query: 'West Ham United', entityType: 'team', gender: 'MEN', subtitle: 'England · Premier League' },
    ],
  },
  fcb: {
    term: 'FCB',
    reason: '"FCB" is commonly used by both FC Barcelona and FC Bayern Munich.',
    options: [
      { label: 'FC Barcelona', query: 'Barcelona', entityType: 'team', gender: 'MEN', subtitle: 'Spain · La Liga' },
      { label: 'FC Bayern Munich', query: 'Bayern Munich', entityType: 'team', gender: 'MEN', subtitle: 'Germany · Bundesliga' },
      { label: 'FC Barcelona Femení', query: 'Barcelona Women', entityType: 'team', gender: 'WOMEN', subtitle: 'Spain · Liga F' },
    ],
  },
};

// =========================================================================
// 5. TEAM & RIVALRY RESOLUTION HELPERS
// =========================================================================

export function getTeamEntityById(id: string): SearchEntityRef | undefined {
  return SEARCH_TEAM_REGISTRY.find((t) => t.id === id);
}

interface TeamMatchResult {
  entity: SearchEntityRef;
  score: number;
  correctedFrom?: string;
}

export function resolveTeamFromPhrase(
  phrase: string,
  genderScope: SearchGenderScope = 'ALL'
): TeamMatchResult | null {
  const norm = normalizeStrictKey(phrase);
  if (!norm || norm.length < 2) return null;

  // Ambiguous standalone term like "fcb" or "united"
  if (norm === 'fcb' || norm === 'united') {
    return null;
  }

  let best: TeamMatchResult | null = null;
  const queryTokens = norm.split(' ').filter(Boolean);
  const queryCompact = compactKey(phrase);

  const candidates = SEARCH_TEAM_REGISTRY.filter((t) => {
    if (genderScope === 'WOMEN') return t.gender === 'WOMEN';
    if (genderScope === 'MEN') return t.gender === 'MEN';
    return true;
  });

  // Search matching gender scope first; if empty and WOMEN was requested, do NOT fall back to MEN!
  for (const entity of candidates) {
    let score = 0;
    let correctedFrom: string | undefined;

    for (const alias of entity.aliases) {
      const aNorm = normalizeStrictKey(alias);
      const aCompact = compactKey(alias);

      if (norm === aNorm || (queryCompact.length >= 3 && queryCompact === aCompact)) {
        // Exact alias match — slightly prefer shorter men's/women's canonical fit
        score = Math.max(score, entity.gender === 'WOMEN' && norm.includes('women') ? 105 : 100);
        correctedFrom = undefined;
        continue;
      }

      // Skip fuzzy for ultra-short abbreviations (<=3 chars)
      if (norm.length <= 3 || aNorm.length <= 3) {
        continue;
      }

      // Exact prefix match
      if (aNorm.startsWith(norm) && norm.length >= 4) {
        score = Math.max(score, 84);
        continue;
      }

      // High-confidence fuzzy phrase match (e.g. "Real Madird", "Barcelna", "Mohan Bagan", "Manchester Untied")
      const sim = fuzzySimilarity(norm, aNorm);
      if (sim >= 0.78) {
        const fuzzyScore = Math.round(sim * 90);
        if (fuzzyScore > score) {
          score = fuzzyScore;
          correctedFrom = entity.name;
        }
        continue;
      }

      // Multi-word token-by-token fuzzy match (only when no exact alias match has been found)
      const aliasTokens = aNorm.split(' ').filter(Boolean);
      if (
        score < 100 &&
        queryTokens.length >= 2 &&
        aliasTokens.length >= 2 &&
        queryTokens.length <= aliasTokens.length
      ) {
        const allMatch = queryTokens.every((qt) => aliasTokens.some((at) => tokenFuzzyMatch(qt, at)));
        if (allMatch) {
          score = Math.max(score, 82);
          if (!aliasTokens.every((at) => queryTokens.includes(at))) {
            correctedFrom = entity.name;
          }
        }
      }
    }

    // Prefer MEN slightly when query did NOT specify women, so "Barcelona" resolves to FC Barcelona rather than Femení
    const genderTieBreaker =
      genderScope === 'ALL' && !norm.includes('women') && !norm.includes('femeni') && entity.gender === 'MEN'
        ? 2
        : 0;

    if (score > 0) {
      const weighted = score + genderTieBreaker;
      if (!best || weighted > best.score) {
        best = { entity, score: weighted, correctedFrom };
      }
    }
  }

  return best && best.score >= 76 ? best : null;
}

export function findRivalryMatch(normQuery: string): SearchRivalryRef | undefined {
  const clean = normalizeStrictKey(normQuery);
  if (!clean) return undefined;
  for (const r of SEARCH_RIVALRY_REGISTRY) {
    if (r.aliases.some((a) => clean === a || clean.includes(a))) {
      return r;
    }
    // Slight typo tolerance for rivalry names (e.g. "el classiko", "kolkatta derby")
    for (const a of r.aliases) {
      if (a.length >= 6 && fuzzySimilarity(clean, a) >= 0.82) {
        return r;
      }
    }
  }
  return undefined;
}

// =========================================================================
// 6. DATE, MONTH & NATURAL LANGUAGE STRIPPING
// =========================================================================

const MONTH_MAP: Record<string, string> = {
  jan: '01', january: '01',
  feb: '02', february: '02',
  mar: '03', march: '03',
  apr: '04', april: '04',
  may: '05',
  jun: '06', june: '06',
  jul: '07', july: '07',
  aug: '08', august: '08',
  sep: '09', sept: '09', september: '09',
  oct: '10', october: '10',
  nov: '11', november: '11',
  dec: '12', december: '12',
};

export function getLocalDateString(offsetDays = 0, timezone?: string): string {
  const date = new Date(Date.now() + offsetDays * 86400000);
  if (timezone) {
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).formatToParts(date);
      const y = parts.find((p) => p.type === 'year')?.value;
      const m = parts.find((p) => p.type === 'month')?.value;
      const d = parts.find((p) => p.type === 'day')?.value;
      if (y && m && d) return `${y}-${m}-${d}`;
    } catch {
      // Invalid timezone; fall back to UTC
    }
  }
  return date.toISOString().split('T')[0];
}

// =========================================================================
// 7. CONTEXTUAL MATCHUP SEPARATOR & SEPARATOR-LESS PARSER
// =========================================================================

/**
 * Splits a matchup query using contextual separators WITHOUT breaking
 * hyphenated club names like "Paris Saint-Germain" or "Saint-Étienne".
 */
export function splitMatchupQuery(cleanedQuery: string): [string, string] | null {
  if (!cleanedQuery) return null;

  // Normalize leading "between A and B"
  const betweenMatch = cleanedQuery.match(/^between\s+(.+?)\s+and\s+(.+)$/i);
  if (betweenMatch) {
    return [betweenMatch[1].trim(), betweenMatch[2].trim()];
  }

  // Contextual separators: vs, vs., v, v., versus, against, spaced dash " - ", "/", " x ", " and "
  const sepRegex = /\s+(?:vs\.?|v\.?|versus|against|x|and)\s+|\s+-\s+|\s*\/\s*/i;
  const parts = cleanedQuery.split(sepRegex).map((p) => p.trim()).filter(Boolean);
  if (parts.length === 2 && parts[0].length >= 2 && parts[1].length >= 2) {
    return [parts[0], parts[1]];
  }

  return null;
}

/**
 * Detects separator-less two-team queries such as "Real Madrid Barcelona"
 * or "Argentina France 2022" by evaluating token split points.
 */
function detectSeparatorlessPair(
  phrase: string,
  genderScope: SearchGenderScope
): { teamA: SearchEntityRef; teamB: SearchEntityRef; corrected?: string } | null {
  const tokens = normalizeStrictKey(phrase).split(' ').filter(Boolean);
  if (tokens.length < 2 || tokens.length > 6) return null;

  // Don't split queries that clearly represent a single entity name
  const wholeMatch = resolveTeamFromPhrase(phrase, genderScope);
  if (wholeMatch && wholeMatch.score >= 95) return null;

  for (let i = 1; i < tokens.length; i++) {
    const left = tokens.slice(0, i).join(' ');
    const right = tokens.slice(i).join(' ');
    const leftRes = resolveTeamFromPhrase(left, genderScope);
    const rightRes = resolveTeamFromPhrase(right, genderScope);
    if (
      leftRes &&
      rightRes &&
      leftRes.entity.id !== rightRes.entity.id &&
      leftRes.score >= 82 &&
      rightRes.score >= 82
    ) {
      const corrected =
        leftRes.correctedFrom || rightRes.correctedFrom
          ? `${leftRes.entity.name} vs ${rightRes.entity.name}`
          : undefined;
      return { teamA: leftRes.entity, teamB: rightRes.entity, corrected };
    }
  }

  return null;
}

// =========================================================================
// 8. DETERMINISTIC NATURAL LANGUAGE INTENT PARSER
// =========================================================================

export function parseFootballQuery(rawQuery: string, userTimezone?: string): ParsedFootballQuery {
  const trimmed = (rawQuery || '').trim();
  const normalizedQuery = normalizeSearchText(trimmed);
  const strict = normalizeStrictKey(trimmed);
  const tokens = strict ? strict.split(' ').filter(Boolean) : [];
  const currentYear = Number(getLocalDateString(0, userTimezone).slice(0, 4)) || new Date().getFullYear();

  const base: ParsedFootballQuery = {
    rawQuery: trimmed,
    normalizedQuery,
    tokens,
    intent: 'general',
    secondaryIntents: [],
    isMatchup: false,
    isExactPairRequired: false,
    genderScope: 'ALL',
    wantsStandings: false,
    wantsNews: false,
    wantsStats: false,
    wantsHistorical: false,
    isInvalid: false,
    ambiguous: [],
  };

  // Validate obviously empty / symbol-only / spammy queries
  if (!trimmed || !strict || /^[^a-z0-9]+$/i.test(trimmed) || (trimmed.length === 1 && !/[a-z0-9]/i.test(trimmed))) {
    base.isInvalid = true;
    return base;
  }

  // 1. Gender & age-group detection (keep MEN / WOMEN / YOUTH strictly distinct!)
  if (/\b(women|womens|woman|femeni|feminin|ladies|wsl|iwl|nwsl|uwcl|liga f)\b/i.test(strict)) {
    base.genderScope = 'WOMEN';
    base.secondaryIntents.push('womens');
  }
  const ageMatch = strict.match(/\b(u17|u18|u19|u20|u21|u23|youth)\b/i);
  if (ageMatch) {
    base.ageGroup = ageMatch[1].toUpperCase();
    base.genderScope = 'YOUTH';
    base.secondaryIntents.push('youth');
  }

  // 2. Intent keyword flags
  if (/\b(standings?|table|points table|league table|rankings?)\b/i.test(strict)) {
    base.wantsStandings = true;
    base.secondaryIntents.push('standings');
  }
  if (/\b(news|headlines?|reports?|transfer|rumours?|rumors?)\b/i.test(strict)) {
    base.wantsNews = true;
    base.secondaryIntents.push('news');
  }
  if (/\b(stats?|statistics|goals?|assists?|records?)\b/i.test(strict)) {
    base.wantsStats = true;
  }
  if (/\b(live|playing now|right now|in play)\b/i.test(strict)) {
    base.statusFilter = 'LIVE';
    base.secondaryIntents.push('live_matches');
  } else if (/\b(next match|next game|upcoming|fixtures?|schedule)\b/i.test(strict)) {
    base.statusFilter = 'SCHEDULED';
  } else if (/\b(last match|last game|recent result|previous match|result|finished)\b/i.test(strict)) {
    base.statusFilter = 'FINISHED';
  }

  // 3. Dates, years, seasons & rounds
  const isoDateMatch = trimmed.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (isoDateMatch) {
    base.dateStr = isoDateMatch[1];
    base.secondaryIntents.push('date_fixtures');
  } else if (/\btoday'?s?\b/i.test(normalizedQuery)) {
    base.relativeDate = 'today';
    base.dateStr = getLocalDateString(0, userTimezone);
    base.secondaryIntents.push('date_fixtures');
  } else if (/\btomorrow'?s?\b/i.test(normalizedQuery)) {
    base.relativeDate = 'tomorrow';
    base.dateStr = getLocalDateString(1, userTimezone);
    base.secondaryIntents.push('date_fixtures');
  } else if (/\byesterday'?s?\b/i.test(normalizedQuery)) {
    base.relativeDate = 'yesterday';
    base.dateStr = getLocalDateString(-1, userTimezone);
    base.secondaryIntents.push('date_fixtures');
  }

  const seasonMatch = trimmed.match(/\b(20\d{2})\s*[-/]\s*(\d{2,4})\b/);
  if (seasonMatch) {
    base.season = `${seasonMatch[1]}-${seasonMatch[2].slice(-2)}`;
    base.year = Number(seasonMatch[1]);
  } else {
    const yearMatch = strict.match(/\b(19\d{2}|20\d{2})\b/);
    if (yearMatch) {
      base.year = Number(yearMatch[1]);
      if (base.year < currentYear) {
        base.wantsHistorical = true;
        base.secondaryIntents.push('historical');
      }
    }
  }

  // Month + Year detection (e.g. "December 2022")
  const monthRegex = new RegExp(`\\b(${Object.keys(MONTH_MAP).join('|')})\\b`, 'i');
  const monthMatch = strict.match(monthRegex);
  if (monthMatch && base.year && !base.dateStr) {
    const mm = MONTH_MAP[monthMatch[1].toLowerCase()];
    base.dateStr = `${base.year}-${mm}`;
  }

  if (/\b(semi[\s-]?finals?)\b/i.test(normalizedQuery)) base.roundFilter = 'Semi-final';
  else if (/\b(quarter[\s-]?finals?)\b/i.test(normalizedQuery)) base.roundFilter = 'Quarter-final';
  else if (/\bfinals?\b/i.test(strict)) base.roundFilter = 'Final';

  // 4. Ambiguous standalone term detection (e.g. "Ronaldo", "United", "FCB")
  if (tokens.length === 1 && AMBIGUOUS_TERMS[tokens[0]]) {
    base.ambiguous.push(AMBIGUOUS_TERMS[tokens[0]]);
  }

  // 5. Strip date/intent/filler words to isolate entity phrase for matchup/rivalry/team parsing
  let entityPhrase = normalizedQuery
    .replace(/\b(todays?|tomorrows?|yesterdays?|matches?|match|games?|game|fixtures?|schedule|results?|scores?|football|soccer|live|playing now|right now|upcoming|next|last|previous|recent|standings?|table|points|stats?|statistics|goals?|assists?|news|headlines?|in|on|from|during|of|the|for|at)\b/gi, ' ')
    .replace(/\b(19\d{2}|20\d{2})\b/g, ' ')
    .replace(/\b(semi[\s-]?final|quarter[\s-]?final|final|finals)\b/gi, ' ')
    .replace(new RegExp(`\\b(${Object.keys(MONTH_MAP).join('|')})\\b`, 'gi'), ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // Remove trailing dangling "vs" / "v" (e.g. autocomplete "real madrid vs")
  const trailingVsMatch = entityPhrase.match(/^(.+?)\s+(?:vs\.?|v\.?|versus|against)$/i);
  if (trailingVsMatch) {
    const leftTeam = resolveTeamFromPhrase(trailingVsMatch[1], base.genderScope);
    if (leftTeam) {
      base.teamA = leftTeam.entity;
      base.intent = 'matchup';
      base.isMatchup = true;
      base.opponentHints = getSuggestedOpponentsForTeam(leftTeam.entity.id);
      if (leftTeam.correctedFrom) base.didYouMean = `${leftTeam.entity.name} vs`;
      return base;
    }
  }

  // 6. Rivalry recognition (e.g. "El Clasico", "Kolkata Derby", "Manchester Derby")
  const rivalry = findRivalryMatch(entityPhrase) || findRivalryMatch(strict);
  if (rivalry) {
    base.rivalry = rivalry;
    base.teamA = getTeamEntityById(rivalry.teamAId);
    base.teamB = getTeamEntityById(rivalry.teamBId);
    base.isMatchup = true;
    base.isExactPairRequired = true;
    base.intent = 'rivalry';
    if (base.genderScope === 'ALL') base.genderScope = rivalry.gender;
    return base;
  }

  // 7. Competition recognition (check before fuzzy single-team fallback)
  for (const comp of SEARCH_COMPETITION_ALIASES) {
    const compMatch = comp.aliases.some(
      (a) =>
        entityPhrase === a ||
        strict === a ||
        new RegExp(`\\b${a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(strict) ||
        (entityPhrase.length >= 6 && a.length >= 6 && fuzzySimilarity(entityPhrase, a) >= 0.80)
    );
    if (compMatch) {
      base.matchedCompetition = { id: comp.id, name: comp.name, gender: comp.gender };
      if (comp.gender === 'WOMEN' && base.genderScope === 'ALL') {
        base.genderScope = 'WOMEN';
      }
      if (entityPhrase.length >= 6 && fuzzySimilarity(entityPhrase, comp.name) >= 0.80 && !strict.includes(comp.name.toLowerCase())) {
        base.didYouMean = comp.name;
      }
      break;
    }
  }

  // 8. Matchup parsing WITH explicit separator
  const splitPair = splitMatchupQuery(entityPhrase);
  if (splitPair) {
    const [leftRaw, rightRaw] = splitPair;
    const leftMatch = resolveTeamFromPhrase(leftRaw, base.genderScope);
    const rightMatch = resolveTeamFromPhrase(rightRaw, base.genderScope);
    if (leftMatch) base.teamA = leftMatch.entity;
    if (rightMatch) base.teamB = rightMatch.entity;

    if (leftMatch && rightMatch && leftMatch.entity.id !== rightMatch.entity.id) {
      base.isMatchup = true;
      base.isExactPairRequired = true;
      base.intent = 'matchup';
      if (leftMatch.correctedFrom || rightMatch.correctedFrom) {
        base.didYouMean = `${leftMatch.entity.name} vs ${rightMatch.entity.name}`;
      }
      return base;
    }

    // Even if one or both aren't in the static alias registry, keep matchup intent
    // so the server can resolve both sides via ESPN's live team search API.
    if (leftRaw.length >= 2 && rightRaw.length >= 2) {
      base.isMatchup = true;
      base.isExactPairRequired = true;
      base.intent = 'matchup';
      return base;
    }
  }

  // 9. Matchup parsing WITHOUT explicit separator (e.g. "Real Madrid Barcelona", "Argentina France 2022")
  const sepLessPair = detectSeparatorlessPair(entityPhrase, base.genderScope);
  if (sepLessPair) {
    base.teamA = sepLessPair.teamA;
    base.teamB = sepLessPair.teamB;
    base.isMatchup = true;
    base.isExactPairRequired = true;
    base.intent = 'matchup';
    if (sepLessPair.corrected) base.didYouMean = sepLessPair.corrected;
    return base;
  }

  // 10. Player alias matching (handles "CR7", "Messi", "Christiano Ronaldo", etc.)
  for (const pl of SEARCH_PLAYER_ALIASES) {
    const exactAlias = pl.aliases.some((a) => entityPhrase === a || strict === a);
    const fuzzyAlias =
      !exactAlias &&
      entityPhrase.length >= 6 &&
      pl.aliases.some((a) => a.length >= 6 && fuzzySimilarity(entityPhrase, a) >= 0.8);
    if (exactAlias || fuzzyAlias) {
      base.matchedPlayer = { id: pl.id, name: pl.name, gender: pl.gender };
      if (fuzzyAlias && !exactAlias) {
        base.didYouMean = pl.name;
      }
      // If query is solely player or player + stats/goals/news, set player intent
      if (tokens.length <= 3 || base.wantsStats) {
        base.intent = 'player';
        return base;
      }
      break;
    }
  }

  // 11. Single team resolution (e.g. "Real Madird", "Mohun Bagan", "Barcelona Women", "Man Utd")
  const singleTeam = resolveTeamFromPhrase(entityPhrase, base.genderScope);
  if (singleTeam && !base.wantsStandings && (!base.matchedCompetition || singleTeam.score >= 95)) {
    base.teamA = singleTeam.entity;
    if (singleTeam.correctedFrom && normalizeStrictKey(entityPhrase) !== normalizeStrictKey(singleTeam.entity.name)) {
      base.didYouMean = singleTeam.entity.name;
    }
    base.intent = base.wantsNews ? 'news' : 'team';
    return base;
  }

  // 12. Primary intent precedence for remaining queries
  if (base.wantsStandings) {
    base.intent = 'standings';
  } else if (base.statusFilter === 'LIVE' && !base.matchedCompetition && !base.teamA) {
    base.intent = 'live_matches';
  } else if (base.dateStr && !base.matchedCompetition && !base.teamA) {
    base.intent = 'date_fixtures';
  } else if (base.wantsHistorical && (base.matchedCompetition || base.roundFilter)) {
    base.intent = 'historical';
  } else if (base.matchedCompetition) {
    base.intent = 'competition';
  } else if (base.wantsNews) {
    base.intent = 'news';
  } else if (base.genderScope === 'WOMEN' && tokens.length <= 3) {
    base.intent = 'womens';
  } else if (base.genderScope === 'YOUTH' && tokens.length <= 3) {
    base.intent = 'youth';
  }

  return base;
}

/**
 * Returns verified rival / common opponents for autocomplete hints like "real madrid vs".
 */
export function getSuggestedOpponentsForTeam(teamId: string): SearchEntityRef[] {
  const results: SearchEntityRef[] = [];
  const seen = new Set<string>([teamId]);
  for (const r of SEARCH_RIVALRY_REGISTRY) {
    if (r.teamAId === teamId && !seen.has(r.teamBId)) {
      const ent = getTeamEntityById(r.teamBId);
      if (ent) {
        results.push(ent);
        seen.add(ent.id);
      }
    } else if (r.teamBId === teamId && !seen.has(r.teamAId)) {
      const ent = getTeamEntityById(r.teamAId);
      if (ent) {
        results.push(ent);
        seen.add(ent.id);
      }
    }
  }
  return results.slice(0, 5);
}

// =========================================================================
// 9. EXACT MATCHUP & ENTITY MATCHING HELPERS
// =========================================================================

const GENERIC_TEAM_ALIASES = new Set([
  'real',
  'madrid',
  'city',
  'united',
  'villa',
  'inter',
  'athletic',
  'atletico',
  'sporting',
  'milan',
  'paris',
  'rovers',
  'wanderers',
  'town',
  'club',
  'fc',
  'sc',
  'ac',
  'cf',
]);

function hasWordBoundaryMatch(haystack: string, needle: string): boolean {
  if (!haystack || !needle) return false;
  if (haystack === needle) return true;
  const escaped = needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|\\s)${escaped}(?:$|\\s)`).test(haystack);
}

function teamMatchesEntity(
  matchTeam: { id?: string; name?: string; shortName?: string; code?: string },
  entity: SearchEntityRef
): boolean {
  const cleanMatchId = String(matchTeam.id || '').replace(/^(team-|espn-|wteam-)/, '');
  const cleanEntityId = String(entity.id || '').replace(/^(team-|espn-|wteam-)/, '');
  const matchIsNumeric = /^\d+$/.test(cleanMatchId);

  // Authoritative ESPN numeric ID check: if both sides carry real numeric IDs,
  // trust them strictly and NEVER fall through to loose substring matching!
  if (entity.providerNumericId && matchIsNumeric) {
    return cleanMatchId === entity.providerNumericId;
  }
  if (entity.providerNumericId && cleanMatchId === entity.providerNumericId) {
    return true;
  }
  if (cleanMatchId && !matchIsNumeric && cleanMatchId === cleanEntityId) {
    return true;
  }

  const mName = normalizeStrictKey(`${matchTeam.name || ''} ${matchTeam.shortName || ''}`);
  if (!mName) return false;

  // Enforce strict gender separation for women's teams vs men's teams on name fallback
  const matchIsWomen = /\b(women|woman|femeni|feminin|femenino|ladies|\bw\b)\b/i.test(mName);
  if (entity.gender === 'WOMEN' && !matchIsWomen) return false;
  if (entity.gender === 'MEN' && matchIsWomen) return false;

  const entityNormName = normalizeStrictKey(entity.name);
  const mOnlyName = normalizeStrictKey(matchTeam.name || '');
  if (mOnlyName && mOnlyName === entityNormName) return true;
  if (hasWordBoundaryMatch(mName, entityNormName)) return true;

  return entity.aliases.some((alias) => {
    const aNorm = normalizeStrictKey(alias);
    if (aNorm.length < 4) return false;
    if (GENERIC_TEAM_ALIASES.has(aNorm)) return false;
    return mOnlyName === aNorm || hasWordBoundaryMatch(mOnlyName || mName, aNorm);
  });
}

/**
 * STRICT two-team matchup check: BOTH teamA AND teamB must appear in
 * the fixture in either home/away orientation. Never returns a single-team match!
 */
export function isExactMatchup(
  match: Match,
  teamA: SearchEntityRef,
  teamB: SearchEntityRef
): boolean {
  const homeMatchesA = teamMatchesEntity(match.homeTeam, teamA);
  const awayMatchesB = teamMatchesEntity(match.awayTeam, teamB);
  if (homeMatchesA && awayMatchesB) return true;

  const homeMatchesB = teamMatchesEntity(match.homeTeam, teamB);
  const awayMatchesA = teamMatchesEntity(match.awayTeam, teamA);
  if (homeMatchesB && awayMatchesA) return true;

  return false;
}

export function matchInvolvesTeam(match: Match, team: SearchEntityRef): boolean {
  return teamMatchesEntity(match.homeTeam, team) || teamMatchesEntity(match.awayTeam, team);
}

/**
 * Filters a match against optional year/season/date/round/status/gender intent constraints.
 */
export function matchSatisfiesParsedFilters(match: Match, parsed: ParsedFootballQuery): boolean {
  if (parsed.genderScope === 'WOMEN' && match.gender !== 'WOMEN') {
    const compLower = `${match.competitionName || ''} ${match.homeTeam.name} ${match.awayTeam.name}`.toLowerCase();
    if (!/\b(women|woman|femeni|feminin|wsl|uwcl|iwl|nwsl|liga f)\b/.test(compLower)) return false;
  }
  if (parsed.genderScope === 'YOUTH' && match.ageGroup && !String(match.ageGroup).startsWith('U')) {
    return false;
  }
  if (parsed.statusFilter) {
    if (parsed.statusFilter === 'LIVE' && match.status !== 'LIVE' && match.status !== 'HT') return false;
    if (parsed.statusFilter === 'SCHEDULED' && match.status !== 'SCHEDULED') return false;
    if (parsed.statusFilter === 'FINISHED' && match.status !== 'FINISHED') return false;
  }
  if (parsed.year) {
    const matchYear = (match.date || '').slice(0, 4);
    const matchSeason = match.season || '';
    if (matchYear !== String(parsed.year) && !matchSeason.includes(String(parsed.year))) {
      return false;
    }
  }
  if (parsed.dateStr) {
    if (!String(match.date || '').startsWith(parsed.dateStr)) {
      return false;
    }
  }
  if (parsed.roundFilter) {
    const hay = `${match.round || ''} ${match.competitionName || ''}`.toLowerCase();
    if (!hay.includes(parsed.roundFilter.toLowerCase())) {
      return false;
    }
  }
  return true;
}

/**
 * Scores a local Team/Player/Competition record against the query.
 * Popularity is only a tiny tie-breaker so smaller clubs still beat giant clubs on exact match.
 */
export function scoreLocalTextMatch(
  query: string,
  primaryName: string,
  extraFields: string[] = [],
  popularityBoost = 0
): number {
  const q = normalizeStrictKey(query);
  const p = normalizeStrictKey(primaryName);
  if (!q || !p) return 0;
  if (p === q) return 1000 + popularityBoost;
  if (p.startsWith(q)) return 820 + popularityBoost;
  if (p.includes(q)) return 700 + popularityBoost;

  const extra = normalizeStrictKey(extraFields.join(' '));
  const qTokens = q.split(' ').filter(Boolean);
  if (qTokens.length > 0 && qTokens.every((t) => `${p} ${extra}`.includes(t))) {
    return 620 + popularityBoost;
  }

  // Fuzzy fallback only for meaningful words (>= 4 chars)
  if (q.length >= 4) {
    const sim = fuzzySimilarity(q, p);
    if (sim >= 0.72) {
      return Math.round(sim * 600) + popularityBoost;
    }
    const pTokens = p.split(' ').filter(Boolean);
    if (qTokens.length > 0 && qTokens.every((qt) => pTokens.some((pt) => tokenFuzzyMatch(qt, pt)))) {
      return 520 + popularityBoost;
    }
  }

  if (qTokens.some((t) => t.length >= 3 && extra.includes(t))) {
    return 320 + popularityBoost;
  }

  return 0;
}

/**
 * Converts a local Match list into ranked matches for a parsed query.
 */
export function rankAndFilterMatches(
  allMatches: Match[],
  parsed: ParsedFootballQuery
): { exact: Match[]; related: Match[] } {
  const seenExact = new Set<string>();
  const seenRelated = new Set<string>();
  const exact: Match[] = [];
  const related: Match[] = [];

  for (const m of allMatches) {
    if (!m || !m.id) continue;
    const key = m.providerMatchId || m.id;

    // 1. Exact two-team matchup / rivalry
    if (parsed.isExactPairRequired && parsed.teamA && parsed.teamB) {
      if (isExactMatchup(m, parsed.teamA, parsed.teamB)) {
        if (matchSatisfiesParsedFilters(m, parsed) && !seenExact.has(key)) {
          seenExact.add(key);
          exact.push(m);
        }
      } else if (
        (matchInvolvesTeam(m, parsed.teamA) || matchInvolvesTeam(m, parsed.teamB)) &&
        !seenRelated.has(key)
      ) {
        seenRelated.add(key);
        related.push(m);
      }
      continue;
    }

    // 2. Single team query
    if (parsed.teamA && !parsed.teamB) {
      if (matchInvolvesTeam(m, parsed.teamA) && matchSatisfiesParsedFilters(m, parsed) && !seenExact.has(key)) {
        seenExact.add(key);
        exact.push(m);
      }
      continue;
    }

    // 3. Competition / Historical / Date / Live / Women's / General
    const hay = normalizeStrictKey(
      `${m.homeTeam.name} ${m.homeTeam.shortName || ''} ${m.awayTeam.name} ${m.awayTeam.shortName || ''} ${m.competitionName || ''} ${m.round || ''} ${m.date || ''}`
    );

    if (parsed.matchedCompetition) {
      const compMatch =
        m.competitionId === parsed.matchedCompetition.id ||
        hay.includes(normalizeStrictKey(parsed.matchedCompetition.name));
      if (compMatch && matchSatisfiesParsedFilters(m, parsed) && !seenExact.has(key)) {
        seenExact.add(key);
        exact.push(m);
      }
      continue;
    }

    if (parsed.intent === 'live_matches') {
      if ((m.status === 'LIVE' || m.status === 'HT') && !seenExact.has(key)) {
        seenExact.add(key);
        exact.push(m);
      }
      continue;
    }

    if (parsed.intent === 'date_fixtures' || parsed.intent === 'womens' || parsed.intent === 'youth') {
      if (matchSatisfiesParsedFilters(m, parsed) && !seenExact.has(key)) {
        seenExact.add(key);
        exact.push(m);
      }
      continue;
    }

    if (parsed.roundFilter || parsed.year) {
      if (matchSatisfiesParsedFilters(m, parsed) && !seenExact.has(key)) {
        seenExact.add(key);
        exact.push(m);
      }
      continue;
    }

    // General keyword fallback across full match text
    const meaningfulTokens = parsed.tokens.filter((t) => t.length >= 2);
    if (meaningfulTokens.length > 0 && meaningfulTokens.every((t) => hay.includes(t))) {
      if (!seenExact.has(key)) {
        seenExact.add(key);
        exact.push(m);
      }
    }
  }

  // Sort: LIVE first, then upcoming soonest, then most recent finished
  const sortFn = (a: Match, b: Match): number => {
    const rank = (s: string) => (s === 'LIVE' || s === 'HT' ? 0 : s === 'SCHEDULED' ? 1 : 2);
    const ra = rank(a.status);
    const rb = rank(b.status);
    if (ra !== rb) return ra - rb;
    if (a.status === 'SCHEDULED') return (a.date || '').localeCompare(b.date || '');
    return (b.date || '').localeCompare(a.date || '');
  };

  exact.sort(sortFn);
  related.sort(sortFn);

  return { exact, related };
}

/**
 * Helper to check local Teams, Players, Competitions cleanly for immediate autocomplete.
 */
export function filterLocalCatalog(
  parsed: ParsedFootballQuery,
  teams: Team[],
  players: Player[],
  competitions: Competition[]
): {
  teams: Team[];
  players: Player[];
  competitions: Competition[];
} {
  const q = parsed.rawQuery;

  // Teams
  const scoredTeams = teams
    .map((t) => {
      let score = 0;
      if (parsed.teamA && (t.id === parsed.teamA.id || normalizeStrictKey(t.name).includes(normalizeStrictKey(parsed.teamA.name)))) {
        score = 1200;
      } else if (parsed.teamB && (t.id === parsed.teamB.id || normalizeStrictKey(t.name).includes(normalizeStrictKey(parsed.teamB.name)))) {
        score = 1190;
      } else {
        score = scoreLocalTextMatch(q, t.shortName || t.name, [t.name, t.code || '', t.country || '', t.leagueName || ''], 0);
      }
      return { item: t, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.item);

  // Players
  const scoredPlayers = players
    .map((p) => {
      let score = 0;
      if (parsed.matchedPlayer && (p.id === parsed.matchedPlayer.id || normalizeStrictKey(p.name) === normalizeStrictKey(parsed.matchedPlayer.name))) {
        score = 1200;
      } else {
        score = scoreLocalTextMatch(q, p.name, [p.shortName || '', p.currentTeamName || '', p.nationality || '', p.position || ''], 0);
      }
      return { item: p, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.item);

  // Competitions
  const scoredComps = competitions
    .map((c) => {
      let score = 0;
      if (parsed.matchedCompetition && (c.id === parsed.matchedCompetition.id || normalizeStrictKey(c.name).includes(normalizeStrictKey(parsed.matchedCompetition.name)))) {
        score = 1200;
      } else {
        score = scoreLocalTextMatch(q, c.name, [c.shortName || '', c.country || '', c.type || ''], 0);
      }
      return { item: c, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.item);

  return {
    teams: scoredTeams,
    players: scoredPlayers,
    competitions: scoredComps,
  };
}
