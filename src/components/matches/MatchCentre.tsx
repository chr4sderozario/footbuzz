/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Authentic Cricbuzz-style Match Centre Component
 * Interactive Lineups (Pitch & Card Grid), Substitution Animations, Moment of the Match, and Player Cards.
 */

import React, { useState, useEffect, Suspense, lazy } from 'react';
import {
  ArrowLeft,
  Calendar,
  Clock,
  MapPin,
  Share2,
  Bookmark,
  BarChart2,
  Radio,
  Sliders,
  ArrowRightLeft,
  Info,
  Ticket,
  Flame,
  LayoutGrid,
  Map,
  Repeat,
  Trophy,
  Activity,
  Video,
  Heart,
  Bell,
  Zap,
  Star,
  ShieldCheck,
  ChevronRight,
  ExternalLink,
} from 'lucide-react';
import { Match, LineupPlayer, YouTubeVideoInfo } from '../../types/football';
import { useApp } from '../../context/AppContext';
import { ClubCrest } from '../common/ClubCrest';
import { FootballPitch } from '../pitch/FootballPitch';
import { PlayerCard } from '../players/PlayerCard';
import { PlayerModal } from '../players/PlayerModal';
import { MatchQuickPoll } from './MatchQuickPoll';
import { MatchVideosSection } from './MatchVideosSection';
import { ComingSoonModal, ComingSoonFeatureType } from '../common/ComingSoonModal';
import { AudioCommentaryNarrator } from '../tools/AudioCommentaryNarrator';

const MatchComparisonModal = lazy(() =>
  import('./MatchComparisonModal').then((m) => ({ default: m.MatchComparisonModal }))
);
const PlayerComparisonModal = lazy(() =>
  import('../players/PlayerComparisonModal').then((m) => ({ default: m.PlayerComparisonModal }))
);
const TicketModal = lazy(() =>
  import('../common/TicketModal').then((m) => ({ default: m.TicketModal }))
);
const MatchShareModal = lazy(() =>
  import('./MatchShareModal').then((m) => ({ default: m.MatchShareModal }))
);
import { PlayerAvatar } from '../common/PlayerAvatar';
import { footballApi } from '../../services/footballApi';
import { getMatchMood, getMatchCountdown } from '../../utils/footballUtils';
import { getCanonicalMatchUrl } from '../../utils/urlArchitecture';
import {
  formatEventMinute,
  getEventActorLabel,
  normalizeEspnEvents,
  normalizeEspnLineups,
} from '../../utils/matchEventNormalizer';

type MatchTab =
  | 'overview'
  | 'videos'
  | 'commentary'
  | 'lineups'
  | 'stats'
  | 'h2h'
  | 'tactics';

