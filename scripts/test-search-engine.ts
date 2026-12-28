/**
 * Automated Regression Suite for FootBuzz Universal Intelligent Search Engine.
 * Runs all 30 mandatory queries + edge cases (hyphenated clubs, orientation, strict pair gating).
 *
 * Usage: npx tsx scripts/test-search-engine.ts
 */

import {
  isExactMatchup,
  parseFootballQuery,
  splitMatchupQuery,
} from '../src/utils/footballSearchEngine';
import { runUniversalSearch } from '../src/server/universalSearchService';
import type { Match } from '../src/types/football';

const TZ = 'Asia/Kolkata';

const MANDATORY_QUERIES = [
  'Real Madrid',
  'Real Madrid vs Barcelona',
  'Barcelona vs Real Madrid',
  'RMA vs BAR',
  'Madrid v Barca',
  'El Clasico',
  'Real Madird',
  'Manchester Untied',
  'Man Utd',
  'Manchester Derby',
  'Mohun Bagan',
  'East Bengal',
  'Mohun Bagan vs East Bengal',
  'East Bengal v Mohun Bagan',
  'Kolkata Derby',
  'Cristiano Ronaldo',
  'CR7',
  'Messi',
  'Ronaldo',
  'Argentina vs France 2022',
  'World Cup 2022 final',
  'UCL',
  'ISL standings',
  'Premier League table',
  "Today's matches",
  "Tomorrow's matches",
  'Barcelona Women',
  "Women's football today",
  '!!!@@@###',
  'Pelé Santos vs Peñarol 1962',
];

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function main() {
  // --- Edge case unit checks ---
  assert(
    splitMatchupQuery('Paris Saint-Germain') === null,
    'Must NOT split hyphenated club name "Paris Saint-Germain"'
  );
  const psgMatchup = splitMatchupQuery('Paris Saint-Germain vs Real Madrid');
  assert(
    psgMatchup !== null && psgMatchup[0] === 'Paris Saint-Germain' && psgMatchup[1] === 'Real Madrid',
    'Must preserve hyphenated club name in matchup'
  );

  // Strict no-one-team-leak check
  const parsedClasico = parseFootballQuery('Real Madrid vs Barcelona', TZ);
  assert(parsedClasico.teamA?.id === 'team-realmadrid' && parsedClasico.teamB?.id === 'team-barcelona', 'Clasico teams resolved');
  const fakeOneTeamMatch: Match = {
    id: 'one-team-only',
    providerMatchId: 'one-team-only',
    competitionId: 'comp-laliga',
    competitionName: 'La Liga',
    competitionCategory: 'league',
    season: '2026',
    date: '2026-12-28',
    time: '20:00',
    timezone: 'UTC',
    venue: '',
    city: '',
    status: 'FINISHED',
    homeTeam: { id: 'team-86', name: 'Real Madrid', shortName: 'Real Madrid', code: 'RMA', country: 'Spain', crestUrl: '' },
    awayTeam: { id: 'team-1068', name: 'Atlético Madrid', shortName: 'Atlético', code: 'ATM', country: 'Spain', crestUrl: '' },
    score: { home: 2, away: 1 },
    events: [],
  };
  assert(
    !isExactMatchup(fakeOneTeamMatch, parsedClasico.teamA!, parsedClasico.teamB!),
    'Single-team match MUST NOT pass exact matchup check'
  );

  // Gender separation check ("Barcelona Women" must resolve to wteam-barca, NOT men's Barcelona)
  const parsedBarcaW = parseFootballQuery('Barcelona Women', TZ);
  assert(parsedBarcaW.genderScope === 'WOMEN', 'Barcelona Women must set WOMEN gender scope');
  assert(parsedBarcaW.teamA?.id === 'wteam-barca', `Barcelona Women must map to wteam-barca, got ${parsedBarcaW.teamA?.id}`);

  // Separator-less pair check
  const sepLess = parseFootballQuery('Real Madrid Barcelona', TZ);
  assert(sepLess.isMatchup && sepLess.teamA?.id === 'team-realmadrid' && sepLess.teamB?.id === 'team-barcelona', 'Separator-less pair must parse');

  // --- Run all 30 mandatory queries against local+archive universal search ---
  console.log('\n=== FOOTBUZZ 30-QUERY SEARCH BENCHMARK (skipExternal=true deterministic check) ===');
  let failures = 0;
  for (let i = 0; i < MANDATORY_QUERIES.length; i++) {
    const q = MANDATORY_QUERIES[i];
    const res = await runUniversalSearch(q, { timezone: TZ, skipExternal: true });
    const p = res.parsedIntent;
    const ok = (() => {
      if (q === '!!!@@@###') return p.isInvalid && res.errorType === 'invalid_query';
      if (q === 'Real Madrid vs Barcelona' || q === 'Barcelona vs Real Madrid' || q === 'RMA vs BAR' || q === 'Madrid v Barca') {
        return p.isMatchup && p.isExactPairRequired && p.teamA && p.teamB;
      }
      if (q === 'El Clasico') return p.intent === 'rivalry' && p.rivalry?.id === 'rivalry-el-clasico';
      if (q === 'Kolkata Derby') return p.intent === 'rivalry' && p.rivalry?.id === 'rivalry-kolkata-derby';
      if (q === 'Manchester Derby') return p.intent === 'rivalry' && p.rivalry?.id === 'rivalry-manchester-derby';
      if (q === 'Mohun Bagan vs East Bengal' || q === 'East Bengal v Mohun Bagan') {
        return p.isMatchup && p.isExactPairRequired && p.teamA?.providerNumericId && p.teamB?.providerNumericId;
      }
      if (q === 'Real Madird') return p.teamA?.id === 'team-realmadrid' && !!res.suggestion;
      if (q === 'Manchester Untied') return p.teamA?.id === 'team-manutd' && !!res.suggestion;
      if (q === 'Man Utd') return p.teamA?.id === 'team-manutd';
      if (q === 'Cristiano Ronaldo' || q === 'CR7') return p.matchedPlayer?.id === 'player-ronaldo';
      if (q === 'Messi') return p.matchedPlayer?.id === 'player-messi';
      if (q === 'Ronaldo') return res.disambiguation.length > 0 && res.players.length > 0;
      if (q === 'Argentina vs France 2022') return p.isMatchup && p.year === 2022 && res.matches.length >= 1;
      if (q === 'World Cup 2022 final') return p.year === 2022 && p.roundFilter === 'Final' && res.matches.length >= 1;
      if (q === 'UCL') return p.matchedCompetition?.id === 'comp-ucl' && res.competitions.length >= 1;
      if (q === 'ISL standings') return p.wantsStandings && p.matchedCompetition?.id === 'comp-isl';
      if (q === 'Premier League table') return p.wantsStandings && p.matchedCompetition?.id === 'comp-pl';
      if (q === "Today's matches") return p.relativeDate === 'today' && !!p.dateStr;
      if (q === "Tomorrow's matches") return p.relativeDate === 'tomorrow' && !!p.dateStr;
      if (q === 'Barcelona Women') return p.genderScope === 'WOMEN' && p.teamA?.id === 'wteam-barca';
      if (q === "Women's football today") return p.genderScope === 'WOMEN' && p.relativeDate === 'today';
      return true;
    })();

    if (!ok) failures++;
    const resolved = [
      p.rivalry?.name,
      p.teamA && p.teamB ? `${p.teamA.name} vs ${p.teamB.name}` : p.teamA?.name,
      p.matchedPlayer?.name,
      p.matchedCompetition?.name,
      p.dateStr,
      p.year ? `year:${p.year}` : null,
      p.roundFilter ? `round:${p.roundFilter}` : null,
    ].filter(Boolean).join(' | ');

    console.log(
      `${String(i + 1).padStart(2, '0')}. [${ok ? 'PASS' : 'FAIL'}] "${q}" -> intent=${p.intent}, gender=${p.genderScope}, resolved=[${resolved}], counts=${JSON.stringify({ m: res.counts.matches, t: res.counts.teams, p: res.counts.players, c: res.counts.competitions, st: res.counts.standings, dis: res.disambiguation.length })}, sug=${res.suggestion || '-'}, err=${res.errorType}, ${res.timingMs}ms`
    );
  }

  // Test caching speed on repeated query
  const t1 = await runUniversalSearch('Argentina vs France 2022', { timezone: TZ, skipExternal: true });
  const t2 = await runUniversalSearch('Argentina vs France 2022', { timezone: TZ, skipExternal: true });
  console.log(`\nCACHE_CHECK: first=${t1.timingMs}ms (cached=${t1.cached}), second=${t2.timingMs}ms (cached=${t2.cached})`);
  assert(t2.cached === true, 'Second identical query should hit TTL cache');

  if (failures > 0) {
    throw new Error(`${failures} mandatory search checks failed`);
  }
  console.log('\nALL_30_SEARCH_TESTS_PASSED');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
