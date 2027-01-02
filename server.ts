/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz Full-Stack Server & Authoritative Football Data Pipeline
 * Strictly queries real football provider APIs. Zero fake/mock football matches in production.
 */

import express, { Request, Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import 'dotenv/config';
import { Match } from './src/types/football.js';
import { searchRealMatchVideos } from './src/server/youtubeService.js';
import { isValidEspnMatch, fetchEspnEventSummary } from './src/server/espnService.js';
import { runUniversalSearch } from './src/server/universalSearchService.js';
import { fetchRealProviderMatches, fetchRealMatchSummary } from './src/server/apiHandler.js';
import { OFFICIAL_PROVIDER_COMPETITIONS } from './src/services/espnCompetitionService.js';
import { fetchLeagueStandingsAndLeaders, resolveEspnLeagueSlug } from './src/server/standingsService.js';
import { fetchVerifiedFootballNews } from './src/server/newsService.js';
import { deduplicateMatches, matchesCategoryFilter, type FootballCategoryFilter } from './src/utils/footballClassification.js';
import { slugRegistry } from './src/server/slugRegistry.js';
import { HISTORICAL_VERIFIED_MATCHES } from './src/data/historicalMatches.js';
import {
  OFFICIAL_PUBLIC_DOMAIN,
  buildCanonicalUrl,
  parseMatchSlugHints,
  resolveCompetitionRecordBySlugOrId,
  type PublicEntityType,
} from './src/utils/urlArchitecture.js';
import { renderMatchGraphicSvg } from './src/utils/socialGraphicsSvg.js';
import {
  cancelUserSubscription,
  createTestOrder,
  getSubscriptionServerConfig,
  getUserSubscription,
  verifyFirebaseBearerToken,
  verifyTestPayment,
} from './src/server/subscriptionService.js';
import {
  generateAndroidApk,
  generateWindowsExe,
  generateMacZip,
  generateIosMobileConfig,
  generateLinuxPackage,
} from './src/server/downloadService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const isProd = process.env.NODE_ENV === 'production';

app.use(express.json({ limit: '100kb' }));

// Lightweight in-memory rate limiter for /api/* routes (120 req/min per IP)
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX = 120;

app.use('/api', (req: Request, res: Response, next) => {
  const ip = (req.ip || req.socket.remoteAddress || 'unknown').toString();
  const now = Date.now();
  const bucket = rateBuckets.get(ip);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return next();
  }
  if (bucket.count >= RATE_LIMIT_MAX) {
    const retryAfterSec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
    res.setHeader('Retry-After', String(retryAfterSec));
    return res.status(429).json({ error: 'Too many requests. Please slow down.', retryAfterSec });
  }
  bucket.count += 1;
  return next();
});

