/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Football History & Time Machine Discovery Page
 */

import React, { useState } from 'react';
import {
  History,
  Trophy,
  Sparkles,
  BookOpen,
  Clock,
  ArrowRight,
  Shuffle,
} from 'lucide-react';
import { footballApi } from '../../services/footballApi';
import { useApp } from '../../context/AppContext';
import { MatchCard } from '../matches/MatchCard';
import { PlayerAvatar } from '../common/PlayerAvatar';

export const HistoryPage: React.FC = () => {
  const tournaments = footballApi.getHistoricTournaments();
  const historicalMatches = footballApi.getHistoricalMatches();
  const concepts = footballApi.getConcepts();
  const legends = footballApi.getPlayers().filter((p) => p.isLegend);
  const { navigateTo } = useApp();

  const [selectedYear, setSelectedYear] = useState<number>(1970);
  const activeTournament = tournaments.find((t) => t.year === selectedYear) || tournaments[0];

  const handleRandomClassic = () => {
    const others = tournaments.filter((t) => t.year !== selectedYear);
    if (others.length === 0) return;
    const pick = others[Math.floor(Math.random() * others.length)];
    setSelectedYear(pick.year);
  };

  return (
    <div className="space-y-8 pb-16 animate-in fade-in duration-200">
      {/* Header */}
      <div className="bg-white/95 dark:bg-[#0B172A] backdrop-blur-md rounded-2xl border border-slate-200/90 dark:border-slate-700/80 p-6 shadow-xs">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-xs font-bold mb-2">
          <History className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
          <span>FOOTBALL TIME MACHINE</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white font-display">
          Football History, Archives &amp; Tactical Knowledge
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-2xl leading-relaxed">
          Step back into the golden eras of world football. Explore historic World Cups, legendary finals, tactical philosophies, and verified match archives.
        </p>
      </div>

      {/* FOOTBALL TIME MACHINE: INTERACTIVE TIMELINE SELECTOR */}
      <section className="rounded-2xl bg-white/95 dark:bg-[#0B172A] backdrop-blur-md border border-slate-200/90 dark:border-slate-700/80 p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="w-5 h-5 text-[#009270] dark:text-emerald-400" /> World Cup Time Machine
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Select a tournament year to inspect the champions, golden boot, and key moments.</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleRandomClassic}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5 text-[#009270] dark:text-emerald-400" />
              <span>Random Era</span>
            </button>
            <div className="font-mono text-2xl font-black text-[#009270] dark:text-emerald-400 tracking-wider">
              {activeTournament.year}
            </div>
          </div>
        </div>

        {/* Year Selector Scroller */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar">
          {tournaments.map((t) => (
            <button
              key={`tm-${t.year}`}
              onClick={() => setSelectedYear(t.year)}
              className={`px-4 py-2 rounded-xl text-xs font-black font-mono transition-all shrink-0 ${
                selectedYear === t.year
                  ? 'bg-[#009270] text-white shadow-xs scale-105'
                  : 'bg-slate-50 dark:bg-slate-900/70 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700'
              }`}
            >
              {t.year}
            </button>
          ))}
        </div>

        {/* Active Tournament Showcase Card */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-2">
          {/* Main Info */}
          <div className="lg:col-span-2 space-y-4">
            <div>
              <div className="text-xs font-bold text-[#009270] dark:text-emerald-400 uppercase tracking-wider">
                Host: {activeTournament.host || activeTournament.hostCountry} · {activeTournament.totalGoals} Goals in {activeTournament.matchesPlayed || activeTournament.totalMatches} Matches
              </div>
              <h3 className="text-xl font-black text-slate-900 dark:text-white font-display mt-1">
                {activeTournament.name}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                {activeTournament.summary}
              </p>
            </div>

            {/* Iconic Moments List */}
            {(activeTournament.iconicMoments || activeTournament.keyMoments) && (
              <div className="space-y-2 pt-2">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Iconic Tournament Moments
                </h4>
                <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                  {(activeTournament.iconicMoments || activeTournament.keyMoments || []).map((mom: any, idx: number) => (
                    <li key={`mom-${idx}`} className="flex items-start gap-2">
                      <span className="text-[#009270] dark:text-emerald-400 font-black shrink-0">✦</span>
                      <span>{typeof mom === 'string' ? mom : mom.title || mom.description}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Awards & Champions Card */}
          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/80 space-y-4">
            <div>
              <div className="text-[10px] uppercase font-bold text-[#009270] dark:text-emerald-400 tracking-wider">Champion</div>
              <div className="text-base font-black text-slate-900 dark:text-white mt-0.5">{activeTournament.championTeamName || activeTournament.champion}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">Runner-up: {activeTournament.runnerUpTeamName || activeTournament.runnerUp}</div>
            </div>

            {activeTournament.goldenBoot && (
              <div className="border-t border-slate-200 dark:border-slate-700 pt-3">
                <div className="text-[10px] uppercase font-bold text-[#009270] dark:text-emerald-400 tracking-wider">Golden Boot</div>
                <div className="text-xs font-bold text-slate-900 dark:text-white mt-0.5">
                  {activeTournament.goldenBoot.player} ({activeTournament.goldenBoot.country})
                </div>
                <div className="text-[11px] text-[#009270] dark:text-emerald-400 font-mono font-bold">
                  {activeTournament.goldenBoot.goals} Goals
                </div>
              </div>
            )}

            {activeTournament.goldenBall && (
              <div className="border-t border-slate-200 dark:border-slate-700 pt-3">
                <div className="text-[10px] uppercase font-bold text-[#009270] dark:text-emerald-400 tracking-wider">Golden Ball</div>
                <div className="text-xs font-bold text-slate-900 dark:text-white mt-0.5">
                  {activeTournament.goldenBall.player} ({activeTournament.goldenBall.country})
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* SECTION: CLASSIC & HISTORIC FINALS */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-500" />
            <h2 className="text-lg font-black text-slate-900 dark:text-white font-display">
              Classic Finals &amp; Historic Encounters
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {historicalMatches.map((m) => (
            <MatchCard key={`hist-${m.id}`} match={m} variant="featured" />
          ))}
        </div>
      </section>

      {/* SECTION: FOOTBALL KNOWLEDGE LAYER & TACTICAL CONCEPTS */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#009270] dark:text-emerald-400" />
            <h2 className="text-lg font-black text-slate-900 dark:text-white font-display">
              Football Knowledge Layer &amp; Tactics Dictionary
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {concepts.map((concept) => (
            <div
              key={concept.id}
              onClick={() => navigateTo('concept-detail', { conceptId: concept.id })}
              className="group p-5 rounded-2xl bg-white/95 dark:bg-[#0B172A] backdrop-blur-md border border-slate-200/90 dark:border-slate-700/80 hover:border-[#009270] dark:hover:border-emerald-500 hover:shadow-md transition-all cursor-pointer space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-bold text-[#009270] dark:text-emerald-400 tracking-wider">
                  {(concept.category || 'TACTICS').replace('_', ' ')}
                </span>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#009270] dark:group-hover:text-emerald-400 group-hover:translate-x-1 transition-all" />
              </div>

              <div>
                <h3 className="text-base font-black text-slate-900 dark:text-white group-hover:text-[#009270] dark:group-hover:text-emerald-400 transition-colors">
                  {concept.name}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-1 leading-relaxed">
                  {concept.shortDesc}
                </p>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400 dark:text-slate-500 truncate">
                Origin: {concept.origin}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION: ALL-TIME LEGENDS */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-500" />
            <h2 className="text-lg font-black text-slate-900 dark:text-white font-display">
              All-Time Football Legends
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {legends.map((legend) => (
            <div
              key={`legend-${legend.id}`}
              onClick={() => navigateTo('player-detail', { playerId: legend.id })}
              className="group p-4 rounded-2xl bg-white/95 dark:bg-[#0B172A] backdrop-blur-md border border-slate-200/90 dark:border-slate-700/80 hover:border-[#009270] dark:hover:border-emerald-500 hover:shadow-md transition-all cursor-pointer space-y-2 text-center"
            >
              <PlayerAvatar
                id={legend.id}
                name={legend.name}
                photoUrl={legend.photoUrl}
                size="lg"
                className="mx-auto"
                number={legend.number}
              />
              <h3 className="text-sm font-black text-slate-900 dark:text-white group-hover:text-[#009270] dark:group-hover:text-emerald-400 transition-colors">
                {legend.name}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {legend.nationality} · {legend.detailedPosition}
              </p>
              <div className="text-[10px] text-[#009270] dark:text-emerald-400 font-mono font-bold">
                {legend.seasonStats.goals} Verified Goals
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
