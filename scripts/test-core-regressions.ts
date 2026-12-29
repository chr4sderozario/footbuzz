/**
 * FootBuzz Beta 1.0 — Core Regression Test Suite
 * Verifies match event normalizer, formation engine, classification integrity,
 * privacy-scoped search history, SEO canonical consistency, and ad-free hygiene.
 *
 * Usage: npx tsx scripts/test-core-regressions.ts
 */

import fs from 'fs';
import path from 'path';
import {
  formatEventMinute,
  getEventActorLabel,
  normalizeEspnEvents,
  normalizeEspnLineups,
  parseMatchClock,
} from '../src/utils/matchEventNormalizer';
import {
  computeFormationLayout,
  formatPitchPlayerName,
  parseFormationRows,
} from '../src/utils/formationLayout';
import {
  deduplicateMatches,
  lookupCompetitionMetadata,
  normalizeMatchStatus,
  validateMatchIntegrity,
} from '../src/utils/footballClassification';
import {
  addRecentSearch,
  clearRecentSearches,
  isSearchHistoryDisabled,
  readRecentSearches,
  removeRecentSearch,
  setSearchHistoryDisabled,
} from '../src/utils/searchHistory';
import {
  ABOUT_SEO,
  ACKNOWLEDGEMENTS_SEO,
  CONTACT_SEO,
  FOUNDER_SEO,
  HOME_SEO,
  PRIVACY_SEO,
  TERMS_SEO,
} from '../src/utils/founderSeo';
import type { LineupPlayer, Match } from '../src/types/football';

let passed = 0;
function check(cond: boolean, label: string) {
  if (!cond) throw new Error(`REGRESSION FAILED: ${label}`);
  passed++;
  console.log(`[PASS] ${label}`);
}

function installLocalStorageMock() {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    },
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    get length() {
      return store.size;
    },
  };
  (globalThis as any).window = { localStorage: mockStorage };
  (globalThis as any).localStorage = mockStorage;
}