// Search Query Normalizer
export function normalizeQuery(query: string): string {
  if (!query) return '';
  return query
    .toLowerCase()
    .replace(/[.,\/#!$%\^&\*;:{}=\-_`~()]/g, ' ')
    .replace(/\b(vs|v|versus|against|and|&)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// =========================================================================
// API ENDPOINTS
// =========================================================================

/**
 * GET /api/matches
 * Returns real matches strictly from the data provider for dynamic requested dates.
 */
app.get('/api/matches', async (req: Request, res: Response) => {
  const todayDateStr = new Date().toISOString().split('T')[0];
  const requestedDate = (req.query.date as string) || todayDateStr;
  const horizon = (req.query.horizon as string) || 'today';
  const league = req.query.league as string;
  const status = req.query.status as string;

  try {
    let allMatches: Match[] = [];

    if (horizon === 'today') {
      allMatches = await fetchRealProviderMatches(requestedDate);
    } else if (horizon === 'tomorrow') {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const tomorrowStr = tomorrow.toISOString().split('T')[0];
      allMatches = await fetchRealProviderMatches(tomorrowStr);
    } else if (horizon === '7days') {
      const promises: Promise<Match[]>[] = [];
      for (let i = 0; i < 7; i++) {
        const d = new Date();
        d.setDate(d.getDate() + i);
        promises.push(fetchRealProviderMatches(d.toISOString().split('T')[0]));
      }
      const results = await Promise.allSettled(promises);
      results.forEach((r) => {
        if (r.status === 'fulfilled' && Array.isArray(r.value)) {
          allMatches.push(...r.value);
        }
      });
    } else if (horizon === '30days') {
      const promises: Promise<Match[]>[] = [];
      for (let i = 0; i < 14; i++) {
        const d = new Date();
        d.setDate(d.getDate() + i);
        promises.push(fetchRealProviderMatches(d.toISOString().split('T')[0]));
      }
      const results = await Promise.allSettled(promises);
      results.forEach((r) => {
        if (r.status === 'fulfilled' && Array.isArray(r.value)) {
          allMatches.push(...r.value);
        }
      });
    } else {
      allMatches = await fetchRealProviderMatches(requestedDate);
    }

    // Deduplicate cross-provider fixtures and validate
    allMatches = deduplicateMatches(allMatches.filter(isValidEspnMatch));

    // Filter by league if requested
    if (league && league !== 'all') {
      allMatches = allMatches.filter((m) => m.competitionId === league);
    }

    // Filter by football category if requested
    const category = (req.query.category as string || '').toUpperCase() as FootballCategoryFilter;
    if (category && ['MEN', 'WOMEN', 'YOUTH', 'UNCLASSIFIED'].includes(category)) {
      allMatches = allMatches.filter((m) => matchesCategoryFilter(m.gender, category));
    }

    // Filter by status if requested
    if (status && status !== 'ALL') {
      if (status === 'LIVE') {
        allMatches = allMatches.filter((m) => m.status === 'LIVE' || m.status === 'HT');
      } else {
        allMatches = allMatches.filter((m) => m.status === status);
      }
    }

    const liveCount = allMatches.filter((m) => m.status === 'LIVE' || m.status === 'HT').length;

    // Register public URL slugs permanently (without mutating internal provider IDs)
    const enrichedMatches = allMatches.map((m) => {
      const reg = slugRegistry.registerMatch(m);
      return { ...m, publicSlug: reg.slug };
    });

    res.json({
      matches: enrichedMatches,
      date: requestedDate,
      horizon,
      liveCount,
      total: enrichedMatches.length,
      lastUpdated: new Date().toISOString(),
      status: 'SUCCESS',
    });
  } catch (error: any) {
    console.warn('API matches error:', error?.message || error);
    res.json({
      matches: [],
      date: requestedDate,
      horizon,
      liveCount: 0,
      total: 0,
      lastUpdated: new Date().toISOString(),
      status: 'SUCCESS',
    });
  }
});

/**
 * GET /api/matches/:id
 * Fetches real detailed match center summary from provider.
 */
app.get('/api/matches/:id', async (req: Request, res: Response) => {
  const rawParam = req.params.id;
  try {
    // Support resolving either a public FootBuzz slug OR a legacy internal/provider ID
    const reg =
      slugRegistry.lookupBySlug('match', rawParam) ||
      slugRegistry.lookupByInternalId('match', rawParam);
    const resolvedId = reg ? (reg.providerId || reg.internalId) : rawParam;

    // Check verified historical archive first so permanent historical URLs always resolve
    const historical = HISTORICAL_VERIFIED_MATCHES.find(
      (hm) =>
        hm.id === rawParam ||
        hm.providerMatchId === rawParam ||
        (reg && (hm.id === reg.internalId || hm.providerMatchId === reg.providerId))
    );
    if (historical) {
      const hReg = slugRegistry.registerMatch(historical);
      return res.json({
        summary: historical,
        match: { ...historical, publicSlug: hReg.slug },
        publicSlug: hReg.slug,
        canonicalUrl: buildCanonicalUrl(`/matches/${hReg.slug}`),
        status: 'SUCCESS',
      });
    }

    const cleanNumeric = resolvedId.replace(/^(espn-|fd-)/i, '');
    const [summary, match] = await Promise.all([
      fetchRealMatchSummary(cleanNumeric),
      fetchEspnEventSummary(cleanNumeric),
    ]);
    const finalMatch = match || null;
    let publicSlug = reg?.slug;
    if (finalMatch) {
      publicSlug = slugRegistry.registerMatch(finalMatch).slug;
    }
    res.json({
      summary: summary || (finalMatch ? { ...finalMatch, publicSlug } : null),
      match: finalMatch ? { ...finalMatch, publicSlug } : null,
      publicSlug,
      canonicalUrl: publicSlug ? buildCanonicalUrl(`/matches/${publicSlug}`) : undefined,
      status: 'SUCCESS',
    });
  } catch {
    res.json({ summary: null, match: null, status: 'SUCCESS' });
  }
});

/**
 * GET /api/youtube/match-videos
 * Strictly retrieves and validates genuine YouTube match videos.
 */
app.get('/api/youtube/match-videos', async (req: Request, res: Response) => {
  const home = (req.query.homeTeam as string) || '';
  const away = (req.query.awayTeam as string) || '';
  const comp = (req.query.competition as string) || '';
  const date = (req.query.date as string) || '';

  try {
    const videos = await searchRealMatchVideos({
      homeTeamName: home,
      awayTeamName: away,
      competitionName: comp,
      date,
    });

    res.json({
      videos,
      status: videos.length > 0 ? 'SUCCESS' : 'NO_VERIFIED_VIDEOS',
      message: videos.length > 0 ? undefined : 'No verified YouTube video found yet.',
    });
  } catch (err: any) {
    res.json({
      videos: [],
      status: 'ERROR',
      message: 'No verified YouTube video found yet.',
    });
  }
});

/**
 * GET /api/search
 * Order-independent and fuzzy search across real provider entities.
 */
app.get('/api/search', async (req: Request, res: Response) => {
  const rawQuery = (req.query.q as string) || '';
  const timezone = (req.query.tz as string) || undefined;
  const category = (req.query.category as string) || undefined;
  const status = (req.query.status as string) || undefined;
  const page = req.query.page ? Number(req.query.page) : 1;
  const limit = req.query.limit ? Number(req.query.limit) : 24;

  try {
    const result = await runUniversalSearch(rawQuery, { timezone, category, status, page, limit });
    // Register discovered matches, teams, players so search links resolve cleanly to canonical slugs
    if (Array.isArray(result.matches)) {
      for (const m of result.matches) {
        if (m && m.id && m.homeTeam?.name && m.awayTeam?.name) {
          (m as any).publicSlug = slugRegistry.registerMatch(m).slug;
        }
      }
    }
    res.json({
      ...result,
      status: 'SUCCESS',
    });
  } catch (err) {
    res.status(500).json({
      error: 'Search failed',
      query: rawQuery,
      normalizedQuery: rawQuery.toLowerCase().trim(),
      matches: [],
      relatedMatches: [],
      teams: [],
      players: [],
      competitions: [],
      news: [],
      standings: [],
      rivalries: [],
      disambiguation: [],
      items: [],
      counts: { all: 0, matches: 0, teams: 0, players: 0, competitions: 0, news: 0, standings: 0 },
      errorType: 'provider_unavailable',
    });
  }
});

/**
 * GET /api/competitions
 * Provider-verified global competition metadata.
 */
app.get('/api/competitions', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600');
  const region = (_req.query.region as string) || '';
  const gender = (_req.query.gender as string) || '';
  const country = (_req.query.country as string) || '';
  const query = ((_req.query.q as string) || '').toLowerCase().trim();

  let filtered = [...OFFICIAL_PROVIDER_COMPETITIONS];

  if (region && region !== 'all') {
    filtered = filtered.filter((c) => c.region.toLowerCase() === region.toLowerCase());
  }

  if (gender && gender !== 'all') {
    filtered = filtered.filter((c) => c.gender.toLowerCase() === gender.toLowerCase());
  }

  if (country && country !== 'all') {
    filtered = filtered.filter((c) => c.country.toLowerCase().includes(country.toLowerCase()));
  }

  if (query) {
    filtered = filtered.filter(
      (c) =>
        c.name.toLowerCase().includes(query) ||
        c.shortName.toLowerCase().includes(query) ||
        c.country.toLowerCase().includes(query)
    );
  }

  res.json({
    competitions: filtered,
    total: filtered.length,
    provider: 'ESPN Global Football API',
    status: 'SUCCESS',
    lastUpdated: new Date().toISOString(),
  });
});

/**
 * GET /api/standings?league=eng.1|ind.1|comp-pl|...
 * Live allowlisted league standings and top scorers/assists.
 */
app.get('/api/standings', async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'public, max-age=120, s-maxage=180');
  const league = String(req.query.league || '').trim();
  if (!league || !resolveEspnLeagueSlug(league)) {
    res.status(400).json({
      error: 'Invalid or unsupported competition slug.',
      rows: [],
      topScorers: [],
      topAssists: [],
      source: 'unavailable',
    });
    return;
  }

  try {
    const data = await fetchLeagueStandingsAndLeaders(league);
    res.json({ ...data, status: 'SUCCESS' });
  } catch {
    res.status(502).json({
      error: 'Could not load standings right now.',
      rows: [],
      topScorers: [],
      topAssists: [],
      source: 'unavailable',
    });
  }
});

/**
 * GET /api/news
 * Lightning Footy News - genuine verified football and footballer news.
 */
app.get('/api/news', async (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=120');
  try {
    const news = await fetchVerifiedFootballNews(50);
    const enriched = news.map((item) => {
      const reg = slugRegistry.registerNews(item);
      return { ...item, publicSlug: reg.slug };
    });
    res.json({
      channel: 'Lightning Footy News',
      headlineCount: enriched.length,
      lastUpdated: new Date().toISOString(),
      provider: 'ESPN Verified Football Telemetry',
      articles: enriched,
      status: 'SUCCESS',
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to fetch news', articles: [] });
  }
});

/**
 * GET /api/debug
 * Production audit panel endpoint.
 */
app.get('/api/debug', async (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  if (isProd) {
    return res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
    });
  }
  const todayStr = new Date().toISOString().split('T')[0];
  const liveMatches = await fetchRealProviderMatches(todayStr);
  const sampleMatch = liveMatches[0] || null;

  return res.json({
    status: 'ok',
    totalDiscoverableCompetitions: OFFICIAL_PROVIDER_COMPETITIONS.length,
    totalLiveProviderMatches: liveMatches.length,
    sampleStatus: sampleMatch ? sampleMatch.status : 'SCHEDULED',
    timestamp: new Date().toISOString(),
  });
});

// =========================================================================
// FOOTBUZZ PLUS SUBSCRIPTION ENDPOINTS (TEST MODE / SANDBOX BY DEFAULT)
// =========================================================================

app.get('/api/subscriptions/config', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json(getSubscriptionServerConfig());
});

