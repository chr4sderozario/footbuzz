/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Deterministic Server/Node & Preview SVG Social Graphics Renderer
 * Generates exact native-resolution SVG match cards matching the Canvas 2D engine.
 * Used for:
 *   - Open Graph link previews (/api/og/match/:slug.svg)
 *   - Deterministic high-resolution sample generation & automated visual verification
 */

import type { Match } from '../types/football.js';
import {
  buildGraphicModel,
  SOCIAL_FORMATS,
  type SocialFormatKey,
} from './socialGraphicsShared.js';

function escXml(s: string): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapLines(text: string, maxChars: number, maxLines = 2): string[] {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (test.length > maxChars && cur) {
      lines.push(cur);
      cur = w;
      if (lines.length === maxLines - 1) break;
    } else {
      cur = test;
    }
  }
  const consumed = lines.join(' ').split(/\s+/).filter(Boolean).length;
  const remainder = words.slice(consumed).join(' ');
  if (remainder) {
    lines.push(
      remainder.length > maxChars + 2
        ? `${remainder.slice(0, Math.max(4, maxChars - 1)).trim()}…`
        : remainder
    );
  }
  return lines.slice(0, maxLines);
}

export interface RenderSvgOptions {
  format?: SocialFormatKey;
  canonicalUrl?: string;
  homeCrestHref?: string;
  awayCrestHref?: string;
  compLogoHref?: string;
  qrSvgMarkup?: string; // inner SVG elements in a 100x100 viewBox
}

