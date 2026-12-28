import type { VercelRequest, VercelResponse } from '@vercel/node';
import { fetchEspnProviderMatches, isValidEspnMatch } from '../src/server/espnService.js';

export default async function handler(_req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate, max-age=0');
  res.setHeader('Access-Control-Allow-Origin', '*');

  if (process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production') {
    return res.status(200).json({
      status: 'ok',
      timestamp: new Date().toISOString(),
    });
  }

  const todayStr = new Date().toISOString().split('T')[0];
  const liveMatches = await fetchEspnProviderMatches(todayStr);
  const validMatches = liveMatches.filter(isValidEspnMatch);
  const sampleMatch = validMatches[0] || null;

  return res.status(200).json({
    status: 'ok',
    requestedDate: todayStr,
    totalLiveProviderMatches: validMatches.length,
    sampleStatus: sampleMatch ? sampleMatch.status : 'SCHEDULED',
    timestamp: new Date().toISOString(),
  });
}