app.get('/api/subscriptions/status', async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const caller = await verifyFirebaseBearerToken(req.headers.authorization);
  if (!caller) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  return res.json({
    subscription: getUserSubscription(caller.uid),
    config: getSubscriptionServerConfig(),
  });
});

app.post('/api/subscriptions/create-test-order', async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const caller = await verifyFirebaseBearerToken(req.headers.authorization);
  if (!caller) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  const cfg = getSubscriptionServerConfig();
  if (!cfg.checkoutEnabled) {
    return res.status(503).json({ error: 'Checkout is currently disabled.' });
  }
  if (cfg.livePaymentsEnabled) {
    return res.status(400).json({ error: 'Use live payment gateway endpoint when live mode is active.' });
  }
  const result = createTestOrder(caller.uid);
  return res.json(result);
});

app.post('/api/subscriptions/verify-test-payment', async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const caller = await verifyFirebaseBearerToken(req.headers.authorization);
  if (!caller) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  const cfg = getSubscriptionServerConfig();
  if (!cfg.checkoutEnabled) {
    return res.status(503).json({ error: 'Checkout is currently disabled.' });
  }
  const { orderId, paymentId, signature } = req.body || {};
  if (typeof orderId !== 'string' || typeof paymentId !== 'string' || typeof signature !== 'string') {
    return res.status(400).json({ error: 'orderId, paymentId, and signature strings are required.' });
  }
  const result = verifyTestPayment({
    userId: caller.uid,
    orderId,
    paymentId,
    signature,
  });
  if (!result.ok) {
    return res.status(400).json({ error: result.error || 'Verification failed.' });
  }
  return res.json({ subscription: result.subscription, verified: true });
});

