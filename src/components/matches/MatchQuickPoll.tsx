/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz Matchday Predictor & Personal Pick Tracker
 * Strictly local, zero fabricated global percentages or fake crowd votes.
 * Saves user picks in localStorage and automatically grades results once Full Time arrives.
 */

import React, { useMemo, useState } from 'react';
import { CheckCircle2, Flame, RotateCcw, Sparkles, Target, XCircle } from 'lucide-react';
import { Match } from '../../types/football';

type PickOutcome = 'HOME' | 'DRAW' | 'AWAY';

interface SavedPrediction {
  matchId: string;
  outcome: PickOutcome;
  homeScore?: number;
  awayScore?: number;
  savedAt: string;
  label: string;
  gradedResult?: 'EXACT' | 'CORRECT' | 'MISS';
}

const STORAGE_KEY = 'footbuzz_predictions_v1';

function readPredictions(): Record<string, SavedPrediction> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writePredictions(map: Record<string, SavedPrediction>) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

function getActualOutcome(match: Match): PickOutcome | null {
  if (match.status !== 'FINISHED' || match.score.home === null || match.score.away === null) {
    return null;
  }
  if (match.score.home > match.score.away) return 'HOME';
  if (match.score.home < match.score.away) return 'AWAY';
  return 'DRAW';
}

function gradePrediction(pick: SavedPrediction, match: Match): 'EXACT' | 'CORRECT' | 'MISS' | undefined {
  const actual = getActualOutcome(match);
  if (!actual) return pick.gradedResult;
  if (
    typeof pick.homeScore === 'number' &&
    typeof pick.awayScore === 'number' &&
    pick.homeScore === match.score.home &&
    pick.awayScore === match.score.away
  ) {
    return 'EXACT';
  }
  return pick.outcome === actual ? 'CORRECT' : 'MISS';
}

