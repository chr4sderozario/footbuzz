/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz Premium Social Graphics Engine (HTML5 Canvas 2D — Native Resolution Export)
 *
 * Features:
 * - Native resolution rendering (NO low-res upscaling):
 *     ultra-portrait: 3072 × 3840 (4:5 default)
 *     portrait:       2160 × 2700 (4:5)
 *     story:          2160 × 3840 (9:16)
 *     square:         2160 × 2160 (1:1)
 *     landscape:      3840 × 2160 (16:9)
 *     og:             1200 × 630  (1.91:1 link preview)
 * - CORS-safe official crest & competition logo loading via /api/asset-proxy
 * - Honest FootBuzz-branded geometric shield fallback (never fake logos or circle codes)
 * - Verified club accent colors with obsidian readability guard
 * - 10 dynamic editorial templates (Upcoming, Live, HT, FT, Draw, Penalties, Derby, Final, Historical, Postponed)
 * - Real scannable QR code linking to https://www.footbuzz.in/matches/{slug}
 * - PNG & optimized WebP exports with missing-asset diagnostics
 */

import QRCode from 'qrcode';
import type { Match } from '../types/football';
import {
  buildGraphicModel,
  SOCIAL_FORMATS,
  type SocialFormatKey,
} from './socialGraphicsShared';

export interface RenderMatchGraphicResult {
  dataUrl: string;
  blob: Blob | null;
  width: number;
  height: number;
  format: 'png' | 'webp';
  templateType: string;
  canonicalUrl: string;
  missingAssets: string[];
  renderMs: number;
}

const imageCache = new Map<string, Promise<HTMLImageElement | null>>();

function toProxiedAssetUrl(url: string): string {
  if (!url) return '';
  if (url.startsWith('data:') || url.startsWith('/')) return url;
  try {
    const parsed = new URL(url);
    if (
      parsed.hostname === 'a.espncdn.com' ||
      parsed.hostname === 'a1.espncdn.com' ||
      parsed.hostname.endsWith('.espncdn.com') ||
      parsed.hostname === 'upload.wikimedia.org'
    ) {
      return `/api/asset-proxy?url=${encodeURIComponent(url)}`;
    }
  } catch {
    return '';
  }
  return url;
}

function loadSafeImage(rawUrl?: string): Promise<HTMLImageElement | null> {
  if (!rawUrl) return Promise.resolve(null);
  const src = toProxiedAssetUrl(rawUrl);
  if (!src) return Promise.resolve(null);

  const cached = imageCache.get(src);
  if (cached) return cached;

  const p = new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => resolve(null), 6000);
    img.onload = () => {
      window.clearTimeout(timer);
      if (img.naturalWidth > 0 && img.naturalHeight > 0) resolve(img);
      else resolve(null);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });

  imageCache.set(src, p);
  return p;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2
): string[] {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (let i = 0; i < words.length; i += 1) {
    const w = words[i];
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
      if (lines.length === maxLines - 1) {
        const rest = [line, ...words.slice(i + 1)].join(' ');
        let trimmed = rest;
        while (trimmed.length > 3 && ctx.measureText(`${trimmed}`).width > maxWidth) {
          trimmed = `${trimmed.slice(0, -2).trim()}…`;
        }
        lines.push(trimmed);
        return lines;
      }
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, maxLines);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
  } else {
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
}

function drawFootBuzzShieldFallback(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  teamName: string,
  accent: string
) {
  const sw = size * 0.66;
  const sh = size * 0.78;
  const sx = cx - sw / 2;
  const sy = cy - sh / 2;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(sx, sy + sh * 0.14);
  ctx.quadraticCurveTo(cx, sy, sx + sw, sy + sh * 0.14);
  ctx.lineTo(sx + sw, sy + sh * 0.56);
  ctx.quadraticCurveTo(sx + sw, sy + sh * 0.84, cx, sy + sh);
  ctx.quadraticCurveTo(sx, sy + sh * 0.84, sx, sy + sh * 0.56);
  ctx.closePath();
  ctx.fillStyle = '#0E1E2B';
  ctx.fill();
  ctx.lineWidth = Math.max(3, size * 0.02);
  ctx.strokeStyle = accent;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(sx + sw * 0.18, sy + sh * 0.25);
  ctx.lineTo(sx + sw * 0.82, sy + sh * 0.25);
  ctx.lineWidth = Math.max(2, size * 0.014);
  ctx.strokeStyle = 'rgba(16, 185, 129, 0.85)';
  ctx.stroke();

  const initial = (teamName || 'F').trim().charAt(0).toUpperCase();
  ctx.font = `900 ${Math.round(size * 0.36)}px Inter, system-ui, -apple-system, sans-serif`;
  ctx.fillStyle = '#F8FAFC';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(initial, cx, cy + size * 0.06);
  ctx.restore();
}