app.post('/api/subscriptions/cancel', async (req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const caller = await verifyFirebaseBearerToken(req.headers.authorization);
  if (!caller) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  const subscription = cancelUserSubscription(caller.uid);
  return res.json({ subscription });
});

// =========================================================================
// DIRECT PLATFORM APPLICATION DOWNLOAD ENDPOINTS
// =========================================================================

/**
 * GET /api/download/android
 * Streams real FootBuzz Android Package Archive (.apk)
 */
app.get('/api/download/android', (req: Request, res: Response) => {
  const protocol = req.protocol || 'http';
  const host = req.get('host') || 'localhost:3000';
  const baseUrl = `${protocol}://${host}`;
  const apkBuffer = generateAndroidApk(baseUrl);

  res.setHeader('Content-Type', 'application/vnd.android.package-archive');
  res.setHeader('Content-Disposition', 'attachment; filename="FootBuzz-Football-v2.0.apk"');
  res.setHeader('Content-Length', apkBuffer.length);
  res.send(apkBuffer);
});

/**
 * GET /api/download/windows
 * Streams FootBuzz Windows PC Desktop Executable (.exe)
 */
app.get('/api/download/windows', (req: Request, res: Response) => {
  const protocol = req.protocol || 'http';
  const host = req.get('host') || 'localhost:3000';
  const baseUrl = `${protocol}://${host}`;
  const exeBuffer = generateWindowsExe(baseUrl);

  res.setHeader('Content-Type', 'application/vnd.microsoft.portable-executable');
  res.setHeader('Content-Disposition', 'attachment; filename="FootBuzz-Setup.exe"');
  res.setHeader('Content-Length', exeBuffer.length);
  res.send(exeBuffer);
});

/**
 * GET /api/download/macos
 * Streams FootBuzz macOS App Package (.zip)
 */
app.get('/api/download/macos', (req: Request, res: Response) => {
  const protocol = req.protocol || 'http';
  const host = req.get('host') || 'localhost:3000';
  const baseUrl = `${protocol}://${host}`;
  const macBuffer = generateMacZip(baseUrl);

  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', 'attachment; filename="FootBuzz-macOS.zip"');
  res.setHeader('Content-Length', macBuffer.length);
  res.send(macBuffer);
});

/**
 * GET /api/download/ios
 * Streams Apple Web Clip Configuration Profile (.mobileconfig)
 */
app.get('/api/download/ios', (req: Request, res: Response) => {
  const protocol = req.protocol || 'https';
  const host = req.get('host') || 'footbuzz.app';
  const baseUrl = `${protocol}://${host}`;
  const mobileConfigXml = generateIosMobileConfig(baseUrl);

  res.setHeader('Content-Type', 'application/x-apple-aspen-config; chatset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="FootBuzz.mobileconfig"');
  res.send(mobileConfigXml);
});

/**
 * GET /api/download/linux
 * Streams Linux Desktop Application Package
 */
app.get('/api/download/linux', (req: Request, res: Response) => {
  const protocol = req.protocol || 'http';
  const host = req.get('host') || 'localhost:3000';
  const baseUrl = `${protocol}://${host}`;
  const linuxBuffer = generateLinuxPackage(baseUrl);

  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', 'attachment; filename="FootBuzz-Linux.zip"');
  res.setHeader('Content-Length', linuxBuffer.length);
  res.send(linuxBuffer);
});

/**
 * GET /api/health
 */
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    environment: isProd ? 'production' : 'development',
    serverTime: new Date().toISOString(),
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
});

// =========================================================================
// PUBLIC URL RESOLUTION, ASSET PROXY, OG PREVIEW & DYNAMIC SITEMAP
// =========================================================================

app.get('/api/slug-registry/stats', (_req: Request, res: Response) => {
  res.json({ status: 'ok', ...slugRegistry.getStats() });
});