function main() {
  console.log('=== FOOTBUZZ BETA 1.0 CORE REGRESSION SUITE ===');

  // 1. Clock & Stoppage Time Parsing
  const c1 = parseMatchClock({ displayValue: "90'+1'" });
  check(c1.minute === 90 && c1.addedTime === 1 && c1.display === "90+1'", 'parseMatchClock handles 90+1 stoppage time');
  const c2 = parseMatchClock({ displayValue: "45'", value: 2700 }, { displayValue: '2' });
  check(c2.minute === 45 && c2.addedTime === 2 && c2.display === "45+2'", 'parseMatchClock combines addedClock displayValue');
  check(formatEventMinute({ minute: 90, addedTime: 4 }) === "90+4'", 'formatEventMinute formats stoppage time cleanly');

  // 2. ESPN Event Normalizer (scorer attribution, assist, penalty, own goal, disallowed, VAR, sub IN/OUT, dedup)
  const events = normalizeEspnEvents({
    homeTeamId: 'team-86',
    homeTeamName: 'Real Madrid',
    awayTeamId: 'team-83',
    awayTeamName: 'Barcelona',
    keyEvents: [
      {
        id: 'ev-1',
        type: { text: 'Goal' },
        clock: { displayValue: "23'" },
        team: { id: '86' },
        text: 'Goal! Real Madrid 1, Barcelona 0. Jude Bellingham right footed shot assisted by Vinícius Júnior.',
        participants: [
          { athlete: { fullName: 'Jude Bellingham' } },
          { athlete: { fullName: 'Vinícius Júnior' } },
        ],
        scoringPlay: true,
      },
      {
        id: 'ev-2',
        type: { text: 'Penalty - Scored' },
        clock: { displayValue: "55'" },
        team: { id: '83' },
        text: 'Goal! Penalty scored by Robert Lewandowski.',
        participants: [{ athlete: { fullName: 'Robert Lewandowski' } }],
        scoringPlay: true,
        penaltyKick: true,
      },
      {
        id: 'ev-3',
        type: { text: 'Own Goal' },
        clock: { displayValue: "61'" },
        team: { id: '86' },
        participants: [{ athlete: { fullName: 'Sample Defender' } }],
        ownGoal: true,
      },
      {
        id: 'ev-4',
        type: { text: 'Substitution' },
        clock: { displayValue: "70'" },
        team: { id: '86' },
        participants: [
          { athlete: { fullName: 'Luka Modric' } },
          { athlete: { fullName: 'Eduardo Camavinga' } },
        ],
      },
      {
        id: 'ev-5',
        type: { text: 'VAR - Goal Disallowed' },
        clock: { displayValue: "78'" },
        team: { id: '83' },
        text: 'Goal disallowed for offside after VAR check.',
        participants: [{ athlete: { fullName: 'Barcelona' } }], // Deliberately poisoned team-name athlete
      },
      {
        id: 'ev-6',
        type: { text: 'Goal' },
        clock: { displayValue: "90'+1'" },
        team: { id: '86' },
        participants: [{ athlete: { fullName: 'Kylian Mbappé' } }],
        scoringPlay: true,
      },
    ],
    headerDetails: [
      {
        type: { text: 'Goal' },
        clock: { displayValue: "23'" },
        team: { id: '86' },
        participants: [{ athlete: { fullName: 'Jude Bellingham' } }],
        scoringPlay: true,
      },
    ],
  });

  const goals = events.filter((e) => e.type === 'GOAL' || e.type === 'PENALTY_GOAL' || e.type === 'OWN_GOAL');
  check(goals.length === 4, 'Duplicate goal across keyEvents & headerDetails is deduplicated (4 unique goals kept)');
  check(goals[0].playerName === 'Jude Bellingham' && goals[0].assistPlayerName === 'Vinícius Júnior', 'Goal scorer and assist extracted correctly');
  check(goals[1].type === 'PENALTY_GOAL' && goals[1].playerName === 'Robert Lewandowski', 'Penalty goal classified correctly');
  check(goals[2].type === 'OWN_GOAL' && goals[2].playerName === 'Sample Defender', 'Own goal classified correctly');

  const sub = events.find((e) => e.type === 'SUBSTITUTION');
  check(sub?.playerInName === 'Luka Modric' && sub?.playerOutName === 'Eduardo Camavinga', 'Substitution maps participants[0]=IN, participants[1]=OUT');

  const varEv = events.find((e) => e.type === 'DISALLOWED_GOAL' || e.type === 'VAR_DECISION');
  check(Boolean(varEv), 'Disallowed goal / VAR event preserved');
  const actorLabel = varEv ? getEventActorLabel(varEv, ['Real Madrid', 'Barcelona']) : '';
  check(actorLabel !== 'Barcelona' && actorLabel !== 'Real Madrid', 'Team name rejected as player/goalscorer label');

  const stoppageGoal = events.find((e) => e.playerName === 'Kylian Mbappé');
  check(stoppageGoal?.minute === 90 && stoppageGoal?.addedTime === 1, 'Stoppage-time goal preserves minute=90, addedTime=1');

  // Empty/missing coach lineups must NOT invent "Manager" / "Head Coach"
  const emptyLineups = normalizeEspnLineups([], '86', 'Real Madrid', '83', 'Barcelona');
  check(!emptyLineups || (!emptyLineups.home.coach && !emptyLineups.away.coach), 'Lineup normalizer never invents coach names');

  // 3. Formation Layout Engine
  check(JSON.stringify(parseFormationRows('4-3-3')) === '[4,3,3]', 'parseFormationRows handles 4-3-3');
  check(JSON.stringify(parseFormationRows('4-2-3-1')) === '[4,2,3,1]', 'parseFormationRows handles 4-2-3-1');
  check(parseFormationRows('invalid-xyz') === null, 'parseFormationRows rejects invalid strings');

  const squad: LineupPlayer[] = [
    { playerId: 'p1', name: 'GK Player', number: 1, position: 'GK' },
    { playerId: 'p2', name: 'LB Player', number: 3, position: 'LB' },
    { playerId: 'p3', name: 'CB One', number: 4, position: 'CB' },
    { playerId: 'p4', name: 'CB Two', number: 5, position: 'CB' },
    { playerId: 'p5', name: 'RB Player', number: 2, position: 'RB' },
    { playerId: 'p6', name: 'DM Player', number: 6, position: 'DM' },
    { playerId: 'p7', name: 'CM One', number: 8, position: 'CM' },
    { playerId: 'p8', name: 'CM Two', number: 10, position: 'CM' },
    { playerId: 'p9', name: 'LW Player', number: 7, position: 'LW' },
    { playerId: 'p10', name: 'ST Player', number: 9, position: 'ST' },
    { playerId: 'p11', name: 'RW Player', number: 11, position: 'RW' },
  ];
  const f433 = computeFormationLayout(squad, '4-3-3', 'single');
  check(f433.isConfirmedFormation && f433.players.length === 11, '4-3-3 layout marks confirmed formation with 11 players');
  check(
    f433.players.every((p) => p.x >= 5 && p.x <= 95 && p.y >= 5 && p.y <= 95),
    'All 4-3-3 pitch coordinates remain within safe 5..95 viewport bounds'
  );
  const f4231 = computeFormationLayout(squad, '4-2-3-1', 'home-half');
  check(f4231.isConfirmedFormation && f4231.players.length === 11, '4-2-3-1 home-half layout places 11 players');
  const fMissing = computeFormationLayout(squad, undefined, 'single');
  check(!fMissing.isConfirmedFormation && fMissing.players.length === 11, 'Missing formation falls back honestly with isConfirmedFormation=false');
  check(formatPitchPlayerName({ playerId: 'x', name: 'Jude Bellingham', number: 5, position: 'CM' }) === 'Bellingham', 'formatPitchPlayerName shortens full names cleanly');

  // 4. Classification & Match Integrity
  check(normalizeMatchStatus('IN_PLAY') === 'LIVE', 'normalizeMatchStatus maps IN_PLAY -> LIVE');
  check(normalizeMatchStatus('FT') === 'FINISHED', 'normalizeMatchStatus maps FT -> FINISHED');
  const islMeta = lookupCompetitionMetadata({ slug: 'ind.1', name: 'Indian Super League' });
  check(islMeta.gender === 'MEN' && !islMeta.displayName.toLowerCase().includes('unclassified'), 'ISL classified cleanly without Unclassified label');
  const baseMatch: Match = {
    id: 'espn-123456',
    providerMatchId: '123456',
    competitionId: 'comp-pl',
    competitionName: 'Premier League',
    competitionCategory: 'league',
    season: '2026',
    date: '2026-12-28',
    time: '15:00',
    timezone: 'UTC',
    venue: 'Emirates Stadium',
    city: 'London',
    status: 'FINISHED',
    homeTeam: { id: 'team-359', name: 'Arsenal', shortName: 'Arsenal', code: 'ARS', country: 'England' },
    awayTeam: { id: 'team-363', name: 'Chelsea', shortName: 'Chelsea', code: 'CHE', country: 'England' },
    score: { home: 2, away: 1 },
    events: [],
    sourceVerified: true,
  };
  check(validateMatchIntegrity(baseMatch), 'Valid provider match passes integrity check');
  check(deduplicateMatches([baseMatch, { ...baseMatch }]).length === 1, 'deduplicateMatches removes duplicate IDs');

  // 5. Privacy-Scoped Search History
  installLocalStorageMock();
  clearRecentSearches(null);
  clearRecentSearches('user-123');
  setSearchHistoryDisabled(false);
  addRecentSearch('Mohun Bagan vs East Bengal', null);
  addRecentSearch('El Clasico', 'user-123');
  check(readRecentSearches(null).includes('Mohun Bagan vs East Bengal'), 'Guest recent search persisted');
  check(!readRecentSearches('user-123').includes('Mohun Bagan vs East Bengal'), 'Guest history isolated from signed-in user');
  check(readRecentSearches('user-123').includes('El Clasico'), 'Signed-in user recent search persisted');
  removeRecentSearch('El Clasico', 'user-123');
  check(readRecentSearches('user-123').length === 0, 'Individual search history deletion works');
  setSearchHistoryDisabled(true);
  addRecentSearch('Arsenal', null);
  check(isSearchHistoryDisabled() && !readRecentSearches(null).includes('Arsenal'), 'Disabled search history blocks recording');
  setSearchHistoryDisabled(false);

  // 6. SEO Canonical Consistency (non-www https://footbuzz.in)
  const seoEntries = [HOME_SEO, FOUNDER_SEO, ACKNOWLEDGEMENTS_SEO, ABOUT_SEO, CONTACT_SEO, PRIVACY_SEO, TERMS_SEO];
  check(
    seoEntries.every((s) => s.canonical.startsWith('https://footbuzz.in/')),
    'All SEO canonical URLs consistently use https://footbuzz.in (non-www)'
  );

  // 7. Ad-free Public Beta Verification
  check(!fs.existsSync(path.resolve(process.cwd(), 'src/components/common/AdSlot.tsx')), 'Orphaned AdSlot.tsx removed');
  const indexHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
  check(!indexHtml.includes('adsbygoogle') && !indexHtml.includes('ca-pub-'), 'index.html contains zero AdSense scripts');
  check(!indexHtml.includes('user-scalable=no') && !indexHtml.includes('maximum-scale=1'), 'Viewport allows pinch-zoom');

  console.log(`\nALL_${passed}_CORE_REGRESSION_CHECKS_PASSED`);
}

main();
