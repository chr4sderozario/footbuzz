/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Lightning Footy News - Real Verified Football & Footballer News Provider
 */

import { FootballNewsItem } from '../types/football.js';
import { classifyFootballCategory } from '../utils/footballClassification.js';

// Prominent footballer names for tagging top footballer news
const TOP_FOOTBALLERS = [
  'Mbappé', 'Kylian Mbappé', 'Mbappe',
  'Messi', 'Lionel Messi',
  'Ronaldo', 'Cristiano Ronaldo',
  'Haaland', 'Erling Haaland',
  'Vinícius', 'Vinicius Jr', 'Vini Jr',
  'Bellingham', 'Jude Bellingham',
  'Yamal', 'Lamine Yamal',
  'Salah', 'Mohamed Salah',
  'Kane', 'Harry Kane',
  'De Bruyne', 'Kevin De Bruyne',
  'Saka', 'Bukayo Saka',
  'Rodri',
  'Foden', 'Phil Foden',
  'Palmer', 'Cole Palmer',
  'Sunil Chhetri', 'Chhetri',
  'Lewandowski', 'Robert Lewandowski',
  'Neymar',
  'Pedri',
  'Gavi',
  'Musiala', 'Jamal Musiala',
  'Wirtz', 'Florian Wirtz',
  'Son Heung-min', 'Son',
  'Mourinho', 'José Mourinho',
  'Guardiola', 'Pep Guardiola',
  'Arteta', 'Mikel Arteta',
  'Ancelotti', 'Carlo Ancelotti',
  'Slot', 'Arne Slot',
  'JJ Gabriel',
];

function normalizeNewsUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    parsed.search = '';
    parsed.hash = '';
    return parsed.toString().replace(/\/+$/, '').toLowerCase();
  } catch {
    return rawUrl.split('?')[0].split('#')[0].replace(/\/+$/, '').toLowerCase().trim();
  }
}

function normalizeHeadline(headline: string): string {
  return headline
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stableIdFromSeed(seed: string): string {
  let hash = 5381;
  for (let i = 0; i < seed.length; i++) {
    hash = ((hash << 5) + hash + seed.charCodeAt(i)) >>> 0;
  }
  return `news-${hash.toString(36)}`;
}

export async function fetchVerifiedFootballNews(limit: number = 40): Promise<FootballNewsItem[]> {
  const newsList: FootballNewsItem[] = [];
  const seenIds = new Set<string>();
  const seenUrls = new Set<string>();
  const seenHeadlines = new Set<string>();

  try {
    const urls = [
      `https://site.web.api.espn.com/apis/site/v2/sports/soccer/all/news?limit=${limit}`,
      `https://site.web.api.espn.com/apis/site/v2/sports/soccer/eng.1/news?limit=15`,
      `https://site.web.api.espn.com/apis/site/v2/sports/soccer/eng.w.1/news?limit=10`,
      `https://site.web.api.espn.com/apis/site/v2/sports/soccer/usa.nwsl/news?limit=10`,
    ];

    const responses = await Promise.all(
      urls.map((u) =>
        fetch(u, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (FootBuzz Football Platform)',
            Accept: 'application/json',
          },
        }).then((r) => (r.ok ? r.json() : { articles: [] })).catch(() => ({ articles: [] }))
      )
    );

    for (const data of responses) {
      if (Array.isArray(data.articles)) {
        for (const a of data.articles) {
          const headline = (a.headline || a.title || '').trim();
          const desc = (a.description || '').trim();
          if (!headline) continue;

          const rawLink = a.links?.web?.href || a.link || '';
          const id = String(
            a.id ||
              a.nowId ||
              stableIdFromSeed(rawLink ? normalizeNewsUrl(rawLink) : normalizeHeadline(headline))
          );

          const normalizedUrl = rawLink ? normalizeNewsUrl(rawLink) : '';
          const normalizedHead = normalizeHeadline(headline);

          if (seenIds.has(id)) continue;
          if (normalizedUrl && seenUrls.has(normalizedUrl)) continue;
          if (normalizedHead && seenHeadlines.has(normalizedHead)) continue;

          seenIds.add(id);
          if (normalizedUrl) seenUrls.add(normalizedUrl);
          if (normalizedHead) seenHeadlines.add(normalizedHead);

          // Detect if a top footballer is mentioned
          let footballer: string | undefined = undefined;
          const combinedText = `${headline} ${desc}`;
          for (const f of TOP_FOOTBALLERS) {
            const regex = new RegExp(`\\b${f}\\b`, 'i');
            if (regex.test(combinedText)) {
              footballer = f;
              break;
            }
          }

          const rawImg = a.images?.[0]?.url || a.images?.[0]?.href || undefined;
          const finalUrl = rawLink || `https://www.espn.com/soccer/story/_/id/${id}`;

          const categorySlug = a.categories?.find((c: any) => c.type === 'league')?.slug || '';
          const gender = classifyFootballCategory({
            competitionSlug: categorySlug,
            headline: combinedText,
          });

          newsList.push({
            id,
            headline,
            description: desc,
            published: a.published || a.lastModified || new Date().toISOString(),
            imageUrl: rawImg,
            url: finalUrl,
            byline: a.byline || 'ESPN Football',
            category: footballer ? 'Top Footballer' : (gender === 'WOMEN' ? "Women's Football" : (a.type || 'Breaking Football')),
            gender,
            footballer,
          });
        }
      }
    }
  } catch (err) {
    console.error('Lightning Footy News Fetch Error:', err);
  }

  // Sort by published timestamp descending
  newsList.sort((a, b) => new Date(b.published).getTime() - new Date(a.published).getTime());

  return newsList;
}