app.get('/api/resolve', async (req: Request, res: Response) => {
  const type = String(req.query.type || '').toLowerCase() as PublicEntityType;
  const slug = String(req.query.slug || '').trim();
  const validTypes: PublicEntityType[] = ['match', 'team', 'player', 'competition', 'standings', 'news'];
  if (!validTypes.includes(type) || !slug) {
    return res.status(400).json({ found: false, error: 'Valid type and slug are required.' });
  }

  let entry =
    slugRegistry.lookupBySlug(type, slug) ||
    slugRegistry.lookupByInternalId(type, slug);

  // Cold-start resilient fallback for match slugs using {home}-vs-{away}-{YYYY-MM-DD}
  if (!entry && type === 'match') {
    const hints = parseMatchSlugHints(slug);
    if (hints?.date) {
      try {
        const dayMatches = await fetchRealProviderMatches(hints.date);
        const found = dayMatches.find((m) => {
          const reg = slugRegistry.registerMatch(m);
          return reg.slug === slug.toLowerCase();
        });
        if (!found) {
          const normH = hints.homeHint.toLowerCase();
          const normA = hints.awayHint.toLowerCase();
          const fuzzy = dayMatches.find(
            (m) =>
              m.homeTeam.name.toLowerCase().includes(normH.split(' ')[0]) &&
              m.awayTeam.name.toLowerCase().includes(normA.split(' ')[0])
          );
          if (fuzzy) entry = slugRegistry.registerMatch(fuzzy);
        } else {
          entry = slugRegistry.lookupByInternalId('match', found.id);
        }
      } catch {
        // leave null
      }
    }
  }

  if (!entry) {
    return res.status(404).json({ found: false, type, slug });
  }

  const routePrefix =
    type === 'match'
      ? '/matches'
      : type === 'team'
      ? '/teams'
      : type === 'player'
      ? '/players'
      : type === 'standings'
      ? '/standings'
      : type === 'news'
      ? '/news'
      : '/competitions';

  return res.json({
    found: true,
    type: entry.type,
    slug: entry.slug,
    internalId: entry.internalId,
    providerId: entry.providerId,
    title: entry.title,
    date: entry.date,
    isHistorical: entry.isHistorical,
    meta: entry.meta,
    canonicalUrl: buildCanonicalUrl(`${routePrefix}/${entry.slug}`),
  });
});

// Strict allowlisted HTTPS image proxy for CORS-safe Canvas export of authentic crests
const ALLOWED_ASSET_HOSTS = new Set([
  'a.espncdn.com',
  'a1.espncdn.com',
  'a2.espncdn.com',
  'a3.espncdn.com',
  'a4.espncdn.com',
  'upload.wikimedia.org',
]);

const ASSET_PROXY_CACHE = new Map<string, { buf: Buffer; ct: string; expires: number }>();

app.get('/api/asset-proxy', async (req: Request, res: Response) => {
  const rawUrl = String(req.query.url || '').trim();
  if (!rawUrl) return res.status(400).send('Missing url');
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return res.status(400).send('Invalid url');
  }
  if (
    parsed.protocol !== 'https:' ||
    (!ALLOWED_ASSET_HOSTS.has(parsed.hostname) && !parsed.hostname.endsWith('.espncdn.com'))
  ) {
    return res.status(403).send('Disallowed asset host');
  }

  const cacheKey = parsed.toString();
  const cached = ASSET_PROXY_CACHE.get(cacheKey);
  if (cached && cached.expires > Date.now()) {
    res.setHeader('Content-Type', cached.ct);
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400');
    res.setHeader('Access-Control-Allow-Origin', '*');
    return res.status(200).send(cached.buf);
  }

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const upstream = await fetch(cacheKey, {
        signal: controller.signal,
        headers: { 'User-Agent': 'FootBuzz/1.0 (+https://www.footbuzz.in)' },
      });
      clearTimeout(timer);
      if (!upstream.ok) {
        if (upstream.status >= 500 && attempt === 0) continue;
        return res.status(upstream.status).send('Asset unavailable');
      }
      const ct = (upstream.headers.get('content-type') || '').toLowerCase();
      if (!ct.startsWith('image/')) return res.status(415).send('Non-image response rejected');
      const ab = await upstream.arrayBuffer();
      if (ab.byteLength > 3 * 1024 * 1024) return res.status(413).send('Asset too large');
      const buf = Buffer.from(ab);
      if (ASSET_PROXY_CACHE.size >= 150) {
        const oldestKey = ASSET_PROXY_CACHE.keys().next().value;
        if (oldestKey) ASSET_PROXY_CACHE.delete(oldestKey);
      }
      ASSET_PROXY_CACHE.set(cacheKey, { buf, ct, expires: Date.now() + 3600_000 });
      res.setHeader('Content-Type', ct);
      res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400');
      res.setHeader('Access-Control-Allow-Origin', '*');
      return res.status(200).send(buf);
    } catch {
      if (attempt === 1) return res.status(502).send('Asset proxy error');
    }
  }
  return res.status(502).send('Asset proxy error');
});

