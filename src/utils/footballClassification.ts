/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Authoritative Football Classification Engine, Competition Registry,
 * Timezone Formatting, Data Integrity Checks, Priority Sorting, and Deduplication.
 *
 * STRICT ACCURACY POLICY:
 * - Use verified provider metadata first, stable provider IDs/slugs second,
 *   and verified canonical competition names/season slugs as fallback.
 * - Never automatically classify an unknown competition as Men's football.
 * - Never confuse age group (U23/U21/U19/U17) or competition format with gender.
 * - Never display the word "Unclassified" to users; unknown items group under "Other".
 * - Default timezone is the device IANA zone with Asia/Kolkata as fallback.
 */

import type {
  CompetitionFormat,
  CompetitionScope,
  FootballAgeGroup,
  Match,
  NormalizedMatchStatus,
} from '../types/football.js';

export type FootballCategory = 'MEN' | 'WOMEN' | 'YOUTH' | 'MIXED' | 'UNKNOWN';
export type FootballCategoryFilter = 'ALL' | 'MEN' | 'WOMEN' | 'YOUTH' | 'UNCLASSIFIED';

export const CATEGORY_LABELS: Record<FootballCategory, string> = {
  MEN: "Men's Football",
  WOMEN: "Women's Football",
  YOUTH: 'Youth Football',
  MIXED: 'Mixed Football',
  UNKNOWN: 'Other',
};

export const CATEGORY_SHORT_LABELS: Record<FootballCategory, string> = {
  MEN: "Men's",
  WOMEN: "Women's",
  YOUTH: 'Youth',
  MIXED: 'Mixed',
  UNKNOWN: 'Other',
};

export interface CompetitionRegistryEntry {
  slug: string;
  espnId?: string;
  fdCode?: string;
  displayName: string;
  country: string;
  gender: 'MEN' | 'WOMEN' | 'MIXED' | 'UNKNOWN';
  ageGroup: FootballAgeGroup;
  scope: CompetitionScope;
  format: CompetitionFormat;
  /** 1 = top priority, 2 = notable / Indian Football League, 3 = lower-priority/small */
  tier: 1 | 2 | 3;
  /** Lower number ranks higher */
  priority: number;
  emblemUrl?: string;
}

/**
 * Single authoritative competition registry covering ESPN numeric league IDs,
 * ESPN slugs, and football-data.org short codes verified against live provider responses.
 * Priority ordering strictly matches FootBuzz configuration:
 *   1. Indian Super League
 *   2. Premier League
 *   3. UEFA Champions League
 *   4. La Liga
 *   5. Serie A
 *   6. Bundesliga
 *   7. Ligue 1
 *   8. FIFA World Cup
 *   9. Women's Super League, UEFA Women's Champions League, NWSL
 *  10. Indian Football League (above smaller leagues, below 1-9)
 */