function detectDarkAsset(img: HTMLImageElement | null, hintDark: boolean): boolean {
  if (!img) return false;
  try {
    const sample = document.createElement('canvas');
    sample.width = 24;
    sample.height = 24;
    const sctx = sample.getContext('2d');
    if (!sctx) return hintDark;
    sctx.drawImage(img, 0, 0, 24, 24);
    const data = sctx.getImageData(0, 0, 24, 24).data;
    let lumSum = 0;
    let count = 0;
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a < 80) continue;
      lumSum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      count += 1;
    }
    if (count === 0) return hintDark;
    return lumSum / count < 68;
  } catch {
    return hintDark;
  }
}

function drawCrestSlot(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  img: HTMLImageElement | null,
  teamName: string,
  accent: string,
  winnerAccent: string | null,
  darkHint = false
) {
  const frameR = Math.round(size * 0.62);
  const useLightPlate = img ? detectDarkAsset(img, darkHint) : false;

  ctx.save();
  // Soft winner ring
  if (winnerAccent) {
    ctx.beginPath();
    ctx.arc(cx, cy, frameR + Math.max(8, size * 0.04), 0, Math.PI * 2);
    ctx.strokeStyle = winnerAccent;
    ctx.globalAlpha = 0.62;
    ctx.lineWidth = Math.max(3, size * 0.016);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Adaptive contrast plate: pearl backing for dark monochrome crests (e.g., Juventus JJ),
  // dark glass backing for colorful/light crests (e.g., Real Madrid, Barcelona, Brazil)
  ctx.beginPath();
  ctx.arc(cx, cy, frameR, 0, Math.PI * 2);
  ctx.fillStyle = useLightPlate ? 'rgba(241, 245, 249, 0.94)' : 'rgba(11, 22, 34, 0.76)';
  ctx.fill();
  ctx.lineWidth = Math.max(2.5, size * 0.013);
  ctx.strokeStyle = winnerAccent || accent;
  ctx.globalAlpha = winnerAccent ? 0.95 : 0.48;
  ctx.stroke();
  ctx.globalAlpha = 1;

  if (img) {
    const padRatio = useLightPlate ? 0.84 : 0.96;
    const target = size * padRatio;
    const ratio = img.naturalWidth / img.naturalHeight;
    let drawW = target;
    let drawH = target;
    if (ratio > 1) drawH = target / ratio;
    else drawW = target * ratio;
    ctx.drawImage(img, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
  } else {
    drawFootBuzzShieldFallback(ctx, cx, cy, size, teamName, accent);
  }
  ctx.restore();
}

async function generateQrCanvas(url: string, size: number): Promise<HTMLCanvasElement | null> {
  try {
    const qrCanvas = document.createElement('canvas');
    await QRCode.toCanvas(qrCanvas, url, {
      width: size,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#050C14',
        light: '#FFFFFF',
      },
    });
    return qrCanvas;
  } catch {
    return null;
  }
}

export async function renderMatchGraphic(
  match: Match,
  options: {
    formatKey?: SocialFormatKey;
    imageFormat?: 'png' | 'webp';
    canonicalUrl?: string;
    quality?: number;
    /** Optional preview scale (0.2–1.0). Full downloads always pass 1.0 (native resolution). */
    scale?: number;
  } = {}
): Promise<RenderMatchGraphicResult> {
  const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const formatKey: SocialFormatKey = options.formatKey || 'ultra-portrait';
  const imageFormat: 'png' | 'webp' = options.imageFormat || 'png';
  const scale = Math.max(0.15, Math.min(1, options.scale ?? 1));

  // Wait for custom web fonts before measuring text
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await Promise.race([
        document.fonts.ready,
        new Promise((r) => setTimeout(r, 1500)),
      ]);
    } catch {
      // continue with fallback system fonts
    }
  }

  const spec = SOCIAL_FORMATS[formatKey];
  const model = buildGraphicModel(match, options.canonicalUrl);
  const missingAssets = [...model.missingAssets];

  // Load real verified assets + scannable QR code in parallel
  const isOg = formatKey === 'og';
  const [homeImg, awayImg, compImg, qrCanvas] = await Promise.all([
    loadSafeImage(model.homeCrestUrl),
    loadSafeImage(model.awayCrestUrl),
    loadSafeImage(model.competitionLogoUrl),
    isOg ? Promise.resolve(null) : generateQrCanvas(model.canonicalUrl, Math.round(Math.min(spec.width, spec.height) * 0.14)),
  ]);

  if (!homeImg && model.homeCrestUrl) missingAssets.push(`home_crest_load_failed:${match.homeTeam.name}`);
  if (!awayImg && model.awayCrestUrl) missingAssets.push(`away_crest_load_failed:${match.awayTeam.name}`);
  if (!compImg && model.competitionLogoUrl) missingAssets.push(`comp_logo_load_failed:${match.competitionName}`);

  const W = spec.width;
  const H = spec.height;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(W * scale);
  canvas.height = Math.round(H * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.scale(scale, scale);

  const t = model.template;
  const isWide = W > H;
  const isSquare = W === H;
  const pad = Math.round(Math.min(W, H) * (isOg ? 0.055 : 0.062));
  const innerW = W - pad * 2;
  const cx = W / 2;

  // 1. Deep Obsidian & Dynamic Team-Color Stadium Atmosphere
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, t.bgTop);
  bg.addColorStop(0.52, t.bgMid);
  bg.addColorStop(1, t.bgBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const addSpotlight = (sx: number, sy: number, r: number, color: string, alpha: number) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  };

  addSpotlight(W * 0.14, H * 0.42, Math.max(W, H) * 0.48, model.homeColors.primary, 0.22);
  addSpotlight(W * 0.86, H * 0.42, Math.max(W, H) * 0.48, model.awayColors.primary, 0.22);
  addSpotlight(W * 0.5, H * 0.12, Math.max(W, H) * 0.42, '#009270', 0.20);

  // Subtle fine horizontal scan texture (adds rich print depth without clutter)
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.012)';
  const step = Math.max(6, Math.round(H / 260));
  for (let yy = 0; yy < H; yy += step * 2) {
    ctx.fillRect(0, yy, W, 1);
  }
  ctx.restore();

  // 2. Football Pitch Geometry & Editorial Frame
  const frameInset = Math.round(pad * 0.52);
  const scoreY = isOg
    ? Math.round(H * 0.56)
    : isWide
    ? Math.round(H * 0.49)
    : isSquare
    ? Math.round(H * 0.44)
    : formatKey === 'story'
    ? Math.round(H * 0.365)
    : Math.round(H * 0.395);

  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.055)';
  ctx.lineWidth = Math.max(2, Math.round(W * 0.0014));
  ctx.beginPath();
  ctx.arc(cx, scoreY, Math.round(Math.min(W, H) * 0.165), 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(frameInset, scoreY);
  ctx.lineTo(W - frameInset, scoreY);
  ctx.stroke();

  // Inner penalty arc feel at top/bottom for portrait/story
  if (!isWide && !isOg) {
    ctx.beginPath();
    ctx.strokeRect(W * 0.22, frameInset, W * 0.56, H * 0.085);
    ctx.beginPath();
    ctx.strokeRect(W * 0.22, H - frameInset - H * 0.15, W * 0.56, H * 0.06);
  }
  ctx.restore();

  // Crisp outer editorial frame
  ctx.save();
  drawRoundedRect(ctx, frameInset, frameInset, W - frameInset * 2, H - frameInset * 2, Math.round(W * 0.015));
  ctx.strokeStyle = t.accentBorder;
  ctx.globalAlpha = t.isPrestigious || t.isArchival ? 0.72 : 0.48;
  ctx.lineWidth = Math.max(2, Math.round(W * 0.0018));
  ctx.stroke();
  ctx.restore();

  // Top emerald accent strip
  const topGlow = ctx.createLinearGradient(frameInset, 0, W - frameInset, 0);
  topGlow.addColorStop(0, 'rgba(0,146,112,0)');
  topGlow.addColorStop(0.5, t.isPrestigious || t.isArchival ? '#D4AF37' : '#10B981');
  topGlow.addColorStop(1, 'rgba(0,146,112,0)');
  ctx.fillStyle = topGlow;
  ctx.fillRect(frameInset + 40, frameInset, W - (frameInset + 40) * 2, Math.max(4, Math.round(H * 0.0022)));

  // 3. Top Header: FootBuzz Logo + Competition Logo & Date
  const headerY = pad;
  const logoSz = Math.round(isOg ? 44 : isWide ? 82 : Math.min(W, H) * 0.04);

  // FootBuzz emblem
  drawRoundedRect(ctx, pad, headerY, logoSz, logoSz, Math.round(logoSz * 0.24));
  ctx.fillStyle = '#009270';
  ctx.fill();
  ctx.strokeStyle = 'rgba(167,243,208,0.45)';
  ctx.lineWidth = Math.max(1.5, logoSz * 0.03);
  ctx.stroke();

  ctx.font = `900 ${Math.round(logoSz * 0.48)}px Inter, system-ui, -apple-system, sans-serif`;
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FB', pad + logoSz / 2, headerY + logoSz / 2 + logoSz * 0.03);

  ctx.textAlign = 'left';
  ctx.font = `900 ${Math.round(logoSz * 0.56)}px Inter, system-ui, -apple-system, sans-serif`;
  const footW = ctx.measureText('FOOT').width;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('FOOT', pad + logoSz + logoSz * 0.32, headerY + logoSz / 2 + logoSz * 0.03);
  ctx.fillStyle = '#10B981';
  ctx.fillText('BUZZ', pad + logoSz + logoSz * 0.32 + footW, headerY + logoSz / 2 + logoSz * 0.03);

  // Right: Competition emblem + name + stage/date
  const compTextX = compImg ? W - pad - logoSz - Math.round(logoSz * 0.28) : W - pad;
  if (compImg) {
    const compDark = detectDarkAsset(compImg, model.compLogoDark);
    if (compDark) {
      drawRoundedRect(ctx, W - pad - logoSz - 6, headerY - 6, logoSz + 12, logoSz + 12, Math.round(logoSz * 0.24));
      ctx.fillStyle = 'rgba(241, 245, 249, 0.92)';
      ctx.fill();
    }
    const r = compImg.naturalWidth / compImg.naturalHeight;
    let cw = logoSz * (compDark ? 0.86 : 1);
    let ch = logoSz * (compDark ? 0.86 : 1);
    if (r > 1) ch = cw / r;
    else cw = ch * r;
    ctx.drawImage(compImg, W - pad - logoSz + (logoSz - cw) / 2, headerY + (logoSz - ch) / 2, cw, ch);
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = '#F1F5F9';
  ctx.font = `800 ${Math.round(logoSz * 0.32)}px Inter, system-ui, -apple-system, sans-serif`;
  ctx.fillText((match.competitionName || 'FOOTBALL MATCHDAY').toUpperCase(), compTextX, headerY + logoSz * 0.34, W * 0.45);
  ctx.fillStyle = '#6EE7B7';
  ctx.font = `700 ${Math.round(logoSz * 0.24)}px ui-monospace, SFMono-Regular, monospace`;
  ctx.fillText([model.stageText, model.dateFormatted].filter(Boolean).join('  •  '), compTextX, headerY + logoSz * 0.72, W * 0.45);

  // 4. Editorial Headline
  const headlineY = isOg
    ? Math.round(H * 0.25)
    : isWide
    ? Math.round(H * 0.22)
    : isSquare
    ? Math.round(H * 0.21)
    : formatKey === 'story'
    ? Math.round(H * 0.195)
    : Math.round(H * 0.205);
  const headlineSize = isOg ? 28 : isWide ? 72 : isSquare ? 64 : Math.round(W * 0.036);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(headlineSize * 0.34)}px ui-monospace, SFMono-Regular, monospace`;
  ctx.fillStyle = t.accentPrimary;
  ctx.fillText(t.badgeText, cx, headlineY - headlineSize * 0.85);

  ctx.font = `900 ${headlineSize}px Inter, system-ui, -apple-system, sans-serif`;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(t.headline, cx, headlineY, innerW - 40);

  if (model.venueText && !isOg) {
    ctx.font = `500 ${Math.round(headlineSize * 0.32)}px Inter, system-ui, -apple-system, sans-serif`;
    ctx.fillStyle = '#94A3B8';
    ctx.fillText(model.venueText, cx, headlineY + headlineSize * 0.74, innerW - 80);
  }

  // 5. Authentic Club Crests & Main Scoreboard
  const crestSize = isOg
    ? 124
    : isWide
    ? 340
    : isSquare
    ? 290
    : formatKey === 'story'
    ? 340
    : Math.round(W * 0.135);
  const homeX = Math.round(W * 0.23);
  const awayX = Math.round(W * 0.77);

  drawCrestSlot(
    ctx,
    homeX,
    scoreY,
    crestSize,
    homeImg,
    match.homeTeam.name,
    model.homeColors.primary,
    model.winnerSide === 'home' ? t.accentPrimary : null,
    model.homeCrestDark
  );
  drawCrestSlot(
    ctx,
    awayX,
    scoreY,
    crestSize,
    awayImg,
    match.awayTeam.name,
    model.awayColors.primary,
    model.winnerSide === 'away' ? t.accentPrimary : null,
    model.awayCrestDark
  );

  // Team names
  const teamFontSize = isOg ? 26 : isWide ? 62 : isSquare ? 52 : Math.round(W * 0.025);
  const maxTeamW = Math.round(W * 0.32);
  ctx.font = `800 ${teamFontSize}px Inter, system-ui, -apple-system, sans-serif`;

  const homeLines = wrapCanvasText(ctx, match.homeTeam.name, maxTeamW, 2);
  const awayLines = wrapCanvasText(ctx, match.awayTeam.name, maxTeamW, 2);
  const nameTopY = scoreY + Math.round(crestSize * 0.86);

  ctx.fillStyle = model.winnerSide === 'away' ? '#CBD5E1' : '#FFFFFF';
  homeLines.forEach((l, i) => ctx.fillText(l, homeX, nameTopY + i * teamFontSize * 1.18, maxTeamW));
  ctx.fillStyle = model.winnerSide === 'home' ? '#CBD5E1' : '#FFFFFF';
  awayLines.forEach((l, i) => ctx.fillText(l, awayX, nameTopY + i * teamFontSize * 1.18, maxTeamW));

  // Scoreboard
  const scoreFontSize = isOg ? 82 : isWide ? 196 : isSquare ? 156 : Math.round(W * 0.072);
  ctx.font = `900 ${scoreFontSize}px Inter, system-ui, -apple-system, sans-serif`;
  ctx.fillStyle = t.scoreColor;
  ctx.fillText(model.scoreText, cx, scoreY - scoreFontSize * 0.04);

  ctx.font = `700 ${Math.round(scoreFontSize * 0.22)}px ui-monospace, SFMono-Regular, monospace`;
  ctx.fillStyle = t.accentPrimary;
  ctx.fillText(model.statusSubline, cx, scoreY + scoreFontSize * 0.56);

  if (model.penaltiesText) {
    ctx.font = `700 ${Math.round(scoreFontSize * 0.19)}px ui-monospace, SFMono-Regular, monospace`;
    ctx.fillStyle = '#FDE68A';
    ctx.fillText(model.penaltiesText, cx, scoreY + scoreFontSize * 0.88);
  } else if (model.htText && !isOg) {
    ctx.font = `600 ${Math.round(scoreFontSize * 0.16)}px ui-monospace, SFMono-Regular, monospace`;
    ctx.fillStyle = '#94A3B8';
    ctx.fillText(model.htText, cx, scoreY + scoreFontSize * 0.86);
  }
  if (model.extraTimeText && !isOg) {
    ctx.font = `700 ${Math.round(scoreFontSize * 0.14)}px ui-monospace, SFMono-Regular, monospace`;
    ctx.fillStyle = '#A7F3D0';
    ctx.fillText(model.extraTimeText, cx, scoreY + scoreFontSize * 1.12);
  }

  // 6. Match Highlights (verified goals & red cards only)
  const hasEvents = model.homeGoals.length > 0 || model.awayGoals.length > 0;
  if (hasEvents && !isOg && !isWide) {
    const eventsY = isSquare
      ? Math.round(H * 0.605)
      : formatKey === 'story'
      ? Math.round(H * 0.515)
      : Math.round(H * 0.548);
    const maxItems = isSquare ? 5 : 5;
    const hItems = model.homeGoals.slice(0, maxItems);
    const aItems = model.awayGoals.slice(0, maxItems);
    const lineH = Math.round(W * 0.021);
    const evFs = Math.round(W * 0.0138);
    const boxH = Math.max(hItems.length, aItems.length) * lineH + Math.round(W * 0.036);

    drawRoundedRect(ctx, pad, eventsY, innerW, boxH, 28);
    ctx.fillStyle = 'rgba(8, 20, 30, 0.72)';
    ctx.fill();
    ctx.strokeStyle = '#1E3538';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(30, 53, 56, 0.75)';
    ctx.beginPath();
    ctx.moveTo(cx, eventsY + 28);
    ctx.lineTo(cx, eventsY + boxH - 28);
    ctx.stroke();

    ctx.font = `600 ${evFs}px Inter, system-ui, -apple-system, sans-serif`;
    const maxEvW = innerW / 2 - 72;
    hItems.forEach((g, i) => {
      const yy = eventsY + Math.round(W * 0.027) + i * lineH;
      ctx.textAlign = 'right';
      ctx.fillStyle = g.marker === '(RC)' ? '#FB7185' : '#E2E8F0';
      ctx.fillText(
        `${g.playerName} ${g.minuteLabel}${g.marker ? ` ${g.marker}` : ''}`,
        cx - 46,
        yy,
        maxEvW
      );
    });
    aItems.forEach((g, i) => {
      const yy = eventsY + Math.round(W * 0.027) + i * lineH;
      ctx.textAlign = 'left';
      ctx.fillStyle = g.marker === '(RC)' ? '#FB7185' : '#E2E8F0';
      ctx.fillText(
        `${g.minuteLabel} ${g.playerName}${g.marker ? ` ${g.marker}` : ''}`,
        cx + 46,
        yy,
        maxEvW
      );
    });
  }

  // 7. Verified Key Statistics Comparison Bars (never shows unavailable stats as zero)
  if (model.stats.length > 0 && !isOg) {
    const rows = isSquare
      ? model.stats.slice(0, 3)
      : isWide
      ? model.stats.slice(0, 2)
      : model.stats;
    const statsY = isWide
      ? Math.round(H * 0.72)
      : formatKey === 'story'
      ? Math.round(H * 0.67)
      : isSquare
      ? Math.round(H * 0.735)
      : Math.round(H * 0.705);
    const rowStep = isWide ? 82 : Math.round(W * 0.036);
    const barW = Math.round(innerW * (isWide ? 0.44 : 0.70));
    const barH = isWide ? 14 : Math.round(W * 0.0085);
    const barX = cx - barW / 2;
    const statFs = isWide ? 32 : Math.round(W * 0.0155);
    const lblFs = isWide ? 20 : Math.round(W * 0.0105);

    if (!isWide) {
      const panelH = rows.length * rowStep + Math.round(W * 0.032);
      drawRoundedRect(ctx, pad, statsY, innerW, panelH, 28);
      ctx.fillStyle = 'rgba(8, 20, 30, 0.72)';
      ctx.fill();
      ctx.strokeStyle = '#1E3538';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.font = `700 ${lblFs}px ui-monospace, SFMono-Regular, monospace`;
      ctx.fillStyle = '#6EE7B7';
      ctx.fillText('VERIFIED MATCH STATISTICS', cx, statsY - Math.round(W * 0.013));
    }

    rows.forEach((st, idx) => {
      const ry = (isWide ? statsY : statsY + Math.round(W * 0.034)) + idx * rowStep;
      const fillW = Math.round((barW * st.homePct) / 100);

      ctx.textAlign = 'center';
      ctx.font = `700 ${lblFs}px ui-monospace, SFMono-Regular, monospace`;
      ctx.fillStyle = '#94A3B8';
      ctx.fillText(st.label, cx, ry - barH * 1.35);

      // Away base bar
      drawRoundedRect(ctx, barX, ry - barH / 2, barW, barH, barH / 2);
      ctx.fillStyle = model.awayBarColor;
      ctx.globalAlpha = 0.85;
      ctx.fill();
      ctx.globalAlpha = 1;

      // Home filled bar
      drawRoundedRect(ctx, barX, ry - barH / 2, fillW, barH, barH / 2);
      ctx.fillStyle = model.homeBarColor;
      ctx.fill();

      // Subtle dark split notch so the comparison ratio reads instantaneously
      ctx.fillStyle = '#040B13';
      ctx.fillRect(barX + fillW - 3, ry - barH / 2 - 2, 6, barH + 4);

      ctx.font = `700 ${statFs}px ui-monospace, SFMono-Regular, monospace`;
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'right';
      ctx.fillText(st.homeDisplay, barX - 28, ry);
      ctx.textAlign = 'left';
      ctx.fillText(st.awayDisplay, barX + barW + 28, ry);
    });
  }

  // 8. Branded Footer + Scannable Canonical QR Code + Provider Attribution
  const footerH = isOg ? 74 : isWide ? 168 : formatKey === 'story' ? 236 : Math.round(H * 0.088);
  const footerY = H - footerH;

  ctx.fillStyle = 'rgba(3, 8, 14, 0.92)';
  ctx.fillRect(0, footerY, W, footerH);

  ctx.strokeStyle = t.accentBorder;
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = Math.max(2, Math.round(W * 0.0014));
  ctx.beginPath();
  ctx.moveTo(pad, footerY);
  ctx.lineTo(W - pad, footerY);
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.textAlign = 'left';
  const brandFs = isOg ? 26 : isWide ? 48 : Math.round(footerH * 0.25);
  ctx.font = `900 ${brandFs}px Inter, system-ui, -apple-system, sans-serif`;
  const preW = ctx.measureText('www.foot').width;
  const buzzW = ctx.measureText('buzz').width;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('www.foot', pad, footerY + footerH * 0.39);
  ctx.fillStyle = '#10B981';
  ctx.fillText('buzz', pad + preW, footerY + footerH * 0.39);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('.in', pad + preW + buzzW, footerY + footerH * 0.39);

  const tagFs = isOg ? 16 : isWide ? 26 : Math.round(footerH * 0.13);
  ctx.font = `500 ${tagFs}px Inter, system-ui, -apple-system, sans-serif`;
  ctx.fillStyle = '#94A3B8';
  ctx.fillText(`Football. Beyond the Score.   ·   ${model.attribution}`, pad, footerY + footerH * 0.70);

  if (qrCanvas && !isOg) {
    const qrDrawSz = Math.round(isWide ? 108 : footerH * 0.64);
    const qrPad = Math.max(8, Math.round(qrDrawSz * 0.075));
    const qx = W - pad - qrDrawSz;
    const qy = footerY + Math.round((footerH - qrDrawSz) / 2);

    drawRoundedRect(ctx, qx - qrPad, qy - qrPad, qrDrawSz + qrPad * 2, qrDrawSz + qrPad * 2, Math.round(qrDrawSz * 0.1));
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.drawImage(qrCanvas, qx, qy, qrDrawSz, qrDrawSz);
  }

  // Export at target mime type (WebP with automatic PNG fallback)
  let actualFormat: 'png' | 'webp' = imageFormat;
  let mime = imageFormat === 'webp' ? 'image/webp' : 'image/png';
  let dataUrl = canvas.toDataURL(mime, options.quality ?? 0.92);
  if (imageFormat === 'webp' && !dataUrl.startsWith('data:image/webp')) {
    actualFormat = 'png';
    mime = 'image/png';
    dataUrl = canvas.toDataURL('image/png');
  }

  const blob = await new Promise<Blob | null>((resolve) => {
    try {
      canvas.toBlob((b) => resolve(b), mime, options.quality ?? 0.92);
    } catch {
      resolve(null);
    }
  });

  const elapsed = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - startedAt;

  return {
    dataUrl,
    blob,
    width: canvas.width,
    height: canvas.height,
    format: actualFormat,
    templateType: t.type,
    canonicalUrl: model.canonicalUrl,
    missingAssets,
    renderMs: Math.round(elapsed),
  };
}
