/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Global Header Smart Autocomplete Search Bar
 * - Sub-50ms local index suggestions (matches, rivalries, teams, players, competitions, opponent hints)
 * - 280ms debounced submission
 * - Keyboard ArrowUp/ArrowDown/Enter/Escape navigation
 * - Highlighted matching text & touch-friendly mobile layout
 * - Opens shareable /search?q=... URL on Enter
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Search, X, Clock, Calendar, Shield, Users, Trophy, Flame, ArrowRight } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { footballApi } from '../../services/footballApi';
import { ClubCrest } from '../common/ClubCrest';
import { CompetitionBadge } from '../common/CompetitionBadge';
import { PlayerAvatar } from '../common/PlayerAvatar';
import { addRecentSearch, clearRecentSearches, readRecentSearches, removeRecentSearch } from '../../utils/searchHistory';

interface SuggestionItem {
  key: string;
  kind: 'rivalry' | 'match' | 'team' | 'player' | 'competition' | 'opponent' | 'recent' | 'view-all';
  label: string;
  subtitle?: string;
  query?: string;
  imageUrl?: string;
  entityId?: string;
  crestCode?: string;
  primaryColor?: string;
  action: () => void;
}

function renderHighlighted(text: string, query: string): React.ReactNode {
  const q = query.trim();
  if (!q || q.length < 2) return text;
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="bg-emerald-100 dark:bg-emerald-900/60 text-[#006B56] dark:text-emerald-200 rounded-xs px-0.5 font-bold">
        {text.slice(idx, idx + q.length)}
      </mark>
      {text.slice(idx + q.length)}
    </>
  );
}

