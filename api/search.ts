import type { VercelRequest, VercelResponse } from '@vercel/node';
import { runUniversalSearch } from '../src/server/universalSearchService.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=60');
  res.setHeader('Access-Control-Allow-Origin', '*');

  const rawQuery = (req.query.q as string) || '';
  const timezone = (req.query.tz as string) || undefined;
  const category = (req.query.category as string) || undefined;
  const status = (req.query.status as string) || undefined;
  const page = req.query.page ? Number(req.query.page) : 1;
  const limit = req.query.limit ? Number(req.query.limit) : 24;

  try {
    const result = await runUniversalSearch(rawQuery, { timezone, category, status, page, limit });
    res.status(200).json({
      ...result,
      status: 'SUCCESS',
    });
  } catch {
    res.status(200).json({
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
      notice: 'Search is temporarily unavailable. Please try again shortly.',
      status: 'SUCCESS',
    });
  }
}