export function renderMatchGraphicSvg(match: Match, opts: RenderSvgOptions = {}): string {
  const formatKey: SocialFormatKey = opts.format || 'ultra-portrait';
  const spec = SOCIAL_FORMATS[formatKey];
  const model = buildGraphicModel(match, opts.canonicalUrl);
  const W = spec.width;
  const H = spec.height;
  const isWide = W > H;
  const isSquare = W === H;
  const isOg = formatKey === 'og';
  const t = model.template;

  // Layout scale relative to base dimension
  const pad = Math.round(Math.min(W, H) * (isOg ? 0.055 : 0.062));
  const innerW = W - pad * 2;
  const cx = W / 2;

  const homeCrest = opts.homeCrestHref ?? model.homeCrestUrl;
  const awayCrest = opts.awayCrestHref ?? model.awayCrestUrl;
  const compLogo = opts.compLogoHref ?? model.competitionLogoUrl;

  // Honest FootBuzz-branded shield fallback (NOT a generic circle!)
  const renderCrest = (
    x: number,
    y: number,
    size: number,
    url: string | undefined,
    teamName: string,
    accent: string,
    isWinner: boolean,
    isDarkCrest = false
  ) => {
    const usePearl = Boolean(url && isDarkCrest);
    const drawSz = usePearl ? Math.round(size * 0.84) : size;
    const r = drawSz / 2;
    const frameR = Math.round(size * 0.62);
    const frameGlow = isWinner
      ? `<circle cx="${x}" cy="${y}" r="${frameR + 14}" fill="none" stroke="${t.accentPrimary}" stroke-opacity="0.62" stroke-width="${Math.max(3, Math.round(size * 0.018))}" />`
      : '';
    const bgPlate = `<circle cx="${x}" cy="${y}" r="${frameR}" fill="${usePearl ? '#F1F5F9' : '#0B1622'}" fill-opacity="${usePearl ? 0.94 : 0.76}" stroke="${isWinner ? t.accentPrimary : accent}" stroke-opacity="${isWinner ? 0.95 : 0.48}" stroke-width="${Math.max(2, Math.round(size * 0.014))}" />`;

    if (url) {
      return `${frameGlow}${bgPlate}<image href="${escXml(url)}" x="${x - r}" y="${y - r}" width="${drawSz}" height="${drawSz}" preserveAspectRatio="xMidYMid meet" />`;
    }

    // Minimalist geometric crest shield fallback with club initial (honest brand placeholder)
    const initial = (teamName || 'F').trim().charAt(0).toUpperCase();
    const sw = size * 0.66;
    const sh = size * 0.78;
    const sx = x - sw / 2;
    const sy = y - sh / 2;
    const shieldPath = `M ${sx} ${sy + sh * 0.14} Q ${x} ${sy} ${sx + sw} ${sy + sh * 0.14} L ${sx + sw} ${sy + sh * 0.56} Q ${sx + sw} ${sy + sh * 0.84} ${x} ${sy + sh} Q ${sx} ${sy + sh * 0.84} ${sx} ${sy + sh * 0.56} Z`;
    return `${frameGlow}${bgPlate}
      <path d="${shieldPath}" fill="#0E1E2B" stroke="${accent}" stroke-width="${Math.max(3, Math.round(size * 0.02))}" />
      <path d="M ${sx + sw * 0.18} ${sy + sh * 0.24} L ${sx + sw * 0.82} ${sy + sh * 0.24}" stroke="#10B981" stroke-width="${Math.max(2, Math.round(size * 0.014))}" stroke-opacity="0.8" />
      <text x="${x}" y="${y + size * 0.15}" text-anchor="middle" font-family="Inter, Liberation Sans, Arial, sans-serif" font-weight="800" font-size="${Math.round(size * 0.36)}" fill="#F8FAFC">${escXml(initial)}</text>`;
  };

  // FootBuzz geometric emblem (vector-sharp at every size)
  const renderLogoMark = (x: number, y: number, sz: number) => {
    const r = Math.round(sz * 0.24);
    return `
      <rect x="${x}" y="${y}" width="${sz}" height="${sz}" rx="${r}" fill="#009270" />
      <rect x="${x + sz * 0.12}" y="${y + sz * 0.12}" width="${sz * 0.76}" height="${sz * 0.76}" rx="${r * 0.6}" fill="none" stroke="#A7F3D0" stroke-opacity="0.45" stroke-width="${Math.max(1.5, sz * 0.03)}" />
      <text x="${x + sz / 2}" y="${y + sz * 0.67}" text-anchor="middle" font-family="Inter, Liberation Sans, Arial, sans-serif" font-weight="900" font-size="${Math.round(sz * 0.48)}" fill="#FFFFFF">FB</text>
    `;
  };

  // Compute section positions for Portrait / Story / Square vs Wide / OG
  const headerY = pad;
  const logoSz = Math.round(isOg ? 44 : isWide ? 82 : Math.min(W, H) * 0.04);
  const compNameUpper = (match.competitionName || 'FOOTBALL MATCHDAY').toUpperCase();

  const crestSize = isOg
    ? 124
    : isWide
    ? 340
    : isSquare
    ? 290
    : formatKey === 'story'
    ? 340
    : Math.round(W * 0.135);

  const scoreY = isOg
    ? Math.round(H * 0.56)
    : isWide
    ? Math.round(H * 0.50)
    : isSquare
    ? Math.round(H * 0.44)
    : formatKey === 'story'
    ? Math.round(H * 0.37)
    : Math.round(H * 0.40);

  const homeX = isWide || isOg ? Math.round(W * 0.24) : Math.round(W * 0.23);
  const awayX = isWide || isOg ? Math.round(W * 0.76) : Math.round(W * 0.77);

  const homeNameLines = wrapLines(match.homeTeam.name, isOg ? 18 : 16, 2);
  const awayNameLines = wrapLines(match.awayTeam.name, isOg ? 18 : 16, 2);

  const teamFontSize = isOg ? 26 : isWide ? 64 : isSquare ? 52 : Math.round(W * 0.025);
  const scoreFontSize = isOg ? 74 : isWide ? 196 : isSquare ? 156 : Math.round(W * 0.072);
  const headlineSize = isOg ? 24 : isWide ? 66 : isSquare ? 58 : Math.round(W * 0.032);

  // Build highlights markup (omitted if no verified goals/cards)
  const hasEvents = model.homeGoals.length > 0 || model.awayGoals.length > 0;
  const hasStats = model.stats.length > 0 && !isOg;

  const eventsY = isSquare
    ? Math.round(H * 0.61)
    : formatKey === 'story'
    ? Math.round(H * 0.52)
    : Math.round(H * 0.555);

  const statsY = isWide
    ? Math.round(H * 0.71)
    : formatKey === 'story'
    ? Math.round(H * 0.66)
    : isSquare
    ? Math.round(H * 0.72)
    : Math.round(H * 0.70);

  const footerH = isOg ? 74 : isWide ? 160 : formatKey === 'story' ? 230 : Math.round(H * 0.088);
  const footerY = H - footerH;

  let eventsSvg = '';
  if (hasEvents && !isOg && !isWide) {
    const lineH = Math.round(W * 0.020);
    const maxItems = isSquare ? 5 : 5;
    const hItems = model.homeGoals.slice(0, maxItems);
    const aItems = model.awayGoals.slice(0, maxItems);
    const evFs = Math.round(W * 0.0135);
    const boxH = Math.max(hItems.length, aItems.length) * lineH + Math.round(W * 0.036);
    eventsSvg += `<rect x="${pad}" y="${eventsY}" width="${innerW}" height="${boxH}" rx="28" fill="#08141E" fill-opacity="0.72" stroke="#1E3538" stroke-width="2" />`;
    eventsSvg += `<line x1="${cx}" y1="${eventsY + 28}" x2="${cx}" y2="${eventsY + boxH - 28}" stroke="#1E3538" stroke-width="2" stroke-opacity="0.7" />`;

    hItems.forEach((g, i) => {
      const yy = eventsY + Math.round(W * 0.026) + i * lineH;
      const color = g.marker === '(RC)' ? '#FB7185' : '#E2E8F0';
      const label = `${g.playerName} ${g.minuteLabel}${g.marker ? ` ${g.marker}` : ''}`;
      eventsSvg += `<text x="${cx - 48}" y="${yy}" text-anchor="end" font-family="Inter, Liberation Sans, Arial, sans-serif" font-weight="600" font-size="${evFs}" fill="${color}">${escXml(label)}</text>`;
    });
    aItems.forEach((g, i) => {
      const yy = eventsY + Math.round(W * 0.026) + i * lineH;
      const color = g.marker === '(RC)' ? '#FB7185' : '#E2E8F0';
      const label = `${g.minuteLabel} ${g.playerName}${g.marker ? ` ${g.marker}` : ''}`;
      eventsSvg += `<text x="${cx + 48}" y="${yy}" text-anchor="start" font-family="Inter, Liberation Sans, Arial, sans-serif" font-weight="600" font-size="${evFs}" fill="${color}">${escXml(label)}</text>`;
    });
  }

  let statsSvg = '';
  if (hasStats) {
    const rows = isSquare ? model.stats.slice(0, 3) : isWide ? model.stats.slice(0, 2) : model.stats;
    const rowStep = isWide ? 82 : Math.round(W * 0.036);
    const barW = Math.round(innerW * (isWide ? 0.42 : 0.72));
    const barH = isWide ? 14 : Math.round(W * 0.0085);
    const barX = cx - barW / 2;
    const statFs = isWide ? 32 : Math.round(W * 0.0155);
    const lblFs = isWide ? 20 : Math.round(W * 0.0105);
    const panelH = rows.length * rowStep + Math.round(barH * 4.5);

    if (!isWide) {
      statsSvg += `<rect x="${pad}" y="${statsY}" width="${innerW}" height="${panelH}" rx="28" fill="#08141E" fill-opacity="0.72" stroke="#1E3538" stroke-width="2" />`;
      statsSvg += `<text x="${cx}" y="${statsY - Math.round(W * 0.012)}" text-anchor="middle" font-family="DejaVu Sans Mono, monospace" font-weight="700" font-size="${lblFs}" letter-spacing="4" fill="#6EE7B7">VERIFIED MATCH STATISTICS</text>`;
    }

    rows.forEach((st, idx) => {
      const ry = (isWide ? statsY : statsY + Math.round(W * 0.032)) + idx * rowStep;
      const fillW = Math.round((barW * st.homePct) / 100);
      statsSvg += `
        <text x="${barX - 28}" y="${ry + 6}" text-anchor="end" font-family="DejaVu Sans Mono, monospace" font-weight="700" font-size="${statFs}" fill="#FFFFFF">${escXml(st.homeDisplay)}</text>
        <text x="${cx}" y="${ry - Math.round(barH * 1.15)}" text-anchor="middle" font-family="DejaVu Sans Mono, monospace" font-weight="700" font-size="${lblFs}" letter-spacing="2" fill="#94A3B8">${escXml(st.label)}</text>
        <rect x="${barX}" y="${ry}" width="${barW}" height="${barH}" rx="${barH / 2}" fill="${model.awayBarColor}" fill-opacity="0.86" />
        <rect x="${barX}" y="${ry}" width="${fillW}" height="${barH}" rx="${barH / 2}" fill="${model.homeBarColor}" />
        <rect x="${barX + fillW - 3}" y="${ry - 2}" width="6" height="${barH + 4}" fill="#040B13" />
        <text x="${barX + barW + 28}" y="${ry + 6}" text-anchor="start" font-family="DejaVu Sans Mono, monospace" font-weight="700" font-size="${statFs}" fill="#FFFFFF">${escXml(st.awayDisplay)}</text>
      `;
    });
  }

  const qrSize = isOg ? 0 : isWide ? 104 : Math.round(footerH * 0.62);
  const qrX = W - pad - qrSize;
  const qrY = footerY + Math.round((footerH - qrSize) / 2);

  const qrBlock =
    !isOg && opts.qrSvgMarkup
      ? `<g transform="translate(${qrX}, ${qrY})">
           <rect x="-10" y="-10" width="${qrSize + 20}" height="${qrSize + 20}" rx="16" fill="#FFFFFF" />
           <svg x="0" y="0" width="${qrSize}" height="${qrSize}" viewBox="0 0 100 100">${opts.qrSvgMarkup}</svg>
         </g>`
      : '';

  const headlineY = isOg
    ? Math.round(H * 0.25)
    : isWide
    ? Math.round(H * 0.22)
    : isSquare
    ? Math.round(H * 0.21)
    : formatKey === 'story'
    ? Math.round(H * 0.20)
    : Math.round(H * 0.21);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="fbBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${t.bgTop}" />
      <stop offset="52%" stop-color="${t.bgMid}" />
      <stop offset="100%" stop-color="${t.bgBottom}" />
    </linearGradient>
    <radialGradient id="homeGlow" cx="15%" cy="42%" r="48%">
      <stop offset="0%" stop-color="${model.homeColors.primary}" stop-opacity="0.22" />
      <stop offset="100%" stop-color="${model.homeColors.primary}" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="awayGlow" cx="85%" cy="42%" r="48%">
      <stop offset="0%" stop-color="${model.awayColors.primary}" stop-opacity="0.22" />
      <stop offset="100%" stop-color="${model.awayColors.primary}" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="emeraldAura" cx="50%" cy="18%" r="42%">
      <stop offset="0%" stop-color="#009270" stop-opacity="0.22" />
      <stop offset="100%" stop-color="#009270" stop-opacity="0" />
    </radialGradient>
  </defs>

  <!-- Base Stadium Atmosphere -->
  <rect width="${W}" height="${H}" fill="url(#fbBg)" />
  <rect width="${W}" height="${H}" fill="url(#homeGlow)" />
  <rect width="${W}" height="${H}" fill="url(#awayGlow)" />
  <rect width="${W}" height="${H}" fill="url(#emeraldAura)" />

  <!-- Subtle Pitch Geometry -->
  <g stroke="#FFFFFF" stroke-opacity="0.06" fill="none" stroke-width="${Math.max(2, Math.round(W * 0.0014))}">
    <rect x="${Math.round(pad * 0.52)}" y="${Math.round(pad * 0.52)}" width="${W - Math.round(pad * 1.04)}" height="${H - Math.round(pad * 1.04)}" rx="${Math.round(W * 0.015)}" />
    <circle cx="${cx}" cy="${scoreY}" r="${Math.round(Math.min(W, H) * 0.16)}" />
    <line x1="${Math.round(pad * 0.52)}" y1="${scoreY}" x2="${W - Math.round(pad * 0.52)}" y2="${scoreY}" />
  </g>

  <!-- Prestigious Outer Frame -->
  <rect x="${Math.round(pad * 0.52)}" y="${Math.round(pad * 0.52)}" width="${W - Math.round(pad * 1.04)}" height="${H - Math.round(pad * 1.04)}" rx="${Math.round(W * 0.015)}" fill="none" stroke="${t.accentBorder}" stroke-opacity="0.55" stroke-width="${Math.max(2, Math.round(W * 0.0018))}" />

  <!-- Top Brand & Competition Bar -->
  ${renderLogoMark(pad, headerY, logoSz)}
  <text x="${pad + logoSz + Math.round(logoSz * 0.34)}" y="${headerY + Math.round(logoSz * 0.68)}" font-family="Inter, Liberation Sans, Arial, sans-serif" font-weight="900" font-size="${Math.round(logoSz * 0.58)}" fill="#FFFFFF">FOOT<tspan fill="#10B981">BUZZ</tspan></text>

  <g>
    ${compLogo ? `${model.compLogoDark ? `<rect x="${W - pad - logoSz - 6}" y="${headerY - 6}" width="${logoSz + 12}" height="${logoSz + 12}" rx="${Math.round(logoSz * 0.24)}" fill="#F1F5F9" fill-opacity="0.92" />` : ''}<image href="${escXml(compLogo)}" x="${W - pad - logoSz + (model.compLogoDark ? Math.round(logoSz * 0.07) : 0)}" y="${headerY + (model.compLogoDark ? Math.round(logoSz * 0.07) : 0)}" width="${model.compLogoDark ? Math.round(logoSz * 0.86) : logoSz}" height="${model.compLogoDark ? Math.round(logoSz * 0.86) : logoSz}" preserveAspectRatio="xMidYMid meet" />` : ''}
    <text x="${compLogo ? W - pad - logoSz - Math.round(logoSz * 0.28) : W - pad}" y="${headerY + Math.round(logoSz * 0.44)}" text-anchor="end" font-family="Inter, Liberation Sans, Arial, sans-serif" font-weight="800" font-size="${Math.round(logoSz * 0.32)}" fill="#E2E8F0">${escXml(compNameUpper.slice(0, 34))}</text>
    <text x="${compLogo ? W - pad - logoSz - Math.round(logoSz * 0.28) : W - pad}" y="${headerY + Math.round(logoSz * 0.80)}" text-anchor="end" font-family="DejaVu Sans Mono, monospace" font-weight="700" font-size="${Math.round(logoSz * 0.24)}" fill="#6EE7B7">${escXml([model.stageText, model.dateFormatted].filter(Boolean).join('  •  '))}</text>
  </g>

  <!-- Main Editorial Headline -->
  <text x="${cx}" y="${headlineY - Math.round(headlineSize * 0.85)}" text-anchor="middle" font-family="DejaVu Sans Mono, monospace" font-weight="700" font-size="${Math.round(headlineSize * 0.36)}" letter-spacing="${Math.round(headlineSize * 0.1)}" fill="${t.accentPrimary}">${escXml(t.badgeText)}</text>
  <text x="${cx}" y="${headlineY + Math.round(headlineSize * 0.2)}" text-anchor="middle" font-family="Inter, Liberation Sans, Arial, sans-serif" font-weight="900" font-size="${headlineSize}" letter-spacing="2" fill="#FFFFFF">${escXml(t.headline)}</text>
  ${model.venueText && !isOg ? `<text x="${cx}" y="${headlineY + Math.round(headlineSize * 0.82)}" text-anchor="middle" font-family="Inter, Liberation Sans, Arial, sans-serif" font-weight="500" font-size="${Math.round(headlineSize * 0.36)}" fill="#94A3B8">${escXml(model.venueText)}</text>` : ''}

  <!-- Home & Away Official Crests -->
  ${renderCrest(homeX, scoreY, crestSize, homeCrest, match.homeTeam.name, model.homeColors.primary, model.winnerSide === 'home', model.homeCrestDark)}
  ${renderCrest(awayX, scoreY, crestSize, awayCrest, match.awayTeam.name, model.awayColors.primary, model.winnerSide === 'away', model.awayCrestDark)}

  <!-- Team Names -->
  ${homeNameLines.map((l, i) => `<text x="${homeX}" y="${scoreY + Math.round(crestSize * 0.86) + i * Math.round(teamFontSize * 1.18)}" text-anchor="middle" font-family="Inter, Liberation Sans, Arial, sans-serif" font-weight="800" font-size="${teamFontSize}" fill="${model.winnerSide === 'away' ? '#CBD5E1' : '#FFFFFF'}">${escXml(l)}</text>`).join('')}
  ${awayNameLines.map((l, i) => `<text x="${awayX}" y="${scoreY + Math.round(crestSize * 0.86) + i * Math.round(teamFontSize * 1.18)}" text-anchor="middle" font-family="Inter, Liberation Sans, Arial, sans-serif" font-weight="800" font-size="${teamFontSize}" fill="${model.winnerSide === 'home' ? '#CBD5E1' : '#FFFFFF'}">${escXml(l)}</text>`).join('')}

  <!-- Prominent Scoreboard -->
  <text x="${cx}" y="${scoreY + Math.round(scoreFontSize * 0.28)}" text-anchor="middle" font-family="Inter, Liberation Sans, Arial, sans-serif" font-weight="900" font-size="${scoreFontSize}" fill="${t.scoreColor}">${escXml(model.scoreText)}</text>
  <text x="${cx}" y="${scoreY + Math.round(scoreFontSize * 0.78)}" text-anchor="middle" font-family="DejaVu Sans Mono, monospace" font-weight="700" font-size="${Math.round(scoreFontSize * 0.24)}" letter-spacing="3" fill="${t.accentPrimary}">${escXml(model.statusSubline)}</text>
  ${model.penaltiesText ? `<text x="${cx}" y="${scoreY + Math.round(scoreFontSize * 1.08)}" text-anchor="middle" font-family="DejaVu Sans Mono, monospace" font-weight="700" font-size="${Math.round(scoreFontSize * 0.20)}" fill="#FDE68A">${escXml(model.penaltiesText)}</text>` : ''}
  ${!model.penaltiesText && model.htText && !isOg ? `<text x="${cx}" y="${scoreY + Math.round(scoreFontSize * 1.06)}" text-anchor="middle" font-family="DejaVu Sans Mono, monospace" font-weight="600" font-size="${Math.round(scoreFontSize * 0.17)}" fill="#94A3B8">${escXml(model.htText)}</text>` : ''}
  ${model.extraTimeText && !isOg ? `<text x="${cx}" y="${scoreY + Math.round(scoreFontSize * 1.32)}" text-anchor="middle" font-family="DejaVu Sans Mono, monospace" font-weight="700" font-size="${Math.round(scoreFontSize * 0.15)}" fill="#A7F3D0">${escXml(model.extraTimeText)}</text>` : ''}

  <!-- Highlights & Verified Statistics -->
  ${eventsSvg}
  ${statsSvg}

  <!-- Footer -->
  <rect x="0" y="${footerY}" width="${W}" height="${footerH}" fill="#03080E" fill-opacity="0.90" />
  <line x1="${pad}" y1="${footerY}" x2="${W - pad}" y2="${footerY}" stroke="${t.accentBorder}" stroke-opacity="0.65" stroke-width="2" />
  <text x="${pad}" y="${footerY + Math.round(footerH * 0.44)}" font-family="Inter, Liberation Sans, Arial, sans-serif" font-weight="900" font-size="${isOg ? 26 : isWide ? 48 : Math.round(footerH * 0.24)}" fill="#FFFFFF">www.foot<tspan fill="#10B981">buzz</tspan>.in</text>
  <text x="${pad}" y="${footerY + Math.round(footerH * 0.72)}" font-family="Inter, Liberation Sans, Arial, sans-serif" font-weight="500" font-size="${isOg ? 16 : isWide ? 28 : Math.round(footerH * 0.13)}" fill="#94A3B8">Football. Beyond the Score.   ·   ${escXml(model.attribution)}</text>
  ${qrBlock}
</svg>`;
}