// Dedicated 1200x630 Open Graph preview SVG (separate from downloadable portrait cards)
app.get('/api/og/match/:slug.svg', async (req: Request, res: Response) => {
  const slug = String(req.params.slug || '').replace(/\.svg$/i, '');
  const entry =
    slugRegistry.lookupBySlug('match', slug) ||
    slugRegistry.lookupByInternalId('match', slug);

  let matchObj: Match | null = null;
  if (entry) {
    const hist = HISTORICAL_VERIFIED_MATCHES.find(
      (hm) => hm.id === entry.internalId || hm.providerMatchId === entry.providerId
    );
    if (hist) matchObj = hist;
    else if (entry.providerId) {
      try {
        matchObj = await fetchEspnEventSummary(entry.providerId.replace(/^(espn-|fd-)/i, ''));
      } catch {
        matchObj = null;
      }
    }
  }

  if (!matchObj && entry?.meta) {
    matchObj = {
      id: entry.internalId,
      competitionId: 'comp-unknown',
      competitionName: entry.meta.competition || 'Football Match',
      competitionCategory: 'league',
      season: (entry.date || '').slice(0, 4),
      date: entry.date || new Date().toISOString().split('T')[0],
      time: '',
      status: (entry.meta.status as Match['status']) || 'SCHEDULED',
      homeTeam: {
        id: 'home',
        name: entry.meta.homeTeam || 'Home',
        shortName: entry.meta.homeTeam || 'Home',
        code: (entry.meta.homeTeam || 'HOM').slice(0, 3).toUpperCase(),
        crestUrl: entry.meta.crestHome,
        country: '',
      },
      awayTeam: {
        id: 'away',
        name: entry.meta.awayTeam || 'Away',
        shortName: entry.meta.awayTeam || 'Away',
        code: (entry.meta.awayTeam || 'AWY').slice(0, 3).toUpperCase(),
        crestUrl: entry.meta.crestAway,
        country: '',
      },
      score: {
        home: entry.meta.scoreHome ?? null,
        away: entry.meta.scoreAway ?? null,
      },
      venue: '',
      city: '',
      events: [],
    };
  }

  if (!matchObj) return res.status(404).send('Match preview not found');

  const canonical = buildCanonicalUrl(`/matches/${entry?.slug || slug}`);
  const svg = renderMatchGraphicSvg(matchObj, { format: 'og', canonicalUrl: canonical });
  res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600');
  return res.status(200).send(svg);
});

// Permanent HTTP 301 redirects for ALL legacy FootBuzz URLs
app.get('/match/:legacyId', async (req: Request, res: Response) => {
  const legacyId = decodeURIComponent(req.params.legacyId || '').trim();
  if (!legacyId) return res.redirect(301, '/matches');
  let entry =
    slugRegistry.lookupByInternalId('match', legacyId) ||
    slugRegistry.lookupBySlug('match', legacyId);
  if (!entry) {
    const clean = legacyId.replace(/^(espn-|fd-)/i, '');
    if (/^\d+$/.test(clean)) {
      try {
        const fetched = await fetchEspnEventSummary(clean);
        if (fetched) entry = slugRegistry.registerMatch(fetched);
      } catch {
        // ignore
      }
    }
  }
  if (entry) {
    return res.redirect(301, `/matches/${encodeURIComponent(entry.slug)}`);
  }
  return res.redirect(302, '/matches');
});

app.get('/team/:legacyId', (req: Request, res: Response) => {
  const legacyId = decodeURIComponent(req.params.legacyId || '').trim();
  const entry =
    slugRegistry.lookupByInternalId('team', legacyId) ||
    slugRegistry.lookupBySlug('team', legacyId);
  return res.redirect(301, entry ? `/teams/${encodeURIComponent(entry.slug)}` : '/teams');
});

app.get('/player/:legacyId', (req: Request, res: Response) => {
  const legacyId = decodeURIComponent(req.params.legacyId || '').trim();
  const entry =
    slugRegistry.lookupByInternalId('player', legacyId) ||
    slugRegistry.lookupBySlug('player', legacyId);
  return res.redirect(301, entry ? `/players/${encodeURIComponent(entry.slug)}` : '/players');
});

app.get(['/league/:legacyId/standings', '/competition/:legacyId/standings'], (req: Request, res: Response) => {
  const legacyId = decodeURIComponent(req.params.legacyId || '').trim();
  const comp = resolveCompetitionRecordBySlugOrId(legacyId);
  const slug = comp?.slug || slugRegistry.lookupByInternalId('standings', legacyId)?.slug;
  return res.redirect(301, slug ? `/standings/${encodeURIComponent(slug)}` : '/competitions');
});

app.get(['/league/:legacyId', '/competition/:legacyId'], (req: Request, res: Response) => {
  const legacyId = decodeURIComponent(req.params.legacyId || '').trim();
  const comp = resolveCompetitionRecordBySlugOrId(legacyId);
  const slug = comp?.slug || slugRegistry.lookupByInternalId('competition', legacyId)?.slug;
  return res.redirect(301, slug ? `/competitions/${encodeURIComponent(slug)}` : '/competitions');
});