export const COMPETITION_REGISTRY: CompetitionRegistryEntry[] = [
  // --- TIER 1: PRIORITY COMPETITIONS (EXACT ORDER 1-9) ---
  { slug: 'ind.1', espnId: '8316', displayName: 'Indian Super League', country: 'India', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 1, priority: 10 },
  { slug: 'eng.1', espnId: '700', fdCode: 'pl', displayName: 'Premier League', country: 'England', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 1, priority: 20 },
  { slug: 'uefa.champions', espnId: '775', fdCode: 'cl', displayName: 'UEFA Champions League', country: 'Europe', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'CONTINENTAL', tier: 1, priority: 30 },
  { slug: 'esp.1', espnId: '740', fdCode: 'pd', displayName: 'La Liga', country: 'Spain', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 1, priority: 40 },
  { slug: 'ita.1', espnId: '730', fdCode: 'sa', displayName: 'Serie A', country: 'Italy', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 1, priority: 50 },
  { slug: 'ger.1', espnId: '720', fdCode: 'bl1', displayName: 'Bundesliga', country: 'Germany', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 1, priority: 60 },
  { slug: 'fra.1', espnId: '710', fdCode: 'fl1', displayName: 'Ligue 1', country: 'France', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 1, priority: 70 },
  { slug: 'fifa.world', espnId: '606', fdCode: 'wc', displayName: 'FIFA World Cup', country: 'International', gender: 'MEN', ageGroup: 'SENIOR', scope: 'INTERNATIONAL', format: 'WORLD_TOURNAMENT', tier: 1, priority: 80 },
  { slug: 'fifa.wwc', espnId: '795', displayName: "FIFA Women's World Cup", country: 'International', gender: 'WOMEN', ageGroup: 'SENIOR', scope: 'INTERNATIONAL', format: 'WORLD_TOURNAMENT', tier: 1, priority: 82 },
  { slug: 'eng.w.1', espnId: '8097', displayName: "Women's Super League", country: 'England', gender: 'WOMEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 1, priority: 90 },
  { slug: 'uefa.wchampions', espnId: '19483', displayName: "UEFA Women's Champions League", country: 'Europe', gender: 'WOMEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'CONTINENTAL', tier: 1, priority: 91 },
  { slug: 'usa.nwsl', espnId: '8301', displayName: 'NWSL', country: 'United States', gender: 'WOMEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 1, priority: 92 },

  // --- TIER 2: INDIAN FOOTBALL LEAGUE & MAJOR SECONDARY / WOMEN'S ---
  { slug: 'ind.2', espnId: '18505', displayName: 'Indian Football League', country: 'India', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 2, priority: 100 },
  { slug: 'ind.iwl', displayName: "Indian Women's League", country: 'India', gender: 'WOMEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 2, priority: 105 },
  { slug: 'ind.supercup', displayName: 'Indian Super Cup', country: 'India', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_CUP', tier: 2, priority: 110 },
  { slug: 'esp.w.1', espnId: '20956', displayName: 'Liga F', country: 'Spain', gender: 'WOMEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 2, priority: 115 },
  { slug: 'fra.w.1', espnId: '20955', displayName: 'Première Ligue Féminine', country: 'France', gender: 'WOMEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 2, priority: 116 },
  { slug: 'ger.w.1', displayName: 'Frauen-Bundesliga', country: 'Germany', gender: 'WOMEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 2, priority: 117 },
  { slug: 'ita.w.1', displayName: 'Serie A Femminile', country: 'Italy', gender: 'WOMEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 2, priority: 118 },
  { slug: 'aus.w.1', espnId: '18992', displayName: 'A-League Women', country: 'Australia', gender: 'WOMEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 2, priority: 120 },
  { slug: 'eng.w.fa', espnId: '20226', displayName: "Women's FA Cup", country: 'England', gender: 'WOMEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_CUP', tier: 2, priority: 121 },
  { slug: 'eng.w.league_cup', espnId: '23390', displayName: "Women's League Cup", country: 'England', gender: 'WOMEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_CUP', tier: 2, priority: 122 },
  { slug: 'uefa.weuro', espnId: '17915', displayName: "UEFA Women's Euro", country: 'Europe', gender: 'WOMEN', ageGroup: 'SENIOR', scope: 'INTERNATIONAL', format: 'CONTINENTAL', tier: 2, priority: 123 },
  { slug: 'fifa.friendly.w', espnId: '3923', displayName: "Women's International Friendly", country: 'International', gender: 'WOMEN', ageGroup: 'SENIOR', scope: 'INTERNATIONAL', format: 'FRIENDLY', tier: 2, priority: 124 },
  { slug: 'fifa.w.friendly', displayName: "Women's International Friendly", country: 'International', gender: 'WOMEN', ageGroup: 'SENIOR', scope: 'INTERNATIONAL', format: 'FRIENDLY', tier: 2, priority: 124 },
  { slug: 'conmebol.wcopa', displayName: 'Copa América Femenina', country: 'South America', gender: 'WOMEN', ageGroup: 'SENIOR', scope: 'INTERNATIONAL', format: 'CONTINENTAL', tier: 2, priority: 125 },
  { slug: 'concacaf.wgold', displayName: 'Concacaf W Gold Cup', country: 'North America', gender: 'WOMEN', ageGroup: 'SENIOR', scope: 'INTERNATIONAL', format: 'CONTINENTAL', tier: 2, priority: 126 },
  { slug: 'olympics.w.soccer', displayName: "Women's Olympic Football", country: 'International', gender: 'WOMEN', ageGroup: 'SENIOR', scope: 'INTERNATIONAL', format: 'WORLD_TOURNAMENT', tier: 2, priority: 127 },

  // --- TIER 3: OTHER DOMESTIC, CONTINENTAL, INTERNATIONAL & REGIONAL LEAGUES ---
  { slug: 'uefa.europa', espnId: '776', fdCode: 'el', displayName: 'UEFA Europa League', country: 'Europe', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'CONTINENTAL', tier: 3, priority: 200 },
  { slug: 'uefa.europa.conf', espnId: '20296', fdCode: 'ec', displayName: 'UEFA Conference League', country: 'Europe', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'CONTINENTAL', tier: 3, priority: 205 },
  { slug: 'uefa.super_cup', espnId: '5462', displayName: 'UEFA Super Cup', country: 'Europe', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'CONTINENTAL', tier: 3, priority: 210 },
  { slug: 'uefa.euro', espnId: '781', displayName: 'UEFA Euro', country: 'Europe', gender: 'MEN', ageGroup: 'SENIOR', scope: 'INTERNATIONAL', format: 'CONTINENTAL', tier: 3, priority: 212 },
  { slug: 'uefa.nations', espnId: '2395', displayName: 'UEFA Nations League', country: 'Europe', gender: 'MEN', ageGroup: 'SENIOR', scope: 'INTERNATIONAL', format: 'CONTINENTAL', tier: 3, priority: 215 },
  { slug: 'fifa.cwc', espnId: '5501', displayName: 'FIFA Club World Cup', country: 'International', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'WORLD_TOURNAMENT', tier: 3, priority: 218 },
  { slug: 'conmebol.america', espnId: '780', displayName: 'Copa América', country: 'South America', gender: 'MEN', ageGroup: 'SENIOR', scope: 'INTERNATIONAL', format: 'CONTINENTAL', tier: 3, priority: 220 },
  { slug: 'conmebol.libertadores', espnId: '783', displayName: 'CONMEBOL Libertadores', country: 'South America', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'CONTINENTAL', tier: 3, priority: 222 },
  { slug: 'conmebol.sudamericana', espnId: '5454', displayName: 'CONMEBOL Sudamericana', country: 'South America', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'CONTINENTAL', tier: 3, priority: 224 },
  { slug: 'caf.nations', espnId: '3908', displayName: 'Africa Cup of Nations', country: 'Africa', gender: 'MEN', ageGroup: 'SENIOR', scope: 'INTERNATIONAL', format: 'CONTINENTAL', tier: 3, priority: 226 },
  { slug: 'caf.champions', espnId: '2391', displayName: 'CAF Champions League', country: 'Africa', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'CONTINENTAL', tier: 3, priority: 227 },
  { slug: 'afc.champions', espnId: '3902', displayName: 'AFC Champions League Elite', country: 'Asia', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'CONTINENTAL', tier: 3, priority: 228 },
  { slug: 'afc.champions2', displayName: 'AFC Champions League Two', country: 'Asia', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'CONTINENTAL', tier: 3, priority: 229 },
  { slug: 'afc.asian', displayName: 'AFC Asian Cup', country: 'Asia', gender: 'MEN', ageGroup: 'SENIOR', scope: 'INTERNATIONAL', format: 'CONTINENTAL', tier: 3, priority: 230 },
  { slug: 'concacaf.gold', espnId: '4004', displayName: 'Concacaf Gold Cup', country: 'North America', gender: 'MEN', ageGroup: 'SENIOR', scope: 'INTERNATIONAL', format: 'CONTINENTAL', tier: 3, priority: 231 },
  { slug: 'concacaf.nations.league', espnId: '19267', displayName: 'Concacaf Nations League', country: 'North America', gender: 'MEN', ageGroup: 'SENIOR', scope: 'INTERNATIONAL', format: 'CONTINENTAL', tier: 3, priority: 232 },
  { slug: 'eng.fa', espnId: '3918', displayName: 'FA Cup', country: 'England', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_CUP', tier: 3, priority: 240 },
  { slug: 'eng.league_cup', espnId: '3920', displayName: 'EFL Cup', country: 'England', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_CUP', tier: 3, priority: 241 },
  { slug: 'eng.charity', espnId: '5329', displayName: 'FA Community Shield', country: 'England', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_CUP', tier: 3, priority: 242 },
  { slug: 'esp.copa_del_rey', espnId: '3951', displayName: 'Copa del Rey', country: 'Spain', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_CUP', tier: 3, priority: 243 },
  { slug: 'esp.super_cup', espnId: '8102', displayName: 'Supercopa de España', country: 'Spain', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_CUP', tier: 3, priority: 244 },
  { slug: 'ita.coppa_italia', espnId: '3956', displayName: 'Coppa Italia', country: 'Italy', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_CUP', tier: 3, priority: 245 },
  { slug: 'ita.super_cup', espnId: '8103', displayName: 'Supercoppa Italiana', country: 'Italy', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_CUP', tier: 3, priority: 246 },
  { slug: 'ger.dfb_pokal', espnId: '3954', displayName: 'DFB-Pokal', country: 'Germany', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_CUP', tier: 3, priority: 247 },
  { slug: 'ger.super_cup', espnId: '8101', displayName: 'DFL-Supercup', country: 'Germany', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_CUP', tier: 3, priority: 248 },
  { slug: 'fra.coupe_de_france', espnId: '3952', displayName: 'Coupe de France', country: 'France', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_CUP', tier: 3, priority: 249 },
  { slug: 'fra.super_cup', espnId: '8357', displayName: 'Trophée des Champions', country: 'France', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_CUP', tier: 3, priority: 250 },
  { slug: 'por.taca.portugal', espnId: '20922', displayName: 'Taça de Portugal', country: 'Portugal', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_CUP', tier: 3, priority: 251 },
  { slug: 'eng.2', espnId: '3914', displayName: 'EFL Championship', country: 'England', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 260 },
  { slug: 'ned.1', espnId: '725', fdCode: 'ded', displayName: 'Eredivisie', country: 'Netherlands', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 265 },
  { slug: 'por.1', espnId: '715', fdCode: 'ppl', displayName: 'Primeira Liga', country: 'Portugal', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 266 },
  { slug: 'sco.1', espnId: '735', displayName: 'Scottish Premiership', country: 'Scotland', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 267 },
  { slug: 'bel.1', espnId: '3901', displayName: 'Belgian Pro League', country: 'Belgium', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 268 },
  { slug: 'tur.1', espnId: '3946', displayName: 'Süper Lig', country: 'Turkey', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 269 },
  { slug: 'usa.1', espnId: '770', displayName: 'MLS', country: 'United States', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 270 },
  { slug: 'sau.1', espnId: '21231', displayName: 'Saudi Pro League', country: 'Saudi Arabia', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 271 },
  { slug: 'bra.1', espnId: '630', fdCode: 'bsa', displayName: 'Brasileirão Série A', country: 'Brazil', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 272 },
  { slug: 'arg.1', espnId: '745', displayName: 'Liga Profesional', country: 'Argentina', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 273 },
  { slug: 'mex.1', espnId: '760', displayName: 'Liga MX', country: 'Mexico', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 274 },
  { slug: 'jpn.1', espnId: '750', displayName: 'J1 League', country: 'Japan', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 275 },
  { slug: 'kor.1', displayName: 'K League 1', country: 'South Korea', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 276 },
  { slug: 'chn.1', espnId: '8376', displayName: 'Chinese Super League', country: 'China', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 277 },
  { slug: 'aus.1', espnId: '3906', displayName: 'A-League Men', country: 'Australia', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 278 },
  { slug: 'esp.2', espnId: '3921', displayName: 'LaLiga 2', country: 'Spain', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 300 },
  { slug: 'ita.2', espnId: '3931', displayName: 'Serie B', country: 'Italy', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 301 },
  { slug: 'ger.2', espnId: '3927', displayName: '2. Bundesliga', country: 'Germany', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 302 },
  { slug: 'fra.2', espnId: '3926', displayName: 'Ligue 2', country: 'France', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 303 },
  { slug: 'ned.2', espnId: '3933', displayName: 'Eerste Divisie', country: 'Netherlands', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 304 },
  { slug: 'eng.3', espnId: '3915', displayName: 'EFL League One', country: 'England', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 310 },
  { slug: 'eng.4', espnId: '3916', displayName: 'EFL League Two', country: 'England', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 311 },
  { slug: 'eng.5', espnId: '3917', displayName: 'National League', country: 'England', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 312 },
  { slug: 'sco.2', espnId: '3940', displayName: 'Scottish Championship', country: 'Scotland', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 320 },
  { slug: 'sco.3', espnId: '3941', displayName: 'Scottish League One', country: 'Scotland', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 321 },
  { slug: 'gre.1', espnId: '3955', displayName: 'Greek Super League', country: 'Greece', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 330 },
  { slug: 'cyp.1', espnId: '5346', displayName: 'Cypriot First Division', country: 'Cyprus', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 331 },
  { slug: 'isr.1', espnId: '10750', displayName: 'Israeli Premier League', country: 'Israel', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 332 },
  { slug: 'irl.1', espnId: '3930', displayName: 'League of Ireland Premier', country: 'Ireland', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 333 },
  { slug: 'nir.1', espnId: '3958', displayName: 'NIFL Premiership', country: 'Northern Ireland', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 334 },
  { slug: 'wal.1', espnId: '3963', displayName: 'Cymru Premier', country: 'Wales', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 335 },
  { slug: 'rsa.1', espnId: '3937', displayName: 'South African Premiership', country: 'South Africa', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 340 },
  { slug: 'col.1', espnId: '650', displayName: 'Categoría Primera A', country: 'Colombia', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 341 },
  { slug: 'chi.1', espnId: '640', displayName: 'Chilean Primera División', country: 'Chile', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 342 },
  { slug: 'per.1', espnId: '670', displayName: 'Peruvian Liga 1', country: 'Peru', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 343 },
  { slug: 'ecu.1', espnId: '660', displayName: 'LigaPro Ecuador', country: 'Ecuador', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 344 },
  { slug: 'uru.1', espnId: '680', displayName: 'Liga AUF Uruguaya', country: 'Uruguay', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 345 },
  { slug: 'bol.1', espnId: '620', displayName: 'Bolivian Liga Profesional', country: 'Bolivia', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 346 },
  { slug: 'par.1', espnId: '3934', displayName: 'Paraguayan Primera División', country: 'Paraguay', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 347 },
  { slug: 'ven.1', espnId: '3949', displayName: 'Venezuelan Primera División', country: 'Venezuela', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 348 },
  { slug: 'crc.1', espnId: '4005', displayName: 'Costa Rican Primera División', country: 'Costa Rica', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 350 },
  { slug: 'hon.1', espnId: '3929', displayName: 'Honduran Liga Nacional', country: 'Honduras', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 351 },
  { slug: 'gua.1', espnId: '3928', displayName: 'Guatemalan Liga Nacional', country: 'Guatemala', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 352 },
  { slug: 'slv.1', espnId: '3943', displayName: 'Salvadoran Primera División', country: 'El Salvador', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 353 },
  { slug: 'jam.1', espnId: '8347', displayName: 'Jamaican Premier League', country: 'Jamaica', gender: 'MEN', ageGroup: 'SENIOR', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 354 },
  { slug: 'fifa.friendly', espnId: '3922', displayName: 'International Friendly', country: 'International', gender: 'MEN', ageGroup: 'SENIOR', scope: 'INTERNATIONAL', format: 'FRIENDLY', tier: 3, priority: 360 },
  { slug: 'club.friendly', espnId: '19834', displayName: 'Club Friendly', country: 'International', gender: 'UNKNOWN', ageGroup: 'UNKNOWN', scope: 'CLUB', format: 'FRIENDLY', tier: 3, priority: 365 },

  // --- YOUTH COMPETITIONS (separate ageGroup from gender!) ---
  { slug: 'fifa.u20', displayName: 'FIFA U-20 World Cup', country: 'International', gender: 'MEN', ageGroup: 'U20', scope: 'INTERNATIONAL', format: 'WORLD_TOURNAMENT', tier: 3, priority: 400 },
  { slug: 'fifa.u17', displayName: 'FIFA U-17 World Cup', country: 'International', gender: 'MEN', ageGroup: 'U17', scope: 'INTERNATIONAL', format: 'WORLD_TOURNAMENT', tier: 3, priority: 401 },
  { slug: 'fifa.w.u20', displayName: "FIFA U-20 Women's World Cup", country: 'International', gender: 'WOMEN', ageGroup: 'U20', scope: 'INTERNATIONAL', format: 'WORLD_TOURNAMENT', tier: 3, priority: 402 },
  { slug: 'fifa.w.u17', displayName: "FIFA U-17 Women's World Cup", country: 'International', gender: 'WOMEN', ageGroup: 'U17', scope: 'INTERNATIONAL', format: 'WORLD_TOURNAMENT', tier: 3, priority: 403 },
  { slug: 'uefa.u21', displayName: 'UEFA European U-21 Championship', country: 'Europe', gender: 'MEN', ageGroup: 'U21', scope: 'INTERNATIONAL', format: 'CONTINENTAL', tier: 3, priority: 404 },
  { slug: 'uefa.u19', displayName: 'UEFA European U-19 Championship', country: 'Europe', gender: 'MEN', ageGroup: 'U19', scope: 'INTERNATIONAL', format: 'CONTINENTAL', tier: 3, priority: 405 },
  { slug: 'uefa.u17', displayName: 'UEFA European U-17 Championship', country: 'Europe', gender: 'MEN', ageGroup: 'U17', scope: 'INTERNATIONAL', format: 'CONTINENTAL', tier: 3, priority: 406 },
  { slug: 'uefa.youth', displayName: 'UEFA Youth League', country: 'Europe', gender: 'MEN', ageGroup: 'U19', scope: 'CLUB', format: 'CONTINENTAL', tier: 3, priority: 407 },
  { slug: 'eng.pl2', displayName: 'Premier League 2', country: 'England', gender: 'MEN', ageGroup: 'U21', scope: 'CLUB', format: 'DOMESTIC_LEAGUE', tier: 3, priority: 408 },
];

const BY_ESPN_ID = new Map<string, CompetitionRegistryEntry>();
const BY_SLUG = new Map<string, CompetitionRegistryEntry>();
const BY_FD_CODE = new Map<string, CompetitionRegistryEntry>();

for (const entry of COMPETITION_REGISTRY) {
  BY_SLUG.set(entry.slug.toLowerCase(), entry);
  if (entry.espnId) BY_ESPN_ID.set(String(entry.espnId), entry);
  if (entry.fdCode) BY_FD_CODE.set(entry.fdCode.toLowerCase(), entry);
}

/**
 * Extracts ESPN numeric league ID from event uid (e.g. "s:600~l:700~e:401878737" -> "700").
 */
export function extractEspnLeagueIdFromUid(uid?: string): string | undefined {
  if (!uid) return undefined;
  const match = String(uid).match(/~l:(\d+)/);
  return match ? match[1] : undefined;
}

export interface CompetitionLookupResult {
  entry?: CompetitionRegistryEntry;
  displayName: string;
  country: string;
  slug: string;
  leagueId?: string;
  gender: 'MEN' | 'WOMEN' | 'MIXED' | 'UNKNOWN';
  ageGroup: FootballAgeGroup;
  scope: CompetitionScope;
  format: CompetitionFormat;
  tier: 1 | 2 | 3;
  priority: number;
}

const WOMEN_REGEX = /\b(women|women's|womens|woman|ladies|féminine|feminin|femenina|femenino|femminile|frauen|nwsl|wsl|uwcl|liga f|iwl|shebelieves)\b/i;
const MEN_EXPLICIT_REGEX = /\b(men's|mens|a-league men)\b/i;
const U23_REGEX = /\b(u-?23|under[- ]?23)\b/i;
const U21_REGEX = /\b(u-?21|under[- ]?21|premier league 2|pl2)\b/i;
const U20_REGEX = /\b(u-?20|under[- ]?20)\b/i;
const U19_REGEX = /\b(u-?19|under[- ]?19)\b/i;
const U18_REGEX = /\b(u-?18|under[- ]?18)\b/i;
const U17_REGEX = /\b(u-?17|under[- ]?17)\b/i;
const YOUTH_REGEX = /\b(u-?15|u-?16|u-?17|u-?18|u-?19|u-?20|u-?21|u-?23|under[- ]?(15|16|17|18|19|20|21|23)|youth|juvenil|academy|next gen|primavera|premier league 2|pl2)\b/i;

const CLUB_COMPETITION_KEYWORDS = /\b(premier league|la liga|laliga|serie a|bundesliga|ligue 1|isl|indian super league|indian football league|i-league|champions league|europa league|conference league|libertadores|sudamericana|eredivisie|primeira liga|fa cup|copa del rey|coppa italia|dfb-pokal|coupe de france|mls|liga mx|brasileir|saudi pro|j1 league|k league|chinese super|a-league|efl|carabao|nwsl|wsl|club|super lig|scottish)\b/i;
const INTL_COMPETITION_KEYWORDS = /\b(world cup|euro|copa america|copa américa|africa cup|afcon|asian cup|nations league|gold cup|world cup qualifying|international friendly|international friendlies|fifa)\b/i;
const CUP_KEYWORDS = /\b(cup|copa|coppa|pokal|coupe|trophy|shield|playoff|super cup|supercopa|fa cup)\b/i;

export function detectAgeGroup(text: string): FootballAgeGroup {
  if (U23_REGEX.test(text)) return 'U23';
  if (U21_REGEX.test(text)) return 'U21';
  if (U20_REGEX.test(text)) return 'U20';
  if (U19_REGEX.test(text)) return 'U19';
  if (U18_REGEX.test(text)) return 'U18';
  if (U17_REGEX.test(text)) return 'U17';
  if (YOUTH_REGEX.test(text)) return 'YOUTH';
  return 'SENIOR';
}

export function isYouthAgeGroup(ageGroup?: string): boolean {
  if (!ageGroup) return false;
  const ag = ageGroup.toUpperCase();
  return ag !== 'SENIOR' && ag !== 'UNKNOWN';
}

/**
 * Looks up verified competition metadata using:
 *   1. Stable provider numeric league ID (ESPN `uid` / `leagues[].id`)
 *   2. Canonical slug / football-data.org short code
 *   3. Verified competition name / season slug hints
 * Never defaults unknown competitions to Men's football.
 */
export function lookupCompetitionMetadata(input: {
  leagueId?: string;
  slug?: string;
  name?: string;
  seasonSlug?: string;
  explicitGender?: string;
  homeTeamName?: string;
  awayTeamName?: string;
}): CompetitionLookupResult {
  const cleanId = input.leagueId ? String(input.leagueId).replace(/^comp-/, '').trim() : '';
  const cleanSlug = (input.slug || '')
    .toLowerCase()
    .replace(/^comp-/, '')
    .trim();
  const cleanName = (input.name || '').trim();
  const cleanSeasonSlug = (input.seasonSlug || '').toLowerCase().trim();

  // 1. Numeric ESPN ID lookup (most reliable on soccer/all/scoreboard)
  let entry = cleanId ? BY_ESPN_ID.get(cleanId) : undefined;

  // 2. Slug or football-data.org code lookup
  if (!entry && cleanSlug && cleanSlug !== 'all' && cleanSlug !== 'soccer-league') {
    entry = BY_SLUG.get(cleanSlug) || BY_FD_CODE.get(cleanSlug);
  }

  // 3. Verified canonical name / season slug fallback
  const hintText = `${cleanName} ${cleanSeasonSlug}`.toLowerCase();
  if (!entry && hintText.trim()) {
    if (hintText.includes('english-premier-league') || /\benglish premier league\b/i.test(cleanName)) entry = BY_SLUG.get('eng.1');
    else if (hintText.includes('spanish-laliga') || hintText.includes('la-liga') || /\b(la liga|laliga ea sports)\b/i.test(cleanName)) entry = BY_SLUG.get('esp.1');
    else if (hintText.includes('german-bundesliga') || (/\bbundesliga\b/i.test(cleanName) && !/2\./.test(cleanName) && !WOMEN_REGEX.test(hintText))) entry = BY_SLUG.get('ger.1');
    else if (hintText.includes('italian-serie-a') || (/\bserie a\b/i.test(cleanName) && !WOMEN_REGEX.test(hintText) && !/brasil/i.test(hintText))) entry = BY_SLUG.get('ita.1');
    else if (hintText.includes('french-ligue-1') || /\bligue 1\b/i.test(cleanName)) entry = BY_SLUG.get('fra.1');
    else if (hintText.includes('indian-super-league') || /\bindian super league\b/i.test(cleanName)) entry = BY_SLUG.get('ind.1');
    else if (hintText.includes('indian-women') || /\bindian women's league\b/i.test(cleanName)) entry = BY_SLUG.get('ind.iwl');
    else if (hintText.includes('indian-football-league') || /\bindian football league\b|\bi-league\b/i.test(cleanName)) entry = BY_SLUG.get('ind.2');
    else if (hintText.includes('scottish-championship')) entry = BY_SLUG.get('sco.2');
    else if (hintText.includes('scottish-premiership')) entry = BY_SLUG.get('sco.1');
    else if (hintText.includes('women-champions-league') || /\buefa women's champions league\b/i.test(cleanName)) entry = BY_SLUG.get('uefa.wchampions');
    else if (hintText.includes('champions-league') && !WOMEN_REGEX.test(hintText) && /\buefa champions league\b/i.test(cleanName)) entry = BY_SLUG.get('uefa.champions');
    else if (/\bwomen's super league\b|\bbarclays wsl\b/i.test(cleanName)) entry = BY_SLUG.get('eng.w.1');
    else if (/\bnwsl\b/i.test(cleanName)) entry = BY_SLUG.get('usa.nwsl');
    else if (/\bliga f\b/i.test(cleanName)) entry = BY_SLUG.get('esp.w.1');
    else if (/\bfifa women's world cup\b/i.test(cleanName)) entry = BY_SLUG.get('fifa.wwc');
    else if (/\bfifa world cup\b/i.test(cleanName) && !WOMEN_REGEX.test(hintText) && !YOUTH_REGEX.test(hintText)) entry = BY_SLUG.get('fifa.world');
  }

  const combinedText = [
    cleanSlug,
    cleanName,
    cleanSeasonSlug,
    input.homeTeamName || '',
    input.awayTeamName || '',
  ].join(' ');

  if (entry) {
    const detectedAge = detectAgeGroup(combinedText);
    const ageGroup: FootballAgeGroup = detectedAge !== 'SENIOR' ? detectedAge : entry.ageGroup;
    // Allow explicit WOMEN override only if event/team metadata clearly indicates women's
    const explicit = (input.explicitGender || '').toUpperCase().trim();
    let gender = entry.gender;
    if (explicit === 'WOMEN' || explicit === 'FEMALE' || WOMEN_REGEX.test(combinedText)) {
      gender = 'WOMEN';
    } else if (explicit === 'MIXED') {
      gender = 'MIXED';
    }
    return {
      entry,
      displayName: entry.displayName,
      country: entry.country,
      slug: entry.slug,
      leagueId: entry.espnId || cleanId || undefined,
      gender,
      ageGroup,
      scope: entry.scope,
      format: entry.format,
      tier: entry.tier,
      priority: entry.priority,
    };
  }

  // Fallback for truly unknown competitions — never default gender to MEN!
  const explicit = (input.explicitGender || '').toUpperCase().trim();
  let gender: 'MEN' | 'WOMEN' | 'MIXED' | 'UNKNOWN' = 'UNKNOWN';
  if (explicit === 'WOMEN' || explicit === 'FEMALE' || WOMEN_REGEX.test(combinedText)) {
    gender = 'WOMEN';
  } else if (explicit === 'MEN' || explicit === 'MALE' || MEN_EXPLICIT_REGEX.test(combinedText)) {
    gender = 'MEN';
  } else if (explicit === 'MIXED') {
    gender = 'MIXED';
  }

  const ageGroup = detectAgeGroup(combinedText);
  const resolvedName = resolveCompetitionName(cleanName, undefined, cleanSeasonSlug, cleanSlug);
  const scope: CompetitionScope = INTL_COMPETITION_KEYWORDS.test(combinedText)
    ? 'INTERNATIONAL'
    : CLUB_COMPETITION_KEYWORDS.test(combinedText)
    ? 'CLUB'
    : 'UNKNOWN';
  const format: CompetitionFormat = INTL_COMPETITION_KEYWORDS.test(combinedText)
    ? (combinedText.includes('friendly') ? 'FRIENDLY' : 'CONTINENTAL')
    : CUP_KEYWORDS.test(combinedText)
    ? 'DOMESTIC_CUP'
    : 'UNKNOWN';

  return {
    displayName: resolvedName,
    country: '',
    slug: cleanSlug && cleanSlug !== 'soccer-league' ? cleanSlug : (cleanId ? `league-${cleanId}` : 'other'),
    leagueId: cleanId || undefined,
    gender,
    ageGroup,
    scope,
    format,
    tier: 3,
    priority: 999,
  };
}

/**
 * Classifies a match, competition, or news item into MEN, WOMEN, MIXED, or UNKNOWN.
 * Gender is kept strictly separate from ageGroup (use detectAgeGroup / isYouthAgeGroup for youth).
 */
export function classifyFootballCategory(input: {
  competitionSlug?: string;
  competitionId?: string;
  leagueId?: string;
  competitionName?: string;
  seasonSlug?: string;
  homeTeamName?: string;
  awayTeamName?: string;
  headline?: string;
  explicitGender?: string;
}): 'MEN' | 'WOMEN' | 'MIXED' | 'UNKNOWN' {
  const result = lookupCompetitionMetadata({
    leagueId: input.leagueId,
    slug: input.competitionSlug || input.competitionId,
    name: input.competitionName,
    seasonSlug: input.seasonSlug,
    explicitGender: input.explicitGender,
    homeTeamName: input.homeTeamName,
    awayTeamName: input.awayTeamName,
  });

  if (result.gender !== 'UNKNOWN') return result.gender;

  const text = [input.headline || '', input.competitionName || '', input.homeTeamName || '', input.awayTeamName || ''].join(' ');
  if (WOMEN_REGEX.test(text)) return 'WOMEN';
  if (MEN_EXPLICIT_REGEX.test(text)) return 'MEN';
  return 'UNKNOWN';
}

export function getCategoryLabel(category?: string): string {
  const key = (category || 'UNKNOWN').toUpperCase() as FootballCategory;
  return CATEGORY_LABELS[key] || 'Other';
}

export function getCategoryShortLabel(category?: string): string {
  const key = (category || 'UNKNOWN').toUpperCase() as FootballCategory;
  return CATEGORY_SHORT_LABELS[key] || 'Other';
}

export function matchesCategoryFilter(
  category: string | undefined,
  filter: FootballCategoryFilter,
  ageGroup?: string
): boolean {
  if (filter === 'ALL') return true;
  if (filter === 'YOUTH') return isYouthAgeGroup(ageGroup) || (category || '').toUpperCase() === 'YOUTH';
  const norm = ((category || 'UNKNOWN').toUpperCase()) as FootballCategory;
  if (filter === 'UNCLASSIFIED') return norm === 'UNKNOWN';
  return norm === filter;
}

/**
 * Re-applies the authoritative registry to a Match object (used to reprocess cached records).
 */
export function reclassifyMatch(m: Match): Match {
  const leagueIdFromComp = m.competitionId?.match(/comp-(\d+)/)?.[1];
  const meta = lookupCompetitionMetadata({
    leagueId: m.leagueId || leagueIdFromComp,
    slug: m.competitionSlug || m.competitionId,
    name: m.competitionName && m.competitionName !== 'Unclassified Competition' ? m.competitionName : undefined,
    explicitGender: m.gender && m.gender !== 'UNKNOWN' ? m.gender : undefined,
    homeTeamName: m.homeTeam?.name,
    awayTeamName: m.awayTeam?.name,
  });

  return {
    ...m,
    leagueId: meta.leagueId || m.leagueId,
    competitionSlug: meta.slug,
    competitionId: meta.entry ? `comp-${meta.entry.slug}` : m.competitionId,
    competitionName: meta.displayName !== 'Other' ? meta.displayName : (m.competitionName && m.competitionName !== 'Unclassified Competition' ? m.competitionName : 'Other'),
    competitionCountry: meta.country || m.competitionCountry,
    gender: meta.gender,
    ageGroup: meta.ageGroup,
    competitionScope: meta.scope,
    competitionFormat: meta.format,
    priorityTier: meta.tier,
    sortPriority: meta.priority,
  };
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
 * Resolves a clean competition display name without ever emitting "Unclassified" or inventing "International Friendly".
 */
export function resolveCompetitionName(
  rawLeagueName?: string,
  compLeagueName?: string,
  seasonDisplayName?: string,
  leagueSlug?: string
): string {
  const candidate = (rawLeagueName || compLeagueName || '').trim();
  if (candidate && candidate.toLowerCase() !== 'soccer' && !/unclassified/i.test(candidate)) {
    return candidate;
  }
  if (
    seasonDisplayName &&
    seasonDisplayName.trim() &&
    !/^\d{4}(-\d{2,4})?$/.test(seasonDisplayName.trim()) &&
    !/^(regular-season|first-phase|second-phase|apertura|clausura|finals|group-stage)/i.test(seasonDisplayName.trim())
  ) {
    // Convert slug like "2026-27-english-premier-league" -> "English Premier League"
    const cleaned = seasonDisplayName
      .trim()
      .replace(/^\d{4}(-\d{2,4})?[- ]*/i, '')
      .replace(/[-_]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (cleaned.length >= 4) {
      return cleaned.replace(/\b\w/g, (c) => c.toUpperCase());
    }
  }
  if (leagueSlug && leagueSlug !== 'soccer-league' && leagueSlug !== 'all' && !/^\d+$/.test(leagueSlug)) {
    const bySlug = BY_SLUG.get(leagueSlug.toLowerCase()) || BY_FD_CODE.get(leagueSlug.toLowerCase());
    if (bySlug) return bySlug.displayName;
    return leagueSlug.toUpperCase().replace(/\./g, ' ');
  }
  return 'Other';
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
 * Returns default browser IANA timezone safely, falling back to Asia/Kolkata.
 */
export function getBrowserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
  } catch {
    return 'Asia/Kolkata';
  }
}

/**
 * Formats a match kickoff time into the user's preferred timezone (defaults to device timezone, fallback Asia/Kolkata).
 */
export function formatKickoffTime(
  match: { kickoffTimestamp?: number; date?: string; time?: string; timezone?: string },
  preferredTimezone?: string
): string {
  const tz = preferredTimezone || getBrowserTimezone();
  let ts = match.kickoffTimestamp;

  if (!ts && match.date && match.time) {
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
        timeZone: 'Asia/Kolkata',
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

/**
 * Data integrity check:
 * - Rejects finished matches with scores that lack a real provider source ID (unless explicitly historical).
 * - Rejects future-dated matches carrying final scores (> 2 hours in the future).
 * Logs issues in development and excludes them in production output.
 */
export function hasValidSourceId(match: Match): boolean {
  const id = String(match.id || '');
  const providerId = String(match.providerMatchId || '');
  if (match.isHistorical && id.startsWith('match-hist-')) return true;
  if (id.startsWith('espn-') && /^\d+$/.test(id.slice(5))) return true;
  if (id.startsWith('fd-') && /^\d+$/.test(id.slice(3))) return true;
  if (providerId && /^\d+$/.test(providerId)) return true;
  return false;
}

export function validateMatchIntegrity(
  match: Match,
  options?: { isDev?: boolean; nowMs?: number }
): boolean {
  if (!match || !match.homeTeam?.name || !match.awayTeam?.name) return false;
  const isDev = options?.isDev ?? (typeof process !== 'undefined' && process.env?.NODE_ENV !== 'production');
  const nowMs = options?.nowMs ?? Date.now();
  const normStatus = normalizeMatchStatus(match.status);
  const hasFinalScore = match.score?.home !== null && match.score?.home !== undefined && match.score?.away !== null && match.score?.away !== undefined;

  if (normStatus === 'FINISHED' && hasFinalScore && !hasValidSourceId(match)) {
    if (isDev) {
      console.warn('[FootBuzz Data Integrity] Finished match missing real source ID:', match.id, match.homeTeam.name, 'vs', match.awayTeam.name);
    }
    return false;
  }

  if (normStatus === 'FINISHED' && hasFinalScore && match.kickoffTimestamp && match.kickoffTimestamp > nowMs + 2 * 60 * 60 * 1000) {
    if (isDev) {
      console.warn('[FootBuzz Data Integrity] Future-dated match has final score:', match.id, match.date, match.homeTeam.name, 'vs', match.awayTeam.name);
    }
    return false;
  }

  return true;
}

export function getMatchPriority(match: Match): { tier: 1 | 2 | 3; priority: number } {
  if (match.priorityTier && typeof match.sortPriority === 'number') {
    return { tier: match.priorityTier, priority: match.sortPriority };
  }
  const meta = lookupCompetitionMetadata({
    leagueId: match.leagueId,
    slug: match.competitionSlug || match.competitionId,
    name: match.competitionName,
    homeTeamName: match.homeTeam?.name,
    awayTeamName: match.awayTeam?.name,
  });
  return { tier: meta.tier, priority: meta.priority };
}

export interface HomepageMatchBuckets {
  primaryMatches: Match[];
  moreMatches: Match[];
  followedMatches: Match[];
  livePriorityMatches: Match[];
  otherLiveMatches: Match[];
  todayPriorityRemaining: Match[];
  recentFinishedPriority: Match[];
}

/**
 * Homepage priority ordering:
 *   1. Matches involving teams/matches the user follows
 *   2. Live matches from priority competitions (tiers 1 & 2)
 *   3. Today's remaining scheduled matches from priority competitions (tiers 1 & 2)
 *   4. Finished priority matches from the last 24 hours (tiers 1 & 2)
 *   5. Lower-priority competitions (tier 3, including small/regional leagues) — NEVER ranked
 *      above priority matches even when live — grouped in `moreMatches` ("More matches").
 */
export function sortAndBucketHomepageMatches(
  matches: Match[],
  followedTeamIds: string[] = [],
  followedMatchIds: string[] = [],
  nowMs: number = Date.now(),
  includeAllFinished: boolean = false
): HomepageMatchBuckets {
  const teamSet = new Set(followedTeamIds.map((id) => id.toLowerCase()));
  const matchSet = new Set(followedMatchIds);
  const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

  const isFollowed = (m: Match) =>
    matchSet.has(m.id) ||
    teamSet.has((m.homeTeam?.id || '').toLowerCase()) ||
    teamSet.has((m.awayTeam?.id || '').toLowerCase());

  const byPriorityThenKickoff = (a: Match, b: Match) => {
    const pa = getMatchPriority(a);
    const pb = getMatchPriority(b);
    if (pa.tier !== pb.tier) return pa.tier - pb.tier;
    if (pa.priority !== pb.priority) return pa.priority - pb.priority;
    return (a.kickoffTimestamp || 0) - (b.kickoffTimestamp || 0);
  };

  const byPriorityThenNewest = (a: Match, b: Match) => {
    const pa = getMatchPriority(a);
    const pb = getMatchPriority(b);
    if (pa.tier !== pb.tier) return pa.tier - pb.tier;
    if (pa.priority !== pb.priority) return pa.priority - pb.priority;
    return (b.kickoffTimestamp || 0) - (a.kickoffTimestamp || 0);
  };

  const isWithin24h = (m: Match) => {
    if (includeAllFinished) return true;
    const ts = m.kickoffTimestamp ?? (m.date ? Date.parse(`${m.date}T00:00:00Z`) : NaN);
    if (Number.isNaN(ts)) return false;
    return nowMs - ts <= TWENTY_FOUR_HOURS_MS && ts <= nowMs + 2 * 60 * 60 * 1000;
  };

  const followedMatches: Match[] = [];
  const livePriorityMatches: Match[] = [];
  const otherLiveMatches: Match[] = [];
  const todayPriorityRemaining: Match[] = [];
  const recentFinishedPriority: Match[] = [];
  const otherMatches: Match[] = [];

  for (const m of matches) {
    const norm = m.statusNormalized || normalizeMatchStatus(m.status);
    const isLive = norm === 'LIVE' || norm === 'HALF_TIME' || norm === 'EXTRA_TIME';
    const isFinished = norm === 'FINISHED';
    const { tier } = getMatchPriority(m);
    const isPriority = tier === 1 || tier === 2;

    if (isFollowed(m)) {
      followedMatches.push(m);
      continue;
    }

    if (isPriority) {
      if (isLive) livePriorityMatches.push(m);
      else if (isFinished) {
        if (isWithin24h(m)) recentFinishedPriority.push(m);
      } else {
        todayPriorityRemaining.push(m);
      }
    } else {
      if (isLive) otherLiveMatches.push(m);
      else if (!isFinished || isWithin24h(m)) otherMatches.push(m);
    }
  }

  followedMatches.sort(byPriorityThenKickoff);
  livePriorityMatches.sort(byPriorityThenKickoff);
  todayPriorityRemaining.sort(byPriorityThenKickoff);
  recentFinishedPriority.sort(byPriorityThenNewest);
  otherLiveMatches.sort(byPriorityThenKickoff);
  otherMatches.sort(byPriorityThenKickoff);

  return {
    followedMatches,
    livePriorityMatches,
    todayPriorityRemaining,
    recentFinishedPriority,
    otherLiveMatches,
    primaryMatches: [
      ...followedMatches,
      ...livePriorityMatches,
      ...todayPriorityRemaining,
      ...recentFinishedPriority,
    ],
    moreMatches: [...otherLiveMatches, ...otherMatches],
  };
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
  if (m.whereToWatch && m.whereToWatch.length > 0) score += 1;
  return score;
}
