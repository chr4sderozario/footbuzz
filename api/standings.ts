import type { VercelRequest, VercelResponse } from '@vercel/node';
import { fetchLeagueStandingsAndLeaders, resolveEspnLeagueSlug } from '../src/server/standingsService.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'public, s-maxage=180, stale-while-revalidate=300');
  res.setHeader('Access-Control-Allow-Origin', '*');

  const league = String(req.query.league || '').trim();
  if (!league || !resolveEspnLeagueSlug(league)) {
    return res.status(400).json({
      error: 'Invalid or unsupported competition slug.',
      rows: [],
      topScorers: [],
      topAssists: [],
      source: 'unavailable',
    });
  }

  try {
    const data = await fetchLeagueStandingsAndLeaders(league);
    return res.status(200).json({ ...data, status: 'SUCCESS' });
  } catch {
    return res.status(502).json({
      error: 'Could not load standings right now.',
      rows: [],
      topScorers: [],
      topAssists: [],
      source: 'unavailable',
    });
  }
}
