/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz Match Share Card Modal
 * Generates a downloadable emerald-and-obsidian PNG matchday graphic,
 * clean shareable deep links (/match/:id), and formatted scorecard summaries.
 */

import React, { useState } from 'react';
import {
  Share2,
  Copy,
  Check,
  X,
  Download,
  Link2,
} from 'lucide-react';
import { Match } from '../../types/football';
import { ClubCrest } from '../common/ClubCrest';
import { generateMatchShareText, getMatchMood } from '../../utils/footballUtils';
import { useApp } from '../../context/AppContext';

interface MatchShareModalProps {
  match: Match | null;
  isOpen: boolean;
  onClose: () => void;
}

function getDirectMatchUrl(matchId: string): string {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://footbuzz.in';
  return `${origin}/match/${encodeURIComponent(matchId)}`;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 2);
}

async function generateMatchdayPngDataUrl(match: Match): Promise<string> {
  const width = 1200;
  const height = 675;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }

  // Stadium emerald-to-obsidian background
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#040B14');
  bg.addColorStop(0.55, '#07221B');
  bg.addColorStop(1, '#006B56');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle pitch line geometry
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 3;
  ctx.strokeRect(44, 44, width - 88, height - 88);
  ctx.beginPath();
  ctx.moveTo(width / 2, 44);
  ctx.lineTo(width / 2, height - 44);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(width / 2, height / 2, 118, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Top glow strip
  const glow = ctx.createLinearGradient(44, 0, width - 44, 0);
  glow.addColorStop(0, 'rgba(0, 146, 112, 0)');
  glow.addColorStop(0.5, 'rgba(52, 211, 153, 0.75)');
  glow.addColorStop(1, 'rgba(0, 146, 112, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(44, 44, width - 88, 5);

  // Header competition pill
  const compText = (match.competitionName || 'FOOTBALL MATCHDAY').toUpperCase();
  ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
  const pillWidth = Math.min(width - 200, Math.max(240, ctx.measureText(compText).width + 56));
  ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect((width - pillWidth) / 2, 82, pillWidth, 48, 24);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#A7F3D0';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(compText, width / 2, 106, pillWidth - 28);

  // Status badge
  const isFinished = match.status === 'FINISHED';
  const isLive = match.status === 'LIVE' || match.status === 'HT' || match.status === 'ET';
  const statusLabel =
    match.status === 'LIVE'
      ? `LIVE • ${match.minute ? `${match.minute}'` : 'IN PLAY'}`
      : match.status === 'HT'
      ? 'HALF TIME'
      : match.status === 'ET'
      ? 'EXTRA TIME'
      : isFinished
      ? 'FULL TIME'
      : match.status === 'POSTPONED'
      ? 'POSTPONED'
      : match.status === 'CANCELLED'
      ? 'CANCELLED'
      : `${match.date}${match.time ? ` • ${match.time}` : ''}`;

  ctx.font = 'bold 22px ui-monospace, SFMono-Regular, monospace';
  ctx.fillStyle = isLive ? '#FDA4AF' : isFinished ? '#6EE7B7' : '#FCD34D';
  ctx.fillText(statusLabel, width / 2, 174);

  // Team crest badges (code monogram circles — guaranteed CORS-safe export!)
  const drawBadge = (cx: number, cy: number, code: string, color?: string) => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 74, 0, Math.PI * 2);
    ctx.fillStyle = color && /^#[0-9a-f]{3,8}$/i.test(color) ? color : '#0F172A';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '900 42px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((code || 'FC').slice(0, 3).toUpperCase(), cx, cy + 2);
    ctx.restore();
  };

  const getTeamColor = (team: Match['homeTeam'], fallback: string): string => {
    const maybe = (team as { color?: string; primaryColor?: string }).primaryColor || (team as { color?: string }).color;
    return maybe && /^#[0-9a-f]{3,8}$/i.test(maybe) ? maybe : fallback;
  };

  drawBadge(270, 316, match.homeTeam.code || match.homeTeam.shortName || 'HOM', getTeamColor(match.homeTeam, '#006B56'));
  drawBadge(width - 270, 316, match.awayTeam.code || match.awayTeam.shortName || 'AWY', getTeamColor(match.awayTeam, '#0F172A'));

  // Center Score or VS
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if ((isLive || isFinished) && match.score.home !== null && match.score.away !== null) {
    ctx.font = '900 108px ui-monospace, SFMono-Regular, monospace';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(`${match.score.home} – ${match.score.away}`, width / 2, 322);
  } else {
    ctx.font = '900 72px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = '#FCD34D';
    ctx.fillText('VS', width / 2, 318);
  }

  // Team names
  ctx.font = '900 32px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  const homeLines = wrapCanvasText(ctx, match.homeTeam.name, 340);
  const awayLines = wrapCanvasText(ctx, match.awayTeam.name, 340);
  homeLines.forEach((l, i) => ctx.fillText(l, 270, 434 + i * 38));
  awayLines.forEach((l, i) => ctx.fillText(l, width - 270, 434 + i * 38));

  // Optional goalscorers strip (strictly real events if present)
  const goals = (match.events || [])
    .filter((e) => e.type === 'GOAL' || e.type === 'PENALTY_GOAL' || e.type === 'OWN_GOAL')
    .slice(0, 4);
  if (goals.length > 0) {
    const goalText = goals
      .map((g) => `${g.playerName || 'Goal'} ${g.minute}'${g.type === 'PENALTY_GOAL' ? ' (P)' : g.type === 'OWN_GOAL' ? ' (OG)' : ''}`)
      .join('   •   ');
    ctx.font = '600 18px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = 'rgba(209, 250, 229, 0.9)';
    ctx.fillText(goalText, width / 2, 534, width - 160);
  }

  // Footer divider & branding
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(84, 578);
  ctx.lineTo(width - 84, 578);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = '600 20px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#CBD5E1';
  const venueLabel = match.venue && match.venue !== 'Stadium' ? match.venue : match.date;
  ctx.fillText(venueLabel, 84, 608, 600);

  ctx.textAlign = 'right';
  ctx.font = '900 26px system-ui, -apple-system, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('footbuzz.in', width - 84, 606);

  return canvas.toDataURL('image/png');
}