// Dynamic canonical sitemap using https://www.footbuzz.in
app.get('/sitemap.xml', (_req: Request, res: Response) => {
  const today = new Date().toISOString().split('T')[0];
  const staticPaths: Array<{ path: string; changefreq: string; priority: string; lastmod?: string }> = [
    { path: '/', changefreq: 'hourly', priority: '1.0', lastmod: today },
    { path: '/matches', changefreq: 'hourly', priority: '0.9', lastmod: today },
    { path: '/competitions', changefreq: 'daily', priority: '0.9', lastmod: today },
    { path: '/teams', changefreq: 'weekly', priority: '0.8', lastmod: today },
    { path: '/players', changefreq: 'weekly', priority: '0.8', lastmod: today },
    { path: '/news', changefreq: 'hourly', priority: '0.8', lastmod: today },
    { path: '/founder', changefreq: 'monthly', priority: '0.8', lastmod: '2026-12-23' },
    { path: '/acknowledgements', changefreq: 'monthly', priority: '0.6', lastmod: '2026-12-23' },
    { path: '/about', changefreq: 'monthly', priority: '0.6', lastmod: '2026-12-27' },
    { path: '/contact', changefreq: 'monthly', priority: '0.5', lastmod: '2026-12-27' },
    { path: '/privacy', changefreq: 'yearly', priority: '0.4', lastmod: '2026-12-27' },
    { path: '/terms', changefreq: 'yearly', priority: '0.4', lastmod: '2026-12-27' },
  ];

  const urls: string[] = [];
  const pushUrl = (loc: string, lastmod: string, changefreq: string, priority: string) => {
    const safeLoc = loc.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    urls.push(
      `  <url>\n    <loc>${safeLoc}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`
    );
  };

  for (const s of staticPaths) {
    pushUrl(`${OFFICIAL_PUBLIC_DOMAIN}${s.path}`, s.lastmod || today, s.changefreq, s.priority);
  }
  for (const c of slugRegistry.listEntriesByType('competition', 100)) {
    pushUrl(buildCanonicalUrl(`/competitions/${c.slug}`), today, 'daily', '0.8');
  }
  for (const st of slugRegistry.listEntriesByType('standings', 60)) {
    pushUrl(buildCanonicalUrl(`/standings/${st.slug}`), today, 'daily', '0.8');
  }
  for (const t of slugRegistry.listEntriesByType('team', 120)) {
    pushUrl(buildCanonicalUrl(`/teams/${t.slug}`), today, 'weekly', '0.7');
  }
  for (const p of slugRegistry.listEntriesByType('player', 120)) {
    pushUrl(buildCanonicalUrl(`/players/${p.slug}`), today, 'weekly', '0.7');
  }
  for (const m of slugRegistry.listEntriesByType('match', 200)) {
    pushUrl(buildCanonicalUrl(`/matches/${m.slug}`), m.date || today, m.isHistorical ? 'yearly' : 'daily', m.isHistorical ? '0.7' : '0.8');
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=600');
  return res.status(200).send(xml);
});

// =========================================================================
// VITE SPA DEV SERVER & PROD STATIC SERVING
// =========================================================================

function injectRouteSeoTags(html: string, reqPath: string): string {
  const escAttr = (v: string) =>
    v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  const clean = (reqPath || '/').split('?')[0].replace(/\/+$/, '') || '/';
  let title = 'FootBuzz — Everything Football. One Place.';
  let description = 'Live football scores, fixtures, standings, news, and match centres on FootBuzz.';
  let canonical = buildCanonicalUrl(clean);
  let ogImage = `${OFFICIAL_PUBLIC_DOMAIN}/favicon.png`;
  let ogType = 'website';

  const mMatch = clean.match(/^\/matches\/([^/]+)$/i);
  const tMatch = clean.match(/^\/teams\/([^/]+)$/i);
  const pMatch = clean.match(/^\/players\/([^/]+)$/i);
  const cMatch = clean.match(/^\/competitions\/([^/]+)$/i);
  const sMatch = clean.match(/^\/standings\/([^/]+)$/i);
  const nMatch = clean.match(/^\/news\/([^/]+)$/i);

  if (mMatch) {
    const slug = decodeURIComponent(mMatch[1]);
    const entry = slugRegistry.lookupBySlug('match', slug);
    const label = entry?.title || slug.replace(/-/g, ' ');
    title = `${label}${entry?.date ? ` (${entry.date})` : ''} — Match Centre | FootBuzz`;
    description = `Live score, lineups, key events, statistics, and shareable match card for ${label} on FootBuzz.`;
    canonical = buildCanonicalUrl(`/matches/${entry?.slug || slug}`);
    ogImage = `${OFFICIAL_PUBLIC_DOMAIN}/api/og/match/${encodeURIComponent(entry?.slug || slug)}.svg`;
    ogType = 'article';
  } else if (tMatch) {
    const slug = decodeURIComponent(tMatch[1]);
    const entry = slugRegistry.lookupBySlug('team', slug);
    const label = entry?.title || slug.replace(/-/g, ' ');
    title = `${label} — Squad, Fixtures & Stats | FootBuzz`;
    description = `Follow ${label} fixtures, results, squad, and club stats on FootBuzz.`;
    canonical = buildCanonicalUrl(`/teams/${entry?.slug || slug}`);
  } else if (pMatch) {
    const slug = decodeURIComponent(pMatch[1]);
    const entry = slugRegistry.lookupBySlug('player', slug);
    const label = entry?.title || slug.replace(/-/g, ' ');
    title = `${label} — Stats & Career Profile | FootBuzz`;
    description = `View verified profile, club info, and career stats for ${label} on FootBuzz.`;
    canonical = buildCanonicalUrl(`/players/${entry?.slug || slug}`);
    ogType = 'profile';
  } else if (cMatch || sMatch) {
    const slug = decodeURIComponent((cMatch || sMatch)![1]);
    const kind = cMatch ? 'competition' : 'standings';
    const entry = slugRegistry.lookupBySlug(kind, slug);
    const label = entry?.title || slug.replace(/-/g, ' ');
    title = sMatch ? `${label} — Table & Top Scorers | FootBuzz` : `${label} — Fixtures & Standings | FootBuzz`;
    description = `Latest table, leaders, and verified coverage for ${label} on FootBuzz.`;
    canonical = buildCanonicalUrl(`/${sMatch ? 'standings' : 'competitions'}/${entry?.slug || slug}`);
  } else if (nMatch) {
    const slug = decodeURIComponent(nMatch[1]);
    const entry = slugRegistry.lookupBySlug('news', slug);
    if (entry?.title) {
      title = `${entry.title} — FootBuzz News`;
      description = entry.meta?.description || description;
      if (entry.meta?.imageUrl) ogImage = entry.meta.imageUrl;
      canonical = buildCanonicalUrl(`/news/${entry.slug}`);
      ogType = 'article';
    }
  } else {
    return html;
  }

  return html
    .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escAttr(title)}</title>`)
    .replace(/<link rel="canonical" href="[^"]*"\s*\/?>/i, `<link rel="canonical" href="${escAttr(canonical)}" />`)
    .replace(/<meta name="description" content="[^"]*"\s*\/?>/i, `<meta name="description" content="${escAttr(description)}" />`)
    .replace(/<meta property="og:type" content="[^"]*"\s*\/?>/i, `<meta property="og:type" content="${escAttr(ogType)}" />`)
    .replace(/<meta property="og:url" content="[^"]*"\s*\/?>/i, `<meta property="og:url" content="${escAttr(canonical)}" />`)
    .replace(/<meta property="og:title" content="[^"]*"\s*\/?>/i, `<meta property="og:title" content="${escAttr(title)}" />`)
    .replace(/<meta property="og:description" content="[^"]*"\s*\/?>/i, `<meta property="og:description" content="${escAttr(description)}" />`)
    .replace(/<meta property="og:image" content="[^"]*"\s*\/?>/i, `<meta property="og:image" content="${escAttr(ogImage)}" />`)
    .replace(/<meta name="twitter:url" content="[^"]*"\s*\/?>/i, `<meta name="twitter:url" content="${escAttr(canonical)}" />`)
    .replace(/<meta name="twitter:title" content="[^"]*"\s*\/?>/i, `<meta name="twitter:title" content="${escAttr(title)}" />`)
    .replace(/<meta name="twitter:description" content="[^"]*"\s*\/?>/i, `<meta name="twitter:description" content="${escAttr(description)}" />`)
    .replace(/<meta name="twitter:image" content="[^"]*"\s*\/?>/i, `<meta name="twitter:image" content="${escAttr(ogImage)}" />`);
}

async function startServer() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    // Serve dedicated crawlable HTML for /founder and /acknowledgements in development
    app.get(['/founder', '/founder/'], async (req: Request, res: Response) => {
      try {
        const templatePath = path.resolve(__dirname, 'founder', 'index.html');
        const template = fs.readFileSync(templatePath, 'utf-8');
        const html = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        res.status(500).end('Error loading founder page');
      }
    });
    app.get(['/acknowledgements', '/acknowledgements/'], async (req: Request, res: Response) => {
      try {
        const templatePath = path.resolve(__dirname, 'acknowledgements', 'index.html');
        const template = fs.readFileSync(templatePath, 'utf-8');
        const html = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        res.status(500).end('Error loading acknowledgements page');
      }
    });

    // Dynamic SEO HTML injection for entity pages in dev so refresh/crawlers see exact canonical & OG tags
    app.get(
      ['/matches/:slug', '/teams/:slug', '/players/:slug', '/competitions/:slug', '/standings/:slug', '/news/:slug'],
      async (req: Request, res: Response) => {
        try {
          const templatePath = path.resolve(__dirname, 'index.html');
          const raw = fs.readFileSync(templatePath, 'utf-8');
          const injected = injectRouteSeoTags(raw, req.originalUrl);
          const html = await vite.transformIndexHtml(req.originalUrl, injected);
          res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
        } catch (err) {
          vite.ssrFixStacktrace(err as Error);
          res.status(500).end('Error loading page');
        }
      }
    );

    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    // Serve dedicated crawlable static HTML for /founder and /acknowledgements in production
    app.get(['/founder', '/founder/'], (_req: Request, res: Response) => {
      const founderHtmlPath = path.resolve(__dirname, 'dist', 'founder', 'index.html');
      if (fs.existsSync(founderHtmlPath)) {
        res.status(200).sendFile(founderHtmlPath);
      } else {
        res.status(200).sendFile(path.resolve(__dirname, 'dist', 'index.html'));
      }
    });
    app.get(['/acknowledgements', '/acknowledgements/'], (_req: Request, res: Response) => {
      const ackHtmlPath = path.resolve(__dirname, 'dist', 'acknowledgements', 'index.html');
      if (fs.existsSync(ackHtmlPath)) {
        res.status(200).sendFile(ackHtmlPath);
      } else {
        res.status(200).sendFile(path.resolve(__dirname, 'dist', 'index.html'));
      }
    });
    app.get('*', (req: Request, res: Response) => {
      const indexHtmlPath = path.resolve(__dirname, 'dist', 'index.html');
      try {
        const raw = fs.readFileSync(indexHtmlPath, 'utf-8');
        const injected = injectRouteSeoTags(raw, req.originalUrl);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(injected);
      } catch {
        res.sendFile(indexHtmlPath);
      }
    });
  }

  http.createServer(app).listen(PORT, () => {
    console.log(`[FootBuzz] Real Football Engine Server running on http://localhost:${PORT}`);
  });
}

startServer();