const MatchCentreContent: React.FC<{ match: Match }> = ({ match }) => {
  const {
    navigateTo,
    isMatchBookmarked,
    toggleBookmarkMatch,
    isMatchFollowed,
    toggleFollowMatch,
    remindedMatchIds,
    toggleMatchReminder,
    setLiveModeMatchId,
    addToast,
  } = useApp();

  const [activeTab, setActiveTab] = useState<MatchTab>(match.status === 'SCHEDULED' ? 'overview' : 'commentary');
  const [lineupViewMode, setLineupViewMode] = useState<'CARDS' | 'PITCH'>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = window.localStorage.getItem('footbuzz_lineup_view');
        if (saved === 'CARDS' || saved === 'PITCH') return saved;
      } catch {
        // ignore storage restrictions
      }
      return window.innerWidth >= 768 ? 'PITCH' : 'CARDS';
    }
    return 'PITCH';
  });
  const handleSetLineupViewMode = (mode: 'CARDS' | 'PITCH') => {
    setLineupViewMode(mode);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem('footbuzz_lineup_view', mode);
      } catch {
        // ignore storage restrictions
      }
    }
  };

  const [compareModalOpen, setCompareModalOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [playerCompareIds, setPlayerCompareIds] = useState<[string, string] | null>(null);
  const [selectedPlayerForModal, setSelectedPlayerForModal] = useState<{
    player: LineupPlayer;
    teamName: string;
  } | null>(null);
  const [ticketModalOpen, setTicketModalOpen] = useState(false);
  const [comingSoonFeature, setComingSoonFeature] = useState<ComingSoonFeatureType | null>(null);
  const [expandedEventId, setExpandedEventId] = useState<string | null>(null);

  const [summaryData, setSummaryData] = useState<any>(null);
  const [isLoadingSummary, setIsLoadingSummary] = useState(false);
  const [verifiedVideos, setVerifiedVideos] = useState<YouTubeVideoInfo[]>([]);

  const bookmarked = isMatchBookmarked(match.id);
  const isFollowed = isMatchFollowed(match.id);
  const isReminded = remindedMatchIds.includes(match.id);
  const isLive = match.status === 'LIVE' || match.status === 'HT';
  const isScheduled = match.status === 'SCHEDULED';

  const mood = getMatchMood(match);
  const countdown = getMatchCountdown(match.date, match.time);
  const playerInFocus = footballApi.getPlayerInFocus(match);
  const homeForm = footballApi.getTeamRecentForm(match.homeTeam.id || match.homeTeam.name);
  const awayForm = footballApi.getTeamRecentForm(match.awayTeam.id || match.awayTeam.name);
  const h2hMatches = footballApi.getHeadToHead(match.homeTeam.name, match.awayTeam.name);

  useEffect(() => {
    let isMounted = true;
    setIsLoadingSummary(true);
    footballApi.fetchMatchSummary(match.providerMatchId || match.id).then((data) => {
      if (isMounted && data) {
        setSummaryData(data);
      }
      if (isMounted) setIsLoadingSummary(false);
    });
    return () => {
      isMounted = false;
    };
  }, [match.id, match.providerMatchId]);

  useEffect(() => {
    let isMounted = true;
    setVerifiedVideos([]);
    footballApi
      .fetchMatchVideos(match.homeTeam.name, match.awayTeam.name, match.competitionName, match.date)
      .then((data) => {
        if (isMounted) {
          const valid = (data || []).filter((v) => Boolean(v && v.videoId));
          setVerifiedVideos(valid);
          if (valid.length === 0) {
            setActiveTab((prev) => (prev === 'videos' ? 'overview' : prev));
          }
        }
      })
      .catch(() => {
        if (isMounted) {
          setVerifiedVideos([]);
          setActiveTab((prev) => (prev === 'videos' ? 'overview' : prev));
        }
      });
    return () => {
      isMounted = false;
    };
  }, [match.id, match.homeTeam.name, match.awayTeam.name, match.competitionName, match.date]);

  const handleShare = () => {
    const canonicalUrl = getCanonicalMatchUrl(footballApi.getMatchSlug(match));
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(canonicalUrl);
      addToast('Link Copied', 'Official FootBuzz match link copied to clipboard.', 'SUCCESS');
    }
  };

  // Helper to extract real boxscore statistics without fabricating missing values (returns null per missing metric)
  const extractStatisticsFromSummary = (summary: any): any => {
    const boxTeams = summary?.boxscore?.teams || summary?.statistics?.teams;
    if (!Array.isArray(boxTeams) || boxTeams.length < 2) return null;
    const homeBox = boxTeams[0];
    const awayBox = boxTeams[1];
    const getStat = (box: any, ...names: string[]): number | null => {
      const s = (box?.statistics || []).find((item: any) =>
        names.some(
          (name) => item.name === name || item.label?.toLowerCase() === name.toLowerCase()
        )
      );
      if (!s) return null;
      const raw = s.displayValue ?? s.value;
      if (raw === null || raw === undefined || String(raw).trim() === '') return null;
      const num = parseFloat(String(raw).replace('%', ''));
      return Number.isFinite(num) ? num : null;
    };

    const pair = (a: number | null, b: number | null): [number, number] | null => {
      if (a === null || b === null) return null;
      return [a, b];
    };

    const homePoss = getStat(homeBox, 'possessionPct');
    const awayPoss = getStat(awayBox, 'possessionPct');
    const resolvedPoss: [number, number] | null =
      homePoss !== null && awayPoss !== null
        ? [homePoss, awayPoss]
        : homePoss !== null
        ? [homePoss, Math.max(0, 100 - homePoss)]
        : awayPoss !== null
        ? [Math.max(0, 100 - awayPoss), awayPoss]
        : null;

    const result = {
      possession: resolvedPoss,
      shotsTotal: pair(getStat(homeBox, 'totalShots', 'shots'), getStat(awayBox, 'totalShots', 'shots')),
      shotsOnTarget: pair(getStat(homeBox, 'shotsOnTarget'), getStat(awayBox, 'shotsOnTarget')),
      fouls: pair(getStat(homeBox, 'foulsCommitted'), getStat(awayBox, 'foulsCommitted')),
      corners: pair(getStat(homeBox, 'wonCorners'), getStat(awayBox, 'wonCorners')),
      yellowCards: pair(getStat(homeBox, 'yellowCards'), getStat(awayBox, 'yellowCards')),
      redCards: pair(getStat(homeBox, 'redCards'), getStat(awayBox, 'redCards')),
      offsides: pair(getStat(homeBox, 'offsides'), getStat(awayBox, 'offsides')),
      saves: pair(getStat(homeBox, 'saves'), getStat(awayBox, 'saves')),
    };

    const hasAnyStat = Object.values(result).some((v) => v !== null);
    return hasAnyStat ? result : null;
  };

  // Helper to extract events/goals from real provider summary using centralized verified normalizer
  const extractEventsFromSummary = (summary: any) => {
    return normalizeEspnEvents({
      keyEvents: summary?.keyEvents || [],
      headerDetails: summary?.header?.competitions?.[0]?.details || summary?.details || [],
      plays: summary?.plays || [],
      homeTeamId: match.homeTeam.id,
      homeTeamName: match.homeTeam.name,
      awayTeamId: match.awayTeam.id,
      awayTeamName: match.awayTeam.name,
    });
  };

  // Helper to extract confirmed lineups from real provider rosters using centralized normalizer
  const extractLineupsFromSummary = (summary: any) => {
    return normalizeEspnLineups(
      summary?.rosters,
      match.homeTeam.id,
      match.homeTeam.name,
      match.awayTeam.id,
      match.awayTeam.name
    );
  };

  const teamNamesList = [match.homeTeam.name, match.awayTeam.name, match.homeTeam.shortName, match.awayTeam.shortName].filter(Boolean);

  // Check if any pre-cached event wrongly stored a team name as playerName
  const hasCorruptCachedEvents =
    Array.isArray(match.events) &&
    match.events.some(
      (ev) =>
        ev.playerName &&
        [match.homeTeam.name, match.awayTeam.name].some(
          (t) => t && t.toLowerCase() === ev.playerName.trim().toLowerCase()
        )
    );

  // Combined Active Verified Match Data (prefer freshly normalized summaryData when available)
  const summaryStats = summaryData ? extractStatisticsFromSummary(summaryData) : undefined;
  const summaryEvents = summaryData ? extractEventsFromSummary(summaryData) : [];
  const summaryLineups = summaryData ? extractLineupsFromSummary(summaryData) : undefined;

  const activeStats = summaryStats || match.statistics;
  const activeEvents =
    summaryEvents.length > 0
      ? summaryEvents
      : hasCorruptCachedEvents
      ? []
      : match.events || [];
  const activeLineups = summaryLineups || match.lineups;

  // Real match events (includes regular goals, penalties, and own goals)
  const goalEvents = Array.isArray(activeEvents)
    ? activeEvents.filter(
        (e) => e.type === 'GOAL' || e.type === 'PENALTY_GOAL' || e.type === 'OWN_GOAL'
      )
    : [];

  const subEvents = Array.isArray(activeEvents)
    ? activeEvents.filter((e) => e.type === 'SUBSTITUTION')
    : [];

  const cardEvents = Array.isArray(activeEvents)
    ? activeEvents.filter((e) => e.type === 'YELLOW_CARD' || e.type === 'RED_CARD')
    : [];

  const isGoalForHome = (g: any) =>
    g.isHomeTeam === true || g.teamId === match.homeTeam.id;

  const formatGoalTag = (g: any) => {
    if (g.type === 'PENALTY_GOAL') return ' (P)';
    if (g.type === 'OWN_GOAL') return ' (OG)';
    return '';
  };

  // Moment of the Match (latest decisive goal or red card)
  const keyMoment =
    goalEvents.length > 0
      ? goalEvents[goalEvents.length - 1]
      : cardEvents.find((c) => c.type === 'RED_CARD') || cardEvents[cardEvents.length - 1] || null;

  const statBar = (
    label: string,
    pair: [number, number] | null | undefined,
    isPercentage: boolean = false,
    formatFixed: boolean = false
  ) => {
    if (!pair || pair[0] === null || pair[1] === null || pair[0] === undefined || pair[1] === undefined) {
      return null;
    }
    const [valA, valB] = pair;
    const total = valA + valB === 0 ? 1 : valA + valB;
    const pctA = Math.round((valA / total) * 100);
    const pctB = 100 - pctA;

    return (
      <div className="py-2.5 space-y-1 text-xs">
        <div className="flex items-center justify-between text-slate-700 font-semibold">
          <span className="tabular-nums font-bold text-slate-900">
            {formatFixed ? valA.toFixed(2) : valA}
            {isPercentage ? '%' : ''}
          </span>
          <span className="text-slate-600 text-[11px] uppercase tracking-wider">{label}</span>
          <span className="tabular-nums font-bold text-slate-900">
            {formatFixed ? valB.toFixed(2) : valB}
            {isPercentage ? '%' : ''}
          </span>
        </div>
        <div className="flex h-2 w-full rounded-full bg-slate-100 overflow-hidden border border-slate-200">
          <div
            className="h-full transition-all duration-300 rounded-l-full bg-[#009270]"
            style={{ width: `${pctA}%` }}
          />
          <div
            className="h-full transition-all duration-300 rounded-r-full bg-[#0B1210]"
            style={{ width: `${pctB}%` }}
          />
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 pb-16 animate-in fade-in duration-200">
      {/* Top Navigation Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          onClick={() => navigateTo('matches')}
          className="flex items-center gap-1.5 text-xs font-bold text-[#009270] hover:underline transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Match Schedule</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          {/* Follow Match CTA (Feature 12) */}
          <button
            onClick={() => toggleFollowMatch(match.id)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold transition-all shadow-2xs active:scale-98 ${
              isFollowed
                ? 'bg-rose-50 border-rose-200 text-rose-600'
                : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
            }`}
            title={isFollowed ? 'Following match (In Your Matches)' : 'Follow this match'}
          >
            <Heart className={`w-3.5 h-3.5 ${isFollowed ? 'fill-current text-rose-500' : 'text-slate-400'}`} />
            <span>{isFollowed ? 'Following' : 'Follow'}</span>
          </button>

          {/* Match Reminder CTA (Feature 13) */}
          {isScheduled && (
            <button
              onClick={() => toggleMatchReminder(match.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold transition-all shadow-2xs active:scale-98 ${
                isReminded
                  ? 'bg-amber-50 border-amber-200 text-amber-700'
                  : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
              }`}
              title="Get in-app kickoff reminder alert"
            >
              <Bell className={`w-3.5 h-3.5 ${isReminded ? 'fill-current text-amber-500' : 'text-slate-400'}`} />
              <span>{isReminded ? 'Reminded' : 'Remind me'}</span>
            </button>
          )}

          {/* FootBuzz Live Mode CTA */}
          {isLive && (
            <button
              onClick={() => setLiveModeMatchId(match.id)}
              className="flex items-center gap-1.5 px-3 py-1.5 min-h-[40px] rounded-lg bg-[#0B1210] text-white border border-slate-700 text-xs font-bold hover:bg-slate-900 transition-colors"
              title="Switch to immersive FootBuzz Live Mode"
            >
              <Radio className="w-3.5 h-3.5 text-[#F5A524]" />
              <span>Live Mode</span>
            </button>
          )}

          {isScheduled && (
            <button
              onClick={() => setTicketModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-xs font-black text-[#009270] transition-all shadow-2xs hover:scale-[1.02] active:scale-98"
            >
              <Ticket className="w-3.5 h-3.5" />
              <span>Buy Tickets</span>
            </button>
          )}

          <button
            onClick={() => setCompareModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:border-emerald-500 text-xs font-bold text-slate-700 transition-colors shadow-2xs"
          >
            <ArrowRightLeft className="w-3.5 h-3.5 text-[#009270]" />
            <span className="hidden sm:inline">Compare</span>
          </button>

          {/* Match Share Card (Feature 28) */}
          <button
            onClick={() => setShareModalOpen(true)}
            className="p-2 rounded-lg bg-white border border-slate-200 hover:border-slate-300 text-slate-500 hover:text-slate-800 transition-colors shadow-2xs"
            title="Share Match Scorecard Summary"
          >
            <Share2 className="w-4 h-4" />
          </button>

          <button
            onClick={() => toggleBookmarkMatch(match.id)}
            className={`p-2 rounded-lg bg-white border border-slate-200 hover:border-slate-300 transition-colors shadow-2xs ${
              bookmarked ? 'text-amber-500' : 'text-slate-500 hover:text-slate-800'
            }`}
            title="Bookmark Match"
          >
            <Bookmark className={`w-4 h-4 ${bookmarked ? 'fill-current' : ''}`} />
          </button>
        </div>
      </div>

      {/* Compact Signature Scorecard Header */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 sm:p-6 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 text-xs text-[#64748B]">
          <div className="flex items-center gap-2 flex-wrap min-w-0">
            {match.competitionEmblem && (
              <img
                src={match.competitionEmblem}
                alt=""
                className="w-4 h-4 object-contain shrink-0"
                loading="lazy"
                referrerPolicy="no-referrer"
              />
            )}
            <button
              onClick={() => navigateTo('competition-detail', { competitionId: match.competitionId })}
              className="font-bold text-[#006B56] hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#008F72] rounded"
            >
              {match.competitionName}
            </button>
            {match.round && <span className="font-medium text-slate-600">· {match.round}</span>}
            {match.season && <span className="tabular-nums">· {match.season}</span>}
          </div>

          <div className="flex items-center flex-wrap gap-2 text-[#64748B] tabular-nums">
            <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>{match.date}</span>
            {match.time && <span>· {match.time}{match.timezone ? ` ${match.timezone}` : ''}</span>}
            {match.venue && match.venue !== 'Stadium' && (
              <>
                <span className="hidden sm:inline">·</span>
                <span className="hidden sm:flex items-center gap-1 truncate max-w-[200px]">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{match.venue}</span>
                </span>
              </>
            )}
          </div>
        </div>

        {/* Scoreboard Area (Mobile 360px safe, ~15% tighter) */}
        <div className="py-2 grid grid-cols-3 items-center gap-2 sm:gap-4 text-center">
          {/* Home Team */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => navigateTo('team-detail', { teamId: match.homeTeam.id })}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                navigateTo('team-detail', { teamId: match.homeTeam.id });
              }
            }}
            className="flex flex-col items-center gap-2 cursor-pointer group min-w-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#008F72] rounded-xl p-1"
          >
            <ClubCrest
              teamId={match.homeTeam.id}
              name={match.homeTeam.name}
              code={match.homeTeam.code}
              country={match.homeTeam.country}
              crestUrl={match.homeTeam.crestUrl}
              size="lg"
              className="w-12 h-12 sm:w-16 sm:h-16"
            />
            <div className="min-w-0 w-full">
              <div className="text-xs sm:text-base font-bold text-[#111827] group-hover:text-[#008F72] transition-colors leading-tight line-clamp-2 break-words">
                {match.homeTeam.name}
              </div>
            </div>
          </div>

          {/* Central Score and Status */}
          <div className="flex flex-col items-center justify-center gap-1.5 min-w-0">
            {isLive ? (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#F5A524] text-[#0B172A] font-bold text-[11px] tabular-nums">
                <span>{match.status === 'HT' ? 'HT' : match.minute ? `LIVE ${match.minute}'` : 'LIVE'}</span>
              </div>
            ) : match.status === 'FINISHED' ? (
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                Full Time{match.score.penalties ? ' (Pens)' : ''}
              </div>
            ) : match.status === 'POSTPONED' ? (
              <div className="px-2.5 py-0.5 rounded-md bg-amber-100 text-amber-900 font-semibold text-[11px]">
                {match.postponedReason || 'Postponed'}
              </div>
            ) : (
              <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 bg-slate-100 border border-slate-200 px-2.5 py-0.5 rounded-md tabular-nums">
                <Clock className="w-3 h-3 text-slate-500 shrink-0" />
                <span className="truncate">{countdown.text}</span>
              </div>
            )}

            {isLive || match.status === 'FINISHED' || (match.score.home !== null && match.score.away !== null) ? (
              <div className="flex items-center justify-center gap-2 sm:gap-3">
                <span className="text-3xl sm:text-5xl font-extrabold text-[#111827] tabular-nums tracking-tight">
                  {match.score.home !== null && !isNaN(match.score.home) ? match.score.home : '—'}
                </span>
                <span className="text-slate-300 text-xl sm:text-2xl font-light">–</span>
                <span className="text-3xl sm:text-5xl font-extrabold text-[#111827] tabular-nums tracking-tight">
                  {match.score.away !== null && !isNaN(match.score.away) ? match.score.away : '—'}
                </span>
              </div>
            ) : (
              <div className="text-2xl sm:text-3xl text-slate-400 font-bold">VS</div>
            )}

            {match.score.penalties && (
              <div className="text-[11px] tabular-nums text-[#006B56] font-semibold">
                Pens: {match.score.penalties.home} – {match.score.penalties.away}
              </div>
            )}
          </div>

          {/* Away Team */}
          <div
            role="button"
            tabIndex={0}
            onClick={() => navigateTo('team-detail', { teamId: match.awayTeam.id })}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                navigateTo('team-detail', { teamId: match.awayTeam.id });
              }
            }}
            className="flex flex-col items-center gap-2 cursor-pointer group min-w-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#008F72] rounded-xl p-1"
          >
            <ClubCrest
              teamId={match.awayTeam.id}
              name={match.awayTeam.name}
              code={match.awayTeam.code}
              country={match.awayTeam.country}
              crestUrl={match.awayTeam.crestUrl}
              size="lg"
              className="w-12 h-12 sm:w-16 sm:h-16"
            />
            <div className="min-w-0 w-full">
              <div className="text-xs sm:text-base font-bold text-[#111827] group-hover:text-[#008F72] transition-colors leading-tight line-clamp-2 break-words">
                {match.awayTeam.name}
              </div>
            </div>
          </div>
        </div>

        {/* Goalscorers under scoreboard — strictly verified player names, never team names */}
        {(isLive || match.status === 'FINISHED') && goalEvents.length > 0 && (
          <div className="w-full max-w-2xl mx-auto pt-2.5 grid grid-cols-2 gap-3 text-xs border-t border-slate-100">
            <div className="text-right space-y-1 pr-3 border-r border-slate-200 min-w-0">
              {goalEvents.filter(isGoalForHome).map((g, idx) => (
                <div key={`hs-${g.id || idx}`} className="flex items-center justify-end gap-1.5 text-slate-800 min-w-0">
                  <span className="font-medium truncate">
                    {getEventActorLabel(g, teamNamesList)}
                    {formatGoalTag(g)}
                  </span>
                  <span className="tabular-nums text-[#64748B] shrink-0">{formatEventMinute(g)}</span>
                </div>
              ))}
            </div>
            <div className="text-left space-y-1 pl-1 min-w-0">
              {goalEvents.filter((g) => !isGoalForHome(g)).map((g, idx) => (
                <div key={`as-${g.id || idx}`} className="flex items-center justify-start gap-1.5 text-slate-800 min-w-0">
                  <span className="tabular-nums text-[#64748B] shrink-0">{formatEventMinute(g)}</span>
                  <span className="font-medium truncate">
                    {getEventActorLabel(g, teamNamesList)}
                    {formatGoalTag(g)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Quick Actions — Watch Videos only shown when verified videos exist */}
        {(verifiedVideos.length > 0 || isScheduled) && (
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {verifiedVideos.length > 0 && (
              <button
                onClick={() => setActiveTab('videos')}
                className="px-3.5 py-2 min-h-[40px] rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-colors flex items-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                title="Watch verified match highlights and videos"
              >
                <Video className="w-3.5 h-3.5" />
                <span>Watch Videos</span>
              </button>
            )}

            {isScheduled && (
              <button
                onClick={() => setTicketModalOpen(true)}
                className="px-3.5 py-2 min-h-[40px] rounded-xl bg-[#0B1210] hover:bg-slate-800 text-white text-xs font-bold transition-colors flex items-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009270]"
              >
                <Ticket className="w-3.5 h-3.5 text-[#F5A524]" />
                <span>Tickets</span>
              </button>
            )}
          </div>
        )}

        {/* Tab Navigation — visibly scrollable with edge indicator */}
        <div className="relative pt-3 border-t border-slate-100">
          <div
            role="tablist"
            aria-label="Match centre sections"
            className="flex items-center gap-1.5 overflow-x-auto pb-2 pr-6"
          >
            {[
              { id: 'overview', label: 'Match Info' },
              ...(verifiedVideos.length > 0 ? [{ id: 'videos', label: 'Match Videos' }] : []),
              { id: 'commentary', label: 'Key Events & Moments' },
              { id: 'lineups', label: 'Lineups' },
              { id: 'stats', label: 'Statistics' },
              { id: 'h2h', label: 'Head-to-Head' },
              { id: 'tactics', label: 'Tactics' },
            ].map((tab) => (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id as MatchTab)}
                className={`shrink-0 px-3.5 py-2 min-h-[44px] rounded-xl text-xs font-bold transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009270] ${
                  activeTab === tab.id
                    ? 'bg-[#009270] text-white'
                    : 'text-slate-700 bg-slate-50 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-3 right-0 bottom-2 w-8 bg-gradient-to-l from-white to-transparent"
          />
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MOMENT OF THE MATCH (ONLY REAL, ACCURATELY ATTRIBUTED EVENTS) */}
      {/* ========================================================================= */}
      {keyMoment && (
        <div className="p-4 rounded-2xl bg-white border border-slate-200 flex items-center justify-between gap-4 shadow-xs">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
              <Flame className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-700 tabular-nums">
                Moment of the Match · {formatEventMinute(keyMoment)}
              </div>
              <div className="font-bold text-sm text-[#111827] truncate">
                {getEventActorLabel(keyMoment, teamNamesList)}
                {formatGoalTag(keyMoment)}
              </div>
              <div className="text-xs text-[#64748B] truncate">
                {keyMoment.teamName}
                {keyMoment.assistPlayerName ? ` · Assist: ${keyMoment.assistPlayerName}` : ''}
                {keyMoment.type === 'RED_CARD' ? ' · Red Card' : ''}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 1: OVERVIEW */}
      {/* ========================================================================= */}
      {activeTab === 'overview' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider font-display">Match Overview</h3>
            {(isLive || match.status === 'FINISHED') && match.score.home !== null && match.score.away !== null && (
              <span className="tabular-nums text-xs font-black px-2.5 py-1 rounded-lg bg-[#0B1210] text-white">
                {match.score.home} – {match.score.away}
              </span>
            )}
          </div>

          {verifiedVideos.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('videos')}
              className="w-full p-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white flex items-center justify-between gap-3 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0 text-left">
                <div className="w-9 h-9 rounded-lg bg-rose-600 flex items-center justify-center shrink-0">
                  <Video className="w-4 h-4 text-white" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">Verified Match Highlights Available</div>
                  <div className="text-[11px] text-slate-300 truncate">
                    {verifiedVideos.length} {verifiedVideos.length === 1 ? 'video' : 'videos'} from official channels
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" />
            </button>
          )}

          {/* Goal Scorers Showcase (Strictly Verified Player Names & Assists) */}
          {(isLive || match.status === 'FINISHED') && goalEvents.length > 0 && (
            <div className="p-4 rounded-2xl bg-[#F5F7FA] border border-slate-200 space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-[#111827] pb-2 border-b border-slate-200">
                <span className="uppercase tracking-wider">Match Goalscorers</span>
                <span className="text-[#64748B] tabular-nums text-[11px] font-semibold">
                  {goalEvents.length} {goalEvents.length === 1 ? 'Goal' : 'Goals'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {goalEvents.map((g, idx) => {
                  const actor = getEventActorLabel(g, teamNamesList);
                  return (
                    <div
                      key={`ov-goal-${g.id || idx}`}
                      onClick={() => {
                        if (g.playerId) {
                          navigateTo('player-detail', { playerId: g.playerId });
                        }
                      }}
                      className={`p-2.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2.5 hover:border-[#008F72] transition-colors ${
                        g.playerId ? 'cursor-pointer' : ''
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <PlayerAvatar id={g.playerId} name={actor} size="sm" rounded="full" />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#111827] truncate">
                            {actor}
                            {formatGoalTag(g)}
                          </div>
                          <div className="text-[11px] text-[#64748B] truncate">
                            {g.teamName || (isGoalForHome(g) ? match.homeTeam.name : match.awayTeam.name)}
                            {g.assistPlayerName ? ` · Assist: ${g.assistPlayerName}` : ''}
                          </div>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-[#006B56] tabular-nums text-xs font-bold shrink-0">
                        {formatEventMinute(g)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Matchday Predictor (strictly local, auto-graded at FT) */}
          <MatchQuickPoll match={match} />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-700">
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="font-bold text-slate-900 text-sm">Fixture Information</div>
              <div className="flex justify-between py-1 border-b border-slate-200">
                <span className="text-slate-500">Date:</span>
                <span className="font-semibold">{match.date}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200">
                <span className="text-slate-500">Kickoff Time:</span>
                <span className="font-semibold">{match.time} ({match.timezone || 'Local'})</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200">
                <span className="text-slate-500">Competition:</span>
                <span className="font-semibold">{match.competitionName}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">Status:</span>
                <span className="font-bold text-[#009270]">{match.status}</span>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="font-bold text-slate-900 text-sm">Venue & Officials</div>
              <div className="flex justify-between py-1 border-b border-slate-200">
                <span className="text-slate-500">Stadium:</span>
                <span className="font-semibold">{match.venue || match.city || 'Stadium'}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200">
                <span className="text-slate-500">City / Location:</span>
                <span className="font-semibold">{match.city || 'N/A'}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200">
                <span className="text-slate-500">Referee:</span>
                <span className="font-semibold">{match.referee || 'Official data not reported'}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">Attendance:</span>
                <span className="font-semibold">{match.attendance ? match.attendance.toLocaleString() : 'N/A'}</span>
              </div>
            </div>
          </div>

          {isScheduled && (
            <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-black text-emerald-950 font-display">
                  <Ticket className="w-4 h-4 text-[#009270]" />
                  <span>Looking to Attend in Person?</span>
                </div>
                <p className="text-xs text-emerald-900/80">
                  Book verified official tickets, stadium seats, and hospitality passes for this fixture.
                </p>
              </div>

              <button
                onClick={() => setTicketModalOpen(true)}
                className="px-5 py-2.5 rounded-xl bg-[#009270] hover:bg-[#028060] text-white text-xs font-black transition-all shadow-xs flex items-center justify-center gap-2 shrink-0 active:scale-98"
              >
                <Ticket className="w-4 h-4" />
                <span>Buy Official Tickets</span>
              </button>
            </div>
          )}

          {/* Official Match Videos Section (only shown when verified videos exist) */}
          {verifiedVideos.length > 0 && (
            <div className="pt-2">
              <MatchVideosSection match={match} initialVideos={verifiedVideos} />
            </div>
          )}

          {/* Feature 18: PLAYER IN FOCUS */}
          {playerInFocus && (
            <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950 text-white border border-emerald-500/30 space-y-4 shadow-md">
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <Star className="w-4 h-4 text-amber-400 fill-current" />
                  <span className="text-xs font-black uppercase tracking-wider font-mono text-emerald-300">
                    PLAYER IN FOCUS
                  </span>
                </div>
                <span className="text-[10px] font-mono text-slate-400">Verified Provider Matchday Profile</span>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <PlayerAvatar
                    id={playerInFocus.id}
                    name={playerInFocus.name}
                    photoUrl={playerInFocus.photoUrl}
                    number={playerInFocus.shirtNumber}
                    size="lg"
                  />
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-lg font-black text-white font-display">
                        {playerInFocus.name}
                      </h4>
                      <span className="px-2 py-0.5 rounded-md bg-white/10 text-emerald-300 font-mono text-xs font-bold">
                        #{playerInFocus.shirtNumber}
                      </span>
                    </div>
                    <div className="text-xs text-slate-300 mt-0.5">
                      {playerInFocus.currentTeamName} · {playerInFocus.detailedPosition || playerInFocus.position} · {playerInFocus.nationality}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => navigateTo('player-detail', { playerId: playerInFocus.id })}
                    className="px-3.5 py-1.5 rounded-xl bg-white text-slate-950 text-xs font-bold hover:bg-emerald-50 transition-all shadow-xs"
                  >
                    Profile
                  </button>
                  <button
                    onClick={() => setPlayerCompareIds([playerInFocus.id, ''])}
                    className="px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold border border-white/20 transition-all flex items-center gap-1"
                  >
                    <ArrowRightLeft className="w-3 h-3 text-emerald-300" />
                    <span>Compare</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-white/10 text-center">
                <div className="bg-white/5 p-2.5 rounded-xl border border-white/10">
                  <div className="text-xs text-slate-400">Goals</div>
                  <div className="text-lg font-black font-mono text-white mt-0.5">{playerInFocus.seasonStats.goals}</div>
                </div>
                <div className="bg-white/5 p-2.5 rounded-xl border border-white/10">
                  <div className="text-xs text-slate-400">Assists</div>
                  <div className="text-lg font-black font-mono text-white mt-0.5">{playerInFocus.seasonStats.assists}</div>
                </div>
                <div className="bg-white/5 p-2.5 rounded-xl border border-white/10">
                  <div className="text-xs text-slate-400">Pass Accuracy</div>
                  <div className="text-lg font-black font-mono text-white mt-0.5">{playerInFocus.seasonStats.passAccuracy}%</div>
                </div>
                <div className="bg-white/5 p-2.5 rounded-xl border border-white/10">
                  <div className="text-xs text-slate-400">Rating</div>
                  <div className="text-lg font-black font-mono text-emerald-400 mt-0.5">
                    {playerInFocus.seasonStats.rating ? `${playerInFocus.seasonStats.rating} (Opta)` : 'N/A'}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Features 14 & 15: FORM GUIDE & HEAD-TO-HEAD */}
          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-[#009270]" />
                <span className="text-xs font-black uppercase tracking-wider text-slate-800 font-display">
                  Recent Form Guide (Last 5)
                </span>
              </div>
              <span className="text-[10px] font-mono text-slate-400">Real Provider Match Results</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-slate-700">{match.homeTeam.name}</div>
                <div className="flex items-center gap-1.5">
                  {homeForm.map((f, i) => (
                    <span
                      key={`hf-${i}`}
                      className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs shadow-2xs ${
                        f === 'W' ? 'bg-[#009270] text-white' : f === 'D' ? 'bg-amber-500 text-white' : 'bg-rose-600 text-white'
                      }`}
                      title={`Match result: ${f === 'W' ? 'Win' : f === 'D' ? 'Draw' : 'Loss'}`}
                    >
                      {f}
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-bold text-slate-700">{match.awayTeam.name}</div>
                <div className="flex items-center gap-1.5">
                  {awayForm.map((f, i) => (
                    <span
                      key={`af-${i}`}
                      className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs shadow-2xs ${
                        f === 'W' ? 'bg-[#009270] text-white' : f === 'D' ? 'bg-amber-500 text-white' : 'bg-rose-600 text-white'
                      }`}
                      title={`Match result: ${f === 'W' ? 'Win' : f === 'D' ? 'Draw' : 'Loss'}`}
                    >
                      {f}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Previous Meetings */}
            <div className="pt-3 border-t border-slate-200 space-y-2">
              <div className="text-xs font-bold text-slate-700 uppercase tracking-wider">Previous Meetings</div>
              {h2hMatches.length > 0 ? (
                <div className="space-y-2">
                  {h2hMatches.slice(0, 3).map((hm) => (
                    <div
                      key={`h2h-m-${hm.id}`}
                      onClick={() => navigateTo('match-centre', { matchId: hm.id })}
                      className="p-2.5 rounded-xl bg-white border border-slate-200 hover:border-[#009270] flex items-center justify-between text-xs cursor-pointer transition-colors"
                    >
                      <span className="text-slate-500 font-mono text-[11px]">{hm.date}</span>
                      <span className="font-bold text-slate-900 tabular-nums">
                        {hm.homeTeam.shortName} {hm.score.home ?? '—'} – {hm.score.away ?? '—'} {hm.awayTeam.shortName}
                      </span>
                      <span className="text-slate-400 text-[11px] truncate max-w-[120px]">{hm.competitionName}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-xs text-slate-500 italic">
                  First recorded encounter between these two sides in the current season data feed.
                </div>
              )}
            </div>
          </div>

          {/* Feature 30: FOOTBALL KNOWLEDGE */}
          <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200 text-xs text-blue-950 space-y-1.5">
            <div className="font-black flex items-center gap-1.5 uppercase tracking-wider text-[11px] text-blue-900 font-mono">
              <Info className="w-3.5 h-3.5 text-blue-700" />
              <span>Football Knowledge & Context</span>
            </div>
            <p className="text-blue-900/90 leading-relaxed">
              {match.competitionName} {match.round ? `(${match.round})` : ''} fixture hosted at {match.venue || 'Stadium'} in {match.city || match.homeTeam.country}.
              {match.competitionCategory === 'cup'
                ? ' Single-leg knockout rules apply with extra time and penalty shootouts if level.'
                : ' Standard 3 points awarded for a win and 1 point for a draw in league standings.'}
            </p>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB: MATCH VIDEOS (PART A: 1-8) */}
      {/* ========================================================================= */}
      {activeTab === 'videos' && verifiedVideos.length > 0 && (
        <div className="space-y-4">
          <MatchVideosSection match={match} initialVideos={verifiedVideos} />
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB: HEAD-TO-HEAD & FORM (Features 14 & 15) */}
      {/* ========================================================================= */}
      {activeTab === 'h2h' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs space-y-6">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-black text-slate-900 font-display">Head-to-Head Matrix & Recent Form</h3>
              <p className="text-xs text-slate-500">Historical encounters and last 5 match trajectory</p>
            </div>
          </div>

          {/* Form Guide */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center gap-2">
                <ClubCrest teamId={match.homeTeam.id} name={match.homeTeam.name} code={match.homeTeam.code} crestUrl={match.homeTeam.crestUrl} size="sm" />
                <span className="font-bold text-sm text-slate-900">{match.homeTeam.name}</span>
              </div>
              <div className="text-xs text-slate-500 font-semibold">Last 5 Matches Form:</div>
              <div className="flex items-center gap-2">
                {homeForm.map((f, i) => (
                  <span
                    key={`hf2-${i}`}
                    className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs shadow-xs ${
                      f === 'W' ? 'bg-[#009270] text-white' : f === 'D' ? 'bg-amber-500 text-white' : 'bg-rose-600 text-white'
                    }`}
                  >
                    {f}
                  </span>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center gap-2">
                <ClubCrest teamId={match.awayTeam.id} name={match.awayTeam.name} code={match.awayTeam.code} crestUrl={match.awayTeam.crestUrl} size="sm" />
                <span className="font-bold text-sm text-slate-900">{match.awayTeam.name}</span>
              </div>
              <div className="text-xs text-slate-500 font-semibold">Last 5 Matches Form:</div>
              <div className="flex items-center gap-2">
                {awayForm.map((f, i) => (
                  <span
                    key={`af2-${i}`}
                    className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs shadow-xs ${
                      f === 'W' ? 'bg-[#009270] text-white' : f === 'D' ? 'bg-amber-500 text-white' : 'bg-rose-600 text-white'
                    }`}
                  >
                    {f}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Previous Meetings List */}
          <div className="space-y-3 pt-2">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-800">
              Historical Encounters & Meetings
            </h4>
            {h2hMatches.length > 0 ? (
              <div className="space-y-2">
                {h2hMatches.map((m) => (
                  <div
                    key={`h2h-row-${m.id}`}
                    onClick={() => navigateTo('match-centre', { matchId: m.id })}
                    className="p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center justify-between gap-3 text-xs cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-slate-500">{m.date}</span>
                      <span className="text-slate-400">·</span>
                      <span className="font-bold text-slate-700">{m.competitionName}</span>
                    </div>

                    <div className="tabular-nums font-bold text-sm text-slate-900">
                      {m.homeTeam.shortName} {m.score.home ?? '—'} – {m.score.away ?? '—'} {m.awayTeam.shortName}
                    </div>

                    <span className="text-[#009270] font-bold text-xs">Match Center →</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-2xl border border-slate-200">
                No past clashes recorded between these clubs in the current sports provider schedule.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: KEY EVENTS & MOMENTS */}
      {/* ========================================================================= */}
      {activeTab === 'commentary' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5">
          <h3 className="text-sm font-bold text-[#111827] uppercase tracking-wider">Match Events &amp; Timeline</h3>

          <AudioCommentaryNarrator
            events={activeEvents || []}
            matchTitle={`${match.homeTeam.name} vs ${match.awayTeam.name}`}
            isLive={isLive}
            teamNames={teamNamesList}
          />

          {/* Substitutions Strip */}
          {subEvents.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#64748B] uppercase tracking-wider flex items-center gap-1.5">
                <Repeat className="w-3.5 h-3.5 text-[#008F72]" />
                Substitutions
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {subEvents.map((sub) => (
                  <div key={sub.id} className="p-3 rounded-xl bg-[#F5F7FA] border border-slate-200 flex items-center gap-3 text-xs">
                    <span className="tabular-nums font-bold text-[#006B56] shrink-0">{formatEventMinute(sub)}</span>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-emerald-700 font-semibold shrink-0">IN</span>
                        <span className="font-semibold text-[#111827] truncate">{sub.playerInName || '—'}</span>
                      </div>
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-rose-600 font-semibold shrink-0">OUT</span>
                        <span className="text-[#64748B] truncate">{sub.playerOutName || '—'}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeEvents && activeEvents.length > 0 ? (
            <div className="space-y-2.5">
              {activeEvents.map((ev) => {
                const isExpanded = expandedEventId === ev.id;
                const actor = getEventActorLabel(ev, teamNamesList);
                const badgeLabel =
                  ev.type === 'PENALTY_GOAL'
                    ? 'Penalty'
                    : ev.type === 'OWN_GOAL'
                    ? 'Own Goal'
                    : ev.type === 'DISALLOWED_GOAL'
                    ? 'Disallowed'
                    : ev.type === 'MISSED_PENALTY'
                    ? 'Missed Pen'
                    : ev.type === 'VAR_DECISION'
                    ? 'VAR'
                    : ev.type === 'GOAL'
                    ? 'Goal'
                    : ev.type === 'YELLOW_CARD'
                    ? 'Yellow'
                    : ev.type === 'RED_CARD'
                    ? 'Red'
                    : 'Sub';

                const badgeClass =
                  ev.type === 'GOAL' || ev.type === 'PENALTY_GOAL'
                    ? 'bg-emerald-50 text-[#006B56] border-emerald-200'
                    : ev.type === 'OWN_GOAL' || ev.type === 'RED_CARD' || ev.type === 'DISALLOWED_GOAL'
                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                    : ev.type === 'YELLOW_CARD'
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-slate-100 text-slate-700 border-slate-200';

                return (
                  <div
                    key={ev.id}
                    onClick={() => setExpandedEventId(isExpanded ? null : ev.id)}
                    className={`p-3.5 rounded-xl border transition-colors cursor-pointer ${
                      isExpanded
                        ? 'bg-emerald-50/40 border-[#008F72]'
                        : 'bg-[#F5F7FA] hover:bg-slate-100/80 border-slate-200'
                    }`}
                  >
                    <div className="text-xs flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="tabular-nums font-bold text-xs text-[#006B56] bg-white px-2 py-1 rounded-lg border border-slate-200 shrink-0 min-w-[42px] text-center">
                          {formatEventMinute(ev)}
                        </span>
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-[#111827] truncate">
                            {actor}
                          </div>
                          <div className="text-[#64748B] truncate text-xs">
                            {ev.teamName}
                            {ev.assistPlayerName ? ` · Assist: ${ev.assistPlayerName}` : ''}
                            {ev.type === 'SUBSTITUTION' && ev.playerInName && ev.playerOutName
                              ? ` · On for ${ev.playerOutName}`
                              : ev.detail && ev.type !== 'SUBSTITUTION' && ev.type !== 'YELLOW_CARD' && ev.type !== 'RED_CARD'
                              ? ` · ${ev.detail}`
                              : ''}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${badgeClass}`}>
                          {badgeLabel}
                        </span>
                        <ChevronRight className={`w-3.5 h-3.5 text-slate-400 transition-transform ${isExpanded ? 'rotate-90' : ''}`} />
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="mt-3 pt-3 border-t border-slate-200 text-xs text-slate-700 space-y-2">
                        {ev.description && (
                          <p className="text-xs text-slate-700 leading-relaxed">{ev.description}</p>
                        )}
                        <div className="grid grid-cols-2 gap-2 bg-white p-2.5 rounded-xl border border-slate-200">
                          <div>
                            <span className="text-slate-400 block text-[10px] uppercase font-semibold">Minute</span>
                            <span className="tabular-nums font-bold text-[#111827]">
                              {formatEventMinute(ev)} ({ev.minute <= 45 ? '1st Half' : ev.minute <= 90 ? '2nd Half' : 'Extra Time'})
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 block text-[10px] uppercase font-semibold">Team</span>
                            <span className="font-semibold text-[#111827]">{ev.teamName}</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-8 text-center text-xs text-[#64748B]">
              No match events recorded in the provider feed for this fixture.
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: INTERACTIVE LINEUPS (PITCH & CARDS) */}
      {/* ========================================================================= */}
      {activeTab === 'lineups' && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-black text-slate-900 font-display">Interactive Starting Lineups</h3>
              <p className="text-xs text-slate-500">Tap any player card to flip stats or inspect full profile</p>
            </div>

            {/* Pitch vs Cards View Mode Switcher */}
            <div className="flex items-center rounded-xl bg-slate-100 dark:bg-slate-800 p-1 border border-slate-200 dark:border-slate-700 text-xs">
              <button
                onClick={() => handleSetLineupViewMode('CARDS')}
                className={`px-3 py-1 rounded-lg font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  lineupViewMode === 'CARDS'
                    ? 'bg-white dark:bg-[#0B172A] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Player Cards</span>
              </button>

              <button
                onClick={() => handleSetLineupViewMode('PITCH')}
                className={`px-3 py-1 rounded-lg font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  lineupViewMode === 'PITCH'
                    ? 'bg-white dark:bg-[#0B172A] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Map className="w-3.5 h-3.5" />
                <span>Pitch View</span>
              </button>
            </div>
          </div>

          {activeLineups ? (
            lineupViewMode === 'PITCH' ? (
              <div className="space-y-5">
                <FootballPitch
                  homePlayers={activeLineups.home.startingXI}
                  awayPlayers={activeLineups.away.startingXI}
                  homeFormation={activeLineups.home.formation}
                  awayFormation={activeLineups.away.formation}
                  homeCoach={activeLineups.home.coach}
                  awayCoach={activeLineups.away.coach}
                  homeTeamName={match.homeTeam.shortName || match.homeTeam.name}
                  awayTeamName={match.awayTeam.shortName || match.awayTeam.name}
                  onPlayerClick={(p) => {
                    const isHome = activeLineups.home.startingXI.some(
                      (hp: any) => hp.playerId === p.playerId
                    );
                    setSelectedPlayerForModal({
                      player: p,
                      teamName: isHome ? match.homeTeam.name : match.awayTeam.name,
                    });
                  }}
                />

                {/* Substitutes below pitch view */}
                {(activeLineups.home.bench.length > 0 || activeLineups.away.bench.length > 0) && (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    {activeLineups.home.bench.length > 0 && (
                      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
                        <div className="text-xs font-bold text-[#111827] uppercase tracking-wider">
                          {match.homeTeam.shortName} Substitutes
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {activeLineups.home.bench.map((player: any) => (
                            <PlayerCard
                              key={`phb-${player.playerId}`}
                              player={player}
                              teamName={match.homeTeam.shortName}
                              isStartingXI={false}
                              onCompare={(pid) => setPlayerCompareIds([pid, ''])}
                              onViewProfile={() =>
                                setSelectedPlayerForModal({ player, teamName: match.homeTeam.name })
                              }
                            />
                          ))}
                        </div>
                      </div>
                    )}
                    {activeLineups.away.bench.length > 0 && (
                      <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
                        <div className="text-xs font-bold text-[#111827] uppercase tracking-wider">
                          {match.awayTeam.shortName} Substitutes
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {activeLineups.away.bench.map((player: any) => (
                            <PlayerCard
                              key={`pab-${player.playerId}`}
                              player={player}
                              teamName={match.awayTeam.shortName}
                              isStartingXI={false}
                              onCompare={(pid) => setPlayerCompareIds([pid, ''])}
                              onViewProfile={() =>
                                setSelectedPlayerForModal({ player, teamName: match.awayTeam.name })
                              }
                            />
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Home Lineup */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-xs">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-3 min-w-0">
                      <ClubCrest teamId={match.homeTeam.id} name={match.homeTeam.name} code={match.homeTeam.code} crestUrl={match.homeTeam.crestUrl} size="sm" />
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-[#111827] truncate">{match.homeTeam.name}</div>
                        {(activeLineups.home.formation || activeLineups.home.coach) && (
                          <div className="text-xs text-[#64748B] tabular-nums">
                            {[
                              activeLineups.home.formation && activeLineups.home.formation !== '—'
                                ? `Formation: ${activeLineups.home.formation}`
                                : null,
                              activeLineups.home.coach && !/^(manager|head coach)$/i.test(activeLineups.home.coach)
                                ? `Coach: ${activeLineups.home.coach}`
                                : null,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {activeLineups.home.startingXI.map((player: any) => (
                      <PlayerCard
                        key={`h-${player.playerId}`}
                        player={player}
                        teamName={match.homeTeam.shortName}
                        isStartingXI={true}
                        onCompare={(pid) => setPlayerCompareIds([pid, ''])}
                        onViewProfile={() =>
                          setSelectedPlayerForModal({ player, teamName: match.homeTeam.name })
                        }
                      />
                    ))}
                  </div>

                  {/* Substitutes */}
                  {activeLineups.home.bench.length > 0 && (
                    <div className="pt-4 border-t border-slate-100 space-y-2">
                      <div className="text-xs font-bold text-[#64748B] uppercase tracking-wider">Substitutes</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {activeLineups.home.bench.map((player: any) => (
                          <PlayerCard
                            key={`hb-${player.playerId}`}
                            player={player}
                            teamName={match.homeTeam.shortName}
                            isStartingXI={false}
                            onCompare={(pid) => setPlayerCompareIds([pid, ''])}
                            onViewProfile={() =>
                              setSelectedPlayerForModal({ player, teamName: match.homeTeam.name })
                            }
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Away Lineup */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4 shadow-xs">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-3 min-w-0">
                      <ClubCrest teamId={match.awayTeam.id} name={match.awayTeam.name} code={match.awayTeam.code} crestUrl={match.awayTeam.crestUrl} size="sm" />
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-[#111827] truncate">{match.awayTeam.name}</div>
                        {(activeLineups.away.formation || activeLineups.away.coach) && (
                          <div className="text-xs text-[#64748B] tabular-nums">
                            {[
                              activeLineups.away.formation && activeLineups.away.formation !== '—'
                                ? `Formation: ${activeLineups.away.formation}`
                                : null,
                              activeLineups.away.coach && !/^(manager|head coach)$/i.test(activeLineups.away.coach)
                                ? `Coach: ${activeLineups.away.coach}`
                                : null,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {activeLineups.away.startingXI.map((player: any) => (
                      <PlayerCard
                        key={`a-${player.playerId}`}
                        player={player}
                        teamName={match.awayTeam.shortName}
                        isStartingXI={true}
                        onCompare={(pid) => setPlayerCompareIds([pid, ''])}
                        onViewProfile={() =>
                          setSelectedPlayerForModal({ player, teamName: match.awayTeam.name })
                        }
                      />
                    ))}
                  </div>

                  {/* Substitutes */}
                  {activeLineups.away.bench.length > 0 && (
                    <div className="pt-4 border-t border-slate-100 space-y-2">
                      <div className="text-xs font-bold text-[#64748B] uppercase tracking-wider">Substitutes</div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {activeLineups.away.bench.map((player: any) => (
                          <PlayerCard
                            key={`ab-${player.playerId}`}
                            player={player}
                            teamName={match.awayTeam.shortName}
                            isStartingXI={false}
                            onCompare={(pid) => setPlayerCompareIds([pid, ''])}
                            onViewProfile={() =>
                              setSelectedPlayerForModal({ player, teamName: match.awayTeam.name })
                            }
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )
          ) : (
            <div className="p-8 text-center text-xs text-slate-500 bg-white rounded-3xl border border-slate-200">
              Official confirmed lineups are published 60 minutes prior to kickoff. Check back closer to match time.
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: STATISTICS */}
      {/* ========================================================================= */}
      {activeTab === 'stats' && (
        <div className="space-y-6">
          {/* Dedicated Goal Stats & Goalscorers Section */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div>
                  <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider font-display">
                    Goal Statistics & Goalscorers
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Official goalscorers, scoring minutes, and penalty breakdowns
                  </p>
                </div>
              </div>
              <span className="text-[11px] tabular-nums text-[#00745A] bg-emerald-50 px-2.5 py-0.5 rounded font-bold">
                {match.score.home ?? '—'} – {match.score.away ?? '—'}
              </span>
            </div>

            {/* Goalscorers Grid: Home Team vs Away Team */}
            {goalEvents.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Home Team Goals & Scorers */}
                <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
                    <div className="flex items-center gap-2 min-w-0">
                      <ClubCrest
                        teamId={match.homeTeam.id}
                        name={match.homeTeam.name}
                        code={match.homeTeam.code}
                        country={match.homeTeam.country}
                        crestUrl={match.homeTeam.crestUrl}
                        size="xs"
                      />
                      <span className="text-xs font-black text-slate-900 truncate">
                        {match.homeTeam.name}
                      </span>
                    </div>
                    <span className="tabular-nums text-xs font-bold px-2 py-0.5 rounded bg-white border border-slate-200 text-[#111827]">
                      {goalEvents.filter(isGoalForHome).length} {goalEvents.filter(isGoalForHome).length === 1 ? 'Goal' : 'Goals'}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {goalEvents.filter(isGoalForHome).length > 0 ? (
                      goalEvents
                        .filter(isGoalForHome)
                        .map((g, idx) => {
                          const actor = getEventActorLabel(g, teamNamesList);
                          return (
                            <div
                              key={`hg-${g.id || idx}`}
                              onClick={() => {
                                if (g.playerId) {
                                  navigateTo('player-detail', { playerId: g.playerId });
                                }
                              }}
                              className={`p-2.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-3 hover:border-[#008F72] transition-colors ${
                                g.playerId ? 'cursor-pointer' : ''
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <PlayerAvatar id={g.playerId} name={actor} size="sm" rounded="full" />
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-[#111827] truncate">
                                    {actor}
                                    {formatGoalTag(g)}
                                  </div>
                                  <div className="text-[11px] text-[#64748B] truncate">
                                    {g.type === 'PENALTY_GOAL'
                                      ? 'Penalty'
                                      : g.type === 'OWN_GOAL'
                                      ? 'Own Goal'
                                      : g.assistPlayerName
                                      ? `Assist: ${g.assistPlayerName}`
                                      : g.detail || 'Goal'}
                                  </div>
                                </div>
                              </div>
                              <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-[#006B56] tabular-nums text-xs font-bold shrink-0">
                                {formatEventMinute(g)}
                              </span>
                            </div>
                          );
                        })
                    ) : (
                      <div className="py-4 text-center text-xs text-slate-400">
                        No goals scored by {match.homeTeam.shortName}
                      </div>
                    )}
                  </div>
                </div>

                {/* Away Team Goals & Scorers */}
                <div className="p-4 rounded-2xl bg-[#F5F7FA] border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200">
                    <div className="flex items-center gap-2 min-w-0">
                      <ClubCrest
                        teamId={match.awayTeam.id}
                        name={match.awayTeam.name}
                        code={match.awayTeam.code}
                        country={match.awayTeam.country}
                        crestUrl={match.awayTeam.crestUrl}
                        size="xs"
                      />
                      <span className="text-xs font-bold text-[#111827] truncate">
                        {match.awayTeam.name}
                      </span>
                    </div>
                    <span className="tabular-nums text-xs font-bold px-2 py-0.5 rounded bg-white border border-slate-200 text-[#111827]">
                      {goalEvents.filter((g) => !isGoalForHome(g)).length} {goalEvents.filter((g) => !isGoalForHome(g)).length === 1 ? 'Goal' : 'Goals'}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {goalEvents.filter((g) => !isGoalForHome(g)).length > 0 ? (
                      goalEvents
                        .filter((g) => !isGoalForHome(g))
                        .map((g, idx) => {
                          const actor = getEventActorLabel(g, teamNamesList);
                          return (
                            <div
                              key={`ag-${g.id || idx}`}
                              onClick={() => {
                                if (g.playerId) {
                                  navigateTo('player-detail', { playerId: g.playerId });
                                }
                              }}
                              className={`p-2.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-3 hover:border-[#008F72] transition-colors ${
                                g.playerId ? 'cursor-pointer' : ''
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <PlayerAvatar id={g.playerId} name={actor} size="sm" rounded="full" />
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-[#111827] truncate">
                                    {actor}
                                    {formatGoalTag(g)}
                                  </div>
                                  <div className="text-[11px] text-[#64748B] truncate">
                                    {g.type === 'PENALTY_GOAL'
                                      ? 'Penalty'
                                      : g.type === 'OWN_GOAL'
                                      ? 'Own Goal'
                                      : g.assistPlayerName
                                      ? `Assist: ${g.assistPlayerName}`
                                      : g.detail || 'Goal'}
                                  </div>
                                </div>
                              </div>
                              <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-[#006B56] tabular-nums text-xs font-bold shrink-0">
                                {formatEventMinute(g)}
                              </span>
                            </div>
                          );
                        })
                    ) : (
                      <div className="py-4 text-center text-xs text-slate-400">
                        No goals scored by {match.awayTeam.shortName}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ) : isLive || match.status === 'FINISHED' ? (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-600">
                {match.score.home === 0 && match.score.away === 0
                  ? 'No goals recorded in this match.'
                  : 'Data unavailable — goal event details were not supplied by the provider.'}
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-600">
                Goal statistics and goalscorer details will appear when reported by the provider.
              </div>
            )}
          </div>

          {/* Full Match Statistics Matrix */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-sm font-bold text-[#111827] uppercase tracking-wider">
                Team Performance Statistics
              </h3>
            </div>
            {activeStats ? (
              <div className="space-y-1">
                {match.score.home !== null && match.score.away !== null &&
                  statBar('Goals Scored', [match.score.home, match.score.away])}
                {statBar('Possession', Array.isArray(activeStats.possession) ? activeStats.possession : null, true)}
                {statBar('Shots on Target', Array.isArray(activeStats.shotsOnTarget) ? activeStats.shotsOnTarget : null)}
                {statBar('Total Shots', Array.isArray(activeStats.shotsTotal) ? activeStats.shotsTotal : null)}
                {statBar('Corner Kicks', Array.isArray(activeStats.corners) ? activeStats.corners : null)}
                {statBar('Fouls Committed', Array.isArray(activeStats.fouls) ? activeStats.fouls : null)}
                {statBar('Yellow Cards', Array.isArray(activeStats.yellowCards) ? activeStats.yellowCards : null)}
                {Array.isArray(activeStats.redCards) && (activeStats.redCards[0] > 0 || activeStats.redCards[1] > 0) &&
                  statBar('Red Cards', activeStats.redCards)}
                {statBar('Offsides', Array.isArray(activeStats.offsides) ? activeStats.offsides : null)}
                {statBar('Goalkeeper Saves', Array.isArray(activeStats.saves) ? activeStats.saves : null)}
              </div>
            ) : (
              <div className="p-8 text-center text-xs text-slate-600 bg-slate-50 rounded-xl border border-slate-200">
                Data unavailable
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 5: TACTICS */}
      {/* ========================================================================= */}
      {activeTab === 'tactics' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center shadow-xs space-y-2">
          <Sliders className="w-8 h-8 text-[#009270] mx-auto opacity-70" />
          <div className="text-sm font-bold text-slate-800">Tactical Pitch Analysis</div>
          <p className="text-xs text-slate-600 max-w-md mx-auto">
            Data unavailable for this fixture.
          </p>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODALS */}
      {/* ========================================================================= */}
      {/* Player Modal */}
      <PlayerModal
        player={selectedPlayerForModal?.player || null}
        teamName={selectedPlayerForModal?.teamName}
        isOpen={Boolean(selectedPlayerForModal)}
        onClose={() => setSelectedPlayerForModal(null)}
        onCompare={(pid) => setPlayerCompareIds([pid, ''])}
      />

      {/* Player Head-to-Head Comparison Modal */}
      {playerCompareIds && (
        <PlayerComparisonModal
          initialPlayerIdA={playerCompareIds[0]}
          initialPlayerIdB={playerCompareIds[1]}
          isOpen={true}
          onClose={() => setPlayerCompareIds(null)}
        />
      )}

      {/* Match Comparison Modal */}
      {compareModalOpen && (
        <Suspense fallback={null}>
          <MatchComparisonModal
            initialMatchIdA={match.id}
            isOpen={compareModalOpen}
            onClose={() => setCompareModalOpen(false)}
          />
        </Suspense>
      )}

      {/* Ticket Modal */}
      {ticketModalOpen && (
        <Suspense fallback={null}>
          <TicketModal
            match={match}
            isOpen={ticketModalOpen}
            onClose={() => setTicketModalOpen(false)}
          />
        </Suspense>
      )}

      {/* Match Share Modal (Feature 28 — lazy loaded with QR & Graphics Engine) */}
      {shareModalOpen && (
        <Suspense fallback={null}>
          <MatchShareModal
            match={match}
            isOpen={shareModalOpen}
            onClose={() => setShareModalOpen(false)}
          />
        </Suspense>
      )}

      {/* Live AI Commentary & Live Chat Preview Modal */}
      <ComingSoonModal
        isOpen={Boolean(comingSoonFeature)}
        onClose={() => setComingSoonFeature(null)}
        featureType={comingSoonFeature || 'ai-commentary'}
        matchTitle={`${match.homeTeam.name} vs ${match.awayTeam.name}`}
      />
    </div>
  );
};

export const MatchCentre: React.FC<{ matchId?: string | null; match?: Match }> = ({
  matchId,
  match: initialMatch,
}) => {
  const { navigateTo } = useApp();
  const [resolvedMatch, setResolvedMatch] = useState<Match | null>(() => {
    if (initialMatch) return initialMatch;
    if (matchId) return footballApi.getMatchById(matchId) || null;
    return null;
  });
  const [isLoading, setIsLoading] = useState<boolean>(() => !resolvedMatch && Boolean(matchId));
  const [hasAttemptedFetch, setHasAttemptedFetch] = useState<boolean>(false);

  useEffect(() => {
    if (initialMatch) {
      setResolvedMatch(initialMatch);
      setIsLoading(false);
      return;
    }

    if (!matchId) {
      // If no matchId specified, check if there are any cached matches
      const fallback = footballApi.getAllMatches()[0] || null;
      setResolvedMatch(fallback);
      setIsLoading(false);
      return;
    }

    const cached = footballApi.getMatchById(matchId);
    if (cached) {
      setResolvedMatch(cached);
      setIsLoading(false);
      return;
    }

    // Match not found in local memory, asynchronously fetch the specific match from backend
    setIsLoading(true);
    let isMounted = true;

    footballApi
      .fetchMatchById(matchId)
      .then((fetched) => {
        if (isMounted) {
          if (fetched) {
            setResolvedMatch(fetched);
          }
          setIsLoading(false);
          setHasAttemptedFetch(true);
        }
      })
      .catch((err) => {
        console.error('Failed to load match by ID:', err);
        if (isMounted) {
          setIsLoading(false);
          setHasAttemptedFetch(true);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [matchId, initialMatch]);

  if (isLoading) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto py-6 animate-pulse">
        {/* Skeleton Top Bar */}
        <div className="h-6 w-48 bg-slate-200 rounded-md" />

        {/* Skeleton Header Card */}
        <div className="rounded-3xl bg-white border border-slate-200 p-8 shadow-sm space-y-6">
          <div className="flex items-center justify-between">
            <div className="h-5 w-32 bg-slate-200 rounded-full" />
            <div className="h-5 w-24 bg-slate-200 rounded-full" />
          </div>

          <div className="grid grid-cols-3 items-center gap-4 py-6">
            <div className="flex flex-col items-center space-y-3">
              <div className="w-16 h-16 rounded-full bg-slate-200" />
              <div className="h-4 w-28 bg-slate-200 rounded" />
            </div>
            <div className="flex flex-col items-center space-y-2">
              <div className="h-8 w-16 bg-slate-200 rounded" />
              <div className="h-3 w-20 bg-slate-200 rounded" />
            </div>
            <div className="flex flex-col items-center space-y-3">
              <div className="w-16 h-16 rounded-full bg-slate-200" />
              <div className="h-4 w-28 bg-slate-200 rounded" />
            </div>
          </div>
        </div>

        {/* Skeleton Tabs & Content */}
        <div className="h-12 bg-white rounded-2xl border border-slate-200" />
        <div className="h-64 bg-white rounded-2xl border border-slate-200" />
      </div>
    );
  }

  if (!resolvedMatch) {
    return (
      <div className="max-w-2xl mx-auto my-12 p-8 bg-white rounded-3xl border border-slate-200 text-center space-y-5 shadow-sm">
        <div className="w-16 h-16 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center mx-auto border border-slate-200">
          <Info className="w-7 h-7" />
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-black text-slate-900 font-display">
            Match Details Not Found
          </h2>
          <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
            {matchId
              ? `We couldn't locate match #${matchId} in the live provider feed. The match may have ended or the fixture data is currently being updated.`
              : 'No match was selected. Please choose a match from the fixtures list.'}
          </p>
        </div>

        <div className="pt-2 flex flex-wrap justify-center gap-3">
          <button
            onClick={() => navigateTo('matches')}
            className="px-6 py-2.5 rounded-xl bg-[#009270] hover:bg-[#028060] text-white text-xs font-black shadow-md transition-all active:scale-95"
          >
            Browse All Matches
          </button>
          <button
            onClick={() => navigateTo('home')}
            className="px-6 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all"
          >
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  return <MatchCentreContent match={resolvedMatch} />;
};