export const MatchShareModal: React.FC<MatchShareModalProps> = ({ match, isOpen, onClose }) => {
  const { addToast } = useApp();
  const [copiedText, setCopiedText] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  if (!isOpen || !match) return null;

  const mood = getMatchMood(match);
  const isFinished = match.status === 'FINISHED';
  const isLive = match.status === 'LIVE' || match.status === 'HT' || match.status === 'ET';
  const directUrl = getDirectMatchUrl(match.id);
  const shareText = `${generateMatchShareText(match)}\n${directUrl}`;

  const handleCopyText = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(shareText);
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2000);
      addToast('Copied to Clipboard', 'Match scorecard summary copied.', 'SUCCESS');
    }
  };

  const handleCopyLink = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(directUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
      addToast('Direct Link Copied', 'Clean shareable match link copied.', 'SUCCESS');
    }
  };

  const handleDownloadPng = async () => {
    setIsDownloading(true);
    try {
      const dataUrl = await generateMatchdayPngDataUrl(match);
      const a = document.createElement('a');
      const slug = `${match.homeTeam.code || 'home'}-vs-${match.awayTeam.code || 'away'}`
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-');
      a.href = dataUrl;
      a.download = `footbuzz-${slug}-${match.date}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      addToast('Matchday Card Saved', 'High-resolution PNG card downloaded.', 'SUCCESS');
    } catch {
      addToast('Download Unavailable', 'Could not generate image in this browser.', 'ALERT');
    } finally {
      setIsDownloading(false);
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `${match.homeTeam.name} vs ${match.awayTeam.name} — FootBuzz`,
          text: shareText,
          url: directUrl,
        });
      } catch {
        handleCopyLink();
      }
    } else {
      handleCopyText();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md rounded-3xl bg-white dark:bg-[#0B172A] border border-slate-200 dark:border-slate-700/80 shadow-2xl text-slate-900 dark:text-slate-100 overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-950 via-[#0a231b] to-[#009270] text-white p-5 relative shrink-0">
          <button
            onClick={onClose}
            aria-label="Close share modal"
            className="absolute top-4 right-4 p-2 rounded-full bg-black/20 hover:bg-black/40 text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-white text-xs font-mono font-bold tracking-wide">
            <Share2 className="w-3.5 h-3.5 text-emerald-300" />
            <span>SHARE MATCH SCORECARD</span>
          </div>

          <h2 className="text-xl font-black font-display mt-2 text-white">
            Share Match Card
          </h2>
          <p className="text-xs text-emerald-100/90 mt-0.5">
            Download a crisp PNG matchday graphic or copy the direct link.
          </p>
        </div>

        {/* Card Preview */}
        <div className="p-5 space-y-4">
          <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-[#04281f] text-white border border-emerald-500/30 shadow-lg space-y-4">
            {/* Top Bar */}
            <div className="flex items-center justify-between gap-2 text-xs pb-3 border-b border-white/10">
              <span className="font-bold text-emerald-300 truncate max-w-[200px]">
                {match.competitionName}
              </span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border shrink-0 ${mood.badgeStyle}`}>
                {mood.emoji} {mood.label}
              </span>
            </div>

            {/* Score Showcase */}
            <div className="grid grid-cols-3 items-center gap-3 text-center">
              <div className="space-y-2 flex flex-col items-center min-w-0">
                <ClubCrest name={match.homeTeam.name} code={match.homeTeam.code} crestUrl={match.homeTeam.crestUrl} size="lg" />
                <span className="font-bold text-xs sm:text-sm text-white truncate max-w-full">
                  {match.homeTeam.name}
                </span>
              </div>

              <div className="space-y-1">
                {(isLive || isFinished) && match.score.home !== null && match.score.away !== null ? (
                  <div className="text-2xl sm:text-3xl font-black font-mono tracking-tight text-white">
                    {match.score.home} – {match.score.away}
                  </div>
                ) : (
                  <div className="text-lg font-black font-mono text-amber-300">
                    {match.time || 'TBD'}
                  </div>
                )}
                <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-400 font-bold">
                  {match.status === 'LIVE'
                    ? `LIVE ${match.minute ? `${match.minute}'` : ''}`
                    : match.status === 'HT'
                    ? 'HALFTIME'
                    : match.status === 'FINISHED'
                    ? 'FULL TIME'
                    : match.date}
                </div>
              </div>

              <div className="space-y-2 flex flex-col items-center min-w-0">
                <ClubCrest name={match.awayTeam.name} code={match.awayTeam.code} crestUrl={match.awayTeam.crestUrl} size="lg" />
                <span className="font-bold text-xs sm:text-sm text-white truncate max-w-full">
                  {match.awayTeam.name}
                </span>
              </div>
            </div>

            {/* Bottom Venue & Branding */}
            <div className="flex items-center justify-between text-[11px] text-slate-400 pt-3 border-t border-white/10">
              <span className="truncate max-w-[180px]">{match.venue && match.venue !== 'Stadium' ? match.venue : match.date}</span>
              <span className="font-display font-black text-white text-xs">
                foot<span className="text-emerald-400">buzz</span>.in
              </span>
            </div>
          </div>

          {/* Direct Link Row */}
          <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700/80">
            <Link2 className="w-4 h-4 text-[#009270] dark:text-emerald-400 shrink-0 ml-1" />
            <span className="text-[11px] font-mono text-slate-600 dark:text-slate-300 truncate flex-1">
              /match/{match.id}
            </span>
            <button
              onClick={handleCopyLink}
              className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:border-[#009270] transition-colors shrink-0 flex items-center gap-1"
            >
              {copiedLink ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
              <span>{copiedLink ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          {/* Download PNG primary */}
          <button
            onClick={handleDownloadPng}
            disabled={isDownloading}
            className="w-full py-2.5 rounded-xl bg-[#009270] hover:bg-[#028060] disabled:opacity-60 text-white text-xs font-black transition-all shadow-xs flex items-center justify-center gap-2"
          >
            <Download className="w-4 h-4" />
            <span>{isDownloading ? 'Generating Card...' : 'Download Matchday PNG (1200×675)'}</span>
          </button>

          {/* Secondary actions */}
          <div className="flex items-center gap-3">
            <button
              onClick={handleCopyText}
              className="flex-1 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold transition-colors flex items-center justify-center gap-2 border border-slate-200 dark:border-slate-700"
            >
              {copiedText ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
              <span>{copiedText ? 'Copied!' : 'Copy Summary'}</span>
            </button>

            <button
              onClick={handleNativeShare}
              className="flex-1 py-2.5 rounded-xl bg-slate-900 dark:bg-emerald-950 hover:bg-slate-800 dark:hover:bg-emerald-900 text-white dark:text-emerald-200 text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-2 border border-slate-800 dark:border-emerald-700/60"
            >
              <Share2 className="w-4 h-4" />
              <span>Share</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