export const GlobalSearchBar: React.FC = () => {
  const { globalSearchQuery, setGlobalSearchQuery, navigateTo, user, preferredTimezone } = useApp();
  const [inputVal, setInputVal] = useState(globalSearchQuery);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [debouncedQuery, setDebouncedQuery] = useState(globalSearchQuery);
  const [recent, setRecent] = useState<string[]>(() => readRecentSearches(user?.id));

  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setInputVal(globalSearchQuery);
    setDebouncedQuery(globalSearchQuery);
  }, [globalSearchQuery]);

  useEffect(() => {
    setRecent(readRecentSearches(user?.id));
  }, [user?.id, open]);

  // 250ms debounce for autocomplete evaluation (never hits network per keystroke)
  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedQuery(inputVal);
    }, 200);
    return () => window.clearTimeout(t);
  }, [inputVal]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, []);

  const submitQuery = (q: string) => {
    const clean = q.trim();
    if (!clean) return;
    setGlobalSearchQuery(clean);
    setRecent(addRecentSearch(clean, user?.id));
    setOpen(false);
    setActiveIndex(-1);
    inputRef.current?.blur();
    navigateTo('search', { query: clean });
  };

  const localResp = useMemo(() => {
    if (!open || !debouncedQuery.trim()) return null;
    return footballApi.searchUniversalLocal(debouncedQuery, { timezone: preferredTimezone });
  }, [open, debouncedQuery, preferredTimezone]);

  const suggestions: SuggestionItem[] = useMemo(() => {
    const items: SuggestionItem[] = [];
    const trimmed = debouncedQuery.trim();

    if (!trimmed) {
      for (const r of recent.slice(0, 5)) {
        items.push({
          key: `rec-${r}`,
          kind: 'recent',
          label: r,
          query: r,
          action: () => submitQuery(r),
        });
      }
      return items;
    }

    if (!localResp) return items;

    // 1. Rivalries
    for (const r of localResp.rivalries.slice(0, 2)) {
      items.push({
        key: `riv-${r.id}`,
        kind: 'rivalry',
        label: r.name,
        subtitle: `${r.teamAName} vs ${r.teamBName}`,
        action: () => submitQuery(`${r.teamAName} vs ${r.teamBName}`),
      });
    }

    // 2. Opponent hints when typing "Real Madrid vs"
    if (localResp.parsedIntent.opponentHints && localResp.parsedIntent.teamA) {
      const teamAName = localResp.parsedIntent.teamA.name;
      for (const opp of localResp.parsedIntent.opponentHints.slice(0, 4)) {
        const pairQuery = `${teamAName} vs ${opp.name}`;
        items.push({
          key: `opp-${opp.id}`,
          kind: 'opponent',
          label: pairQuery,
          subtitle: 'Suggested matchup',
          entityId: opp.id,
          imageUrl: opp.crestUrl,
          action: () => submitQuery(pairQuery),
        });
      }
    }

    // 3. Top Matches (exact matchups or live/historical)
    for (const m of localResp.matches.slice(0, 3)) {
      const score =
        m.status === 'FINISHED' || m.status === 'LIVE' || m.status === 'HT'
          ? ` (${m.score.home ?? '-'}-${m.score.away ?? '-'})`
          : '';
      items.push({
        key: `mat-${m.id}`,
        kind: 'match',
        label: `${m.homeTeam.name} vs ${m.awayTeam.name}${score}`,
        subtitle: `${m.competitionName} · ${m.date}`,
        action: () => {
          setOpen(false);
          setActiveIndex(-1);
          footballApi.cacheMatch(m);
          navigateTo('match-centre', { matchId: m.id });
        },
      });
    }

    // 4. Teams
    for (const t of localResp.teams.slice(0, 3)) {
      items.push({
        key: `tm-${t.id}`,
        kind: 'team',
        label: t.name,
        subtitle: [t.country, t.leagueName].filter(Boolean).join(' · '),
        entityId: t.id,
        imageUrl: t.crestUrl,
        crestCode: t.code,
        primaryColor: t.primaryColor,
        action: () => submitQuery(t.shortName || t.name),
      });
    }

    // 5. Players
    for (const p of localResp.players.slice(0, 3)) {
      items.push({
        key: `pl-${p.id}`,
        kind: 'player',
        label: p.name,
        subtitle: [p.currentTeamName, p.position].filter(Boolean).join(' · '),
        entityId: p.id,
        imageUrl: p.photoUrl,
        action: () => submitQuery(p.name),
      });
    }

    // 6. Competitions
    for (const c of localResp.competitions.slice(0, 2)) {
      items.push({
        key: `co-${c.id}`,
        kind: 'competition',
        label: c.name,
        subtitle: c.country,
        entityId: c.id,
        imageUrl: c.emblem,
        action: () => submitQuery(c.name),
      });
    }

    items.push({
      key: 'view-all',
      kind: 'view-all',
      label: `View all results for "${trimmed}"`,
      action: () => submitQuery(trimmed),
    });

    return items;
  }, [debouncedQuery, localResp, recent]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setOpen(false);
      setActiveIndex(-1);
      return;
    }
    if (!open || suggestions.length === 0) {
      if (e.key === 'ArrowDown') setOpen(true);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0 && suggestions[activeIndex]) {
      e.preventDefault();
      suggestions[activeIndex].action();
    }
  };

  return (
    <div ref={containerRef} className="relative hidden lg:block">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitQuery(inputVal);
        }}
        role="search"
        className="flex items-center gap-1.5 bg-[#006B57]/75 focus-within:bg-white focus-within:text-slate-900 border border-white/25 rounded-lg px-2.5 py-1.5 transition-colors w-56 xl:w-72"
      >
        <Search className="w-3.5 h-3.5 text-emerald-100 shrink-0" aria-hidden="true" />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={open && suggestions.length > 0}
          aria-autocomplete="list"
          aria-controls="footbuzz-global-suggestions"
          aria-label="Search teams, players, matches, leagues"
          placeholder="Search teams, players, matches, leagues..."
          value={inputVal}
          onChange={(e) => {
            setInputVal(e.target.value);
            setOpen(true);
            setActiveIndex(-1);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          className="bg-transparent border-none text-xs text-white placeholder-emerald-100/85 focus:text-slate-900 focus:placeholder-slate-400 focus:outline-none w-full min-w-0"
        />
        {inputVal && (
          <button
            type="button"
            aria-label="Clear search query"
            onClick={() => {
              setInputVal('');
              setDebouncedQuery('');
              setGlobalSearchQuery('');
              inputRef.current?.focus();
            }}
            className="p-0.5 rounded-full text-emerald-100/80 hover:text-slate-700 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </form>

      {open && suggestions.length > 0 && (
        <div
          id="footbuzz-global-suggestions"
          role="listbox"
          aria-label="Search suggestions"
          className="absolute right-0 top-full mt-2 w-80 xl:w-96 max-w-[calc(100vw-2rem)] max-h-[70vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#0B172A] text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 shadow-2xl py-2 z-50"
        >
          {!debouncedQuery.trim() && recent.length > 0 && (
            <div className="px-3 pb-1.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800 mb-1">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3" /> Recent Searches
              </span>
              <button
                type="button"
                onClick={() => {
                  clearRecentSearches(user?.id);
                  setRecent([]);
                }}
                className="hover:text-rose-600 cursor-pointer"
              >
                Clear all
              </button>
            </div>
          )}

          {suggestions.map((item, idx) => {
            const active = idx === activeIndex;
            if (item.kind === 'view-all') {
              return (
                <button
                  key={item.key}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={item.action}
                  className={`w-full text-left px-3.5 py-2.5 mt-1 border-t border-slate-100 dark:border-slate-800 text-xs font-bold text-[#008F72] flex items-center justify-between cursor-pointer ${
                    active ? 'bg-emerald-50 dark:bg-emerald-950/40' : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <span className="truncate">{item.label}</span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                </button>
              );
            }

            return (
              <div
                key={item.key}
                role="option"
                aria-selected={active}
                onMouseEnter={() => setActiveIndex(idx)}
                className={`flex items-center gap-2.5 px-3.5 py-2 text-xs transition-colors ${
                  active ? 'bg-emerald-50 dark:bg-emerald-950/40' : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'
                }`}
              >
                <button
                  type="button"
                  onClick={item.action}
                  className="flex items-center gap-2.5 flex-1 min-w-0 text-left cursor-pointer"
                >
                  <span className="shrink-0 flex items-center justify-center w-6 h-6">
                    {item.kind === 'team' && item.entityId ? (
                      <ClubCrest
                        teamId={item.entityId}
                        name={item.label}
                        code={item.crestCode}
                        crestUrl={item.imageUrl}
                        primaryColor={item.primaryColor}
                        size="xs"
                      />
                    ) : item.kind === 'player' && item.entityId ? (
                      <PlayerAvatar id={item.entityId} name={item.label} photoUrl={item.imageUrl} size="xs" />
                    ) : item.kind === 'competition' && item.entityId ? (
                      <CompetitionBadge id={item.entityId} name={item.label} emblemUrl={item.imageUrl} size="xs" />
                    ) : item.kind === 'rivalry' ? (
                      <Flame className="w-4 h-4 text-amber-500" />
                    ) : item.kind === 'match' || item.kind === 'opponent' ? (
                      <Calendar className="w-4 h-4 text-[#008F72]" />
                    ) : item.kind === 'recent' ? (
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                    ) : (
                      <Shield className="w-4 h-4 text-slate-400" />
                    )}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-slate-900 dark:text-white truncate">
                      {item.kind === 'recent' ? item.label : renderHighlighted(item.label, debouncedQuery)}
                    </span>
                    {item.subtitle && (
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {item.subtitle}
                      </span>
                    )}
                  </span>

                  <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 shrink-0">
                    {item.kind === 'rivalry'
                      ? 'Derby'
                      : item.kind === 'opponent'
                      ? 'Matchup'
                      : item.kind === 'competition'
                      ? 'League'
                      : item.kind === 'recent'
                      ? ''
                      : item.kind}
                  </span>
                </button>

                {item.kind === 'recent' && (
                  <button
                    type="button"
                    aria-label={`Remove ${item.label} from recent searches`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setRecent(removeRecentSearch(item.label, user?.id));
                    }}
                    className="p-1 rounded text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
