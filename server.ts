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

    res.json({
      matches: allMatches,
      date: requestedDate,
      horizon,
      liveCount,
      total: allMatches.length,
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
  const matchId = req.params.id;
  try {
    const [summary, match] = await Promise.all([
      fetchRealMatchSummary(matchId),
      fetchEspnEventSummary(matchId),
    ]);
    res.json({
      summary: summary || match,
      match,
      status: 'SUCCESS',
    });
  } catch (error: any) {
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
    res.json({
      channel: 'Lightning Footy News',
      headlineCount: news.length,
      lastUpdated: new Date().toISOString(),
      provider: 'ESPN Verified Football Telemetry',
      articles: news,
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
// VITE SPA DEV SERVER & PROD STATIC SERVING
// =========================================================================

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
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  http.createServer(app).listen(PORT, () => {
    console.log(`[FootBuzz] Real Football Engine Server running on http://localhost:${PORT}`);
  });
}

startServer();