export const MatchQuickPoll: React.FC<{ match: Match }> = ({ match }) => {
  const [predictions, setPredictions] = useState<Record<string, SavedPrediction>>(() => readPredictions());
  const current = predictions[match.id] || null;
  const [draftHome, setDraftHome] = useState<string>(() =>
    current?.homeScore !== undefined ? String(current.homeScore) : ''
  );
  const [draftAway, setDraftAway] = useState<string>(() =>
    current?.awayScore !== undefined ? String(current.awayScore) : ''
  );

  const isFinished = match.status === 'FINISHED';
  const isLocked = isFinished;
  const grade = current ? gradePrediction(current, match) : undefined;

  // Keep graded status synced if this match just finished
  const stats = useMemo(() => {
    const entries = Object.values(predictions);
    const graded = entries.filter((p) => {
      const g = p.matchId === match.id ? grade : p.gradedResult;
      return g === 'EXACT' || g === 'CORRECT' || g === 'MISS';
    });
    const exact = graded.filter((p) => (p.matchId === match.id ? grade : p.gradedResult) === 'EXACT').length;
    const correct = graded.filter((p) => {
      const g = p.matchId === match.id ? grade : p.gradedResult;
      return g === 'CORRECT' || g === 'EXACT';
    }).length;
    return {
      totalPicks: entries.length,
      gradedCount: graded.length,
      correct,
      exact,
    };
  }, [predictions, match.id, grade]);

  const savePick = (outcome: PickOutcome, homeScore?: number, awayScore?: number) => {
    if (isLocked) return;
    const next: Record<string, SavedPrediction> = {
      ...predictions,
      [match.id]: {
        matchId: match.id,
        outcome,
        homeScore,
        awayScore,
        savedAt: new Date().toISOString(),
        label: `${match.homeTeam.shortName || match.homeTeam.name} vs ${match.awayTeam.shortName || match.awayTeam.name}`,
      },
    };
    setPredictions(next);
    writePredictions(next);
  };

  const handleScoreSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked) return;
    const h = parseInt(draftHome, 10);
    const a = parseInt(draftAway, 10);
    if (Number.isNaN(h) || Number.isNaN(a) || h < 0 || a < 0 || h > 25 || a > 25) return;
    const inferred: PickOutcome = h > a ? 'HOME' : h < a ? 'AWAY' : 'DRAW';
    savePick(inferred, h, a);
  };

  const clearPick = () => {
    if (isLocked) return;
    const next = { ...predictions };
    delete next[match.id];
    setPredictions(next);
    setDraftHome('');
    setDraftAway('');
    writePredictions(next);
  };

  // Sync grade to storage once when viewing a finished match with an ungraded pick
  React.useEffect(() => {
    if (current && grade && current.gradedResult !== grade) {
      const next: Record<string, SavedPrediction> = {
        ...predictions,
        [match.id]: { ...current, gradedResult: grade },
      };
      setPredictions(next);
      writePredictions(next);
    }
  }, [current, grade, match.id, predictions]);

  const options: { id: PickOutcome; title: string; subtitle: string }[] = [
    { id: 'HOME', title: match.homeTeam.code || match.homeTeam.shortName || 'HOME', subtitle: `${match.homeTeam.shortName || match.homeTeam.name} Win` },
    { id: 'DRAW', title: 'DRAW', subtitle: 'Level at FT' },
    { id: 'AWAY', title: match.awayTeam.code || match.awayTeam.shortName || 'AWAY', subtitle: `${match.awayTeam.shortName || match.awayTeam.name} Win` },
  ];

  // If finished and user never made a pick, stay subtle and compact
  if (isFinished && !current) {
    return null;
  }

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/80 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-[#009270]/15 dark:bg-emerald-500/20 text-[#009270] dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Target className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white">
              Matchday Predictor
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {isFinished
                ? 'Final result locked in'
                : 'Your pick — saved privately on this device'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {stats.gradedCount > 0 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100/80 dark:bg-amber-950/50 border border-amber-300/60 dark:border-amber-700/50 text-amber-800 dark:text-amber-300 text-[10px] font-mono font-bold">
              <Flame className="w-3 h-3" />
              {stats.correct}/{stats.gradedCount} Right
              {stats.exact > 0 ? ` · ${stats.exact} Exact` : ''}
            </span>
          )}
          {current && !isLocked && (
            <button
              onClick={clearPick}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
              title="Reset your pick"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* 1X2 Outcome buttons */}
      <div className="grid grid-cols-3 gap-2">
        {options.map((opt) => {
          const selected = current?.outcome === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              disabled={isLocked}
              onClick={() => savePick(opt.id, current?.homeScore, current?.awayScore)}
              className={`p-2.5 rounded-xl border text-center transition-all ${
                selected
                  ? 'bg-[#009270] border-[#009270] text-white shadow-xs'
                  : 'bg-white dark:bg-[#0B172A] border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-[#009270] dark:hover:border-emerald-500'
              } ${isLocked ? 'cursor-default opacity-90' : 'cursor-pointer active:scale-[0.98]'}`}
            >
              <div className="text-xs font-black font-mono truncate">{opt.title}</div>
              <div
                className={`text-[10px] truncate mt-0.5 ${
                  selected ? 'text-emerald-100' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {opt.subtitle}
              </div>
            </button>
          );
        })}
      </div>

      {/* Optional Exact Scoreline Call */}
      {!isLocked && (
        <form onSubmit={handleScoreSubmit} className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-700/70">
          <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
            Call exact score (optional):
          </span>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min={0}
              max={25}
              value={draftHome}
              onChange={(e) => setDraftHome(e.target.value)}
              placeholder="0"
              aria-label={`${match.homeTeam.name} predicted score`}
              className="w-11 py-1 text-center font-mono text-xs font-bold rounded-lg bg-white dark:bg-[#0B172A] border border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white focus:outline-none focus:border-[#009270]"
            />
            <span className="font-mono font-black text-slate-400">–</span>
            <input
              type="number"
              min={0}
              max={25}
              value={draftAway}
              onChange={(e) => setDraftAway(e.target.value)}
              placeholder="0"
              aria-label={`${match.awayTeam.name} predicted score`}
              className="w-11 py-1 text-center font-mono text-xs font-bold rounded-lg bg-white dark:bg-[#0B172A] border border-slate-300 dark:border-slate-600 text-slate-900 dark:text-white focus:outline-none focus:border-[#009270]"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white text-[11px] font-bold transition-colors"
            >
              Lock Score
            </button>
          </div>
        </form>
      )}

      {/* Status / Grading banner */}
      {current && (
        <div
          className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold ${
            grade === 'EXACT'
              ? 'bg-amber-100/90 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700/60'
              : grade === 'CORRECT'
              ? 'bg-emerald-100/90 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 border border-emerald-300 dark:border-emerald-700/60'
              : grade === 'MISS'
              ? 'bg-rose-100/80 dark:bg-rose-950/50 text-rose-900 dark:text-rose-200 border border-rose-200 dark:border-rose-800/60'
              : 'bg-white dark:bg-[#0B172A] text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700'
          }`}
        >
          <span className="flex items-center gap-1.5 min-w-0">
            {grade === 'EXACT' ? (
              <Sparkles className="w-4 h-4 shrink-0" />
            ) : grade === 'CORRECT' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : grade === 'MISS' ? (
              <XCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[#009270] dark:text-emerald-400 shrink-0" />
            )}
            <span className="truncate">
              {grade === 'EXACT'
                ? 'Exact score nailed! Incredible call.'
                : grade === 'CORRECT'
                ? 'Spot on! You called the right result.'
                : grade === 'MISS'
                ? 'Tough luck — football surprised you this time.'
                : `Pick saved: ${
                    current.outcome === 'HOME'
                      ? match.homeTeam.shortName || match.homeTeam.name
                      : current.outcome === 'AWAY'
                      ? match.awayTeam.shortName || match.awayTeam.name
                      : 'Draw'
                  }${
                    typeof current.homeScore === 'number' && typeof current.awayScore === 'number'
                      ? ` (${current.homeScore}–${current.awayScore})`
                      : ''
                  }`}
            </span>
          </span>
        </div>
      )}
    </div>
  );
};
