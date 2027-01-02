/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz News Page
 * Verified football stories with category filtering and deduplicated featured layout.
 */

import React, { useState, useEffect } from 'react';
import {
  Clock,
  ExternalLink,
  Search,
  RefreshCw,
  Share2,
  Newspaper,
} from 'lucide-react';
import { FootballNewsItem } from '../../types/football';
import { useApp } from '../../context/AppContext';
import { CategoryFilterBar } from '../common/CategoryFilterBar';
import { matchesCategoryFilter } from '../../utils/footballClassification';
import { getCanonicalNewsUrl } from '../../utils/urlArchitecture';

export const LightningNewsPage: React.FC = () => {
  const { addToast, preferredCategory, setPreferredCategory } = useApp();
  const [articles, setArticles] = useState<FootballNewsItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFootballer, setSelectedFootballer] = useState<string>('all');

  const fetchNews = () => {
    setLoading(true);
    fetch('/api/news')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.articles)) {
          setArticles(data.articles);
        }
        setLoading(false);
      })
      .catch((err) => {
        console.error('Error fetching FootBuzz news:', err);
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchNews();
  }, []);

  const footballersSet = new Set<string>();
  for (const a of articles) {
    if (a.footballer) footballersSet.add(a.footballer);
  }
  const topFootballers = Array.from(footballersSet);

  const filteredArticles = articles.filter((a) => {
    if (!matchesCategoryFilter(a.gender, preferredCategory)) {
      return false;
    }
    if (selectedFootballer !== 'all' && a.footballer !== selectedFootballer) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      return (
        a.headline.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q) ||
        (a.footballer && a.footballer.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const featured =
    filteredArticles.find((a) => a.id === selectedId) ||
    filteredArticles[0] ||
    null;

  // Exclude featured story so it never appears twice on the page
  const gridArticles = featured
    ? filteredArticles.filter((a) => a.id !== featured.id)
    : filteredArticles;

  const handleShare = (art: FootballNewsItem) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      const shareUrl = getCanonicalNewsUrl(art);
      navigator.clipboard.writeText(shareUrl);
      addToast('Story Link Copied', 'Canonical FootBuzz news link copied.', 'SUCCESS');
    }
  };

  return (
    <div className="space-y-6 pb-20 max-w-6xl mx-auto">
      {/* Header Banner */}
      <div className="bg-[#0B1210] rounded-2xl border border-[#1E2E28] p-6 sm:p-8 text-white">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-300">
              <Newspaper className="w-4 h-4" />
              <span>FootBuzz News Wire</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Football News &amp; Reports
            </h1>

            <p className="text-sm text-slate-300 max-w-xl leading-relaxed">
              Verified football reporting from official feeds. Stories are deduplicated automatically and ordered by publish time.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="px-4 py-2 rounded-xl bg-[#131F1B] border border-[#1E2E28] text-center">
              <div className="text-[11px] uppercase font-semibold text-slate-400">Stories</div>
              <div className="text-lg font-extrabold text-emerald-300 tabular-nums">{filteredArticles.length}</div>
            </div>

            <button
              type="button"
              onClick={fetchNews}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-[#131F1B] hover:bg-[#1C2D27] border border-[#1E2E28] text-white transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009270]"
              aria-label="Refresh news feed"
            >
              <RefreshCw className={`w-5 h-5 ${loading ? 'animate-spin text-emerald-300' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Category Filter */}
      <div className="space-y-4">
        <CategoryFilterBar value={preferredCategory} onChange={setPreferredCategory} />
      </div>

      {/* Search and Player Filters */}
      <div className="bg-white dark:bg-[#0B172A] rounded-2xl border border-slate-200 dark:border-slate-700/80 p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-500 dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search news & players..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white placeholder-slate-500 dark:placeholder-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009270]"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setSelectedFootballer('all')}
            className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009270] ${
              selectedFootballer === 'all'
                ? 'bg-[#009270] text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            All News ({articles.length})
          </button>
          {topFootballers.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setSelectedFootballer(f)}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009270] ${
                selectedFootballer === f
                  ? 'bg-[#F5A524] text-[#0B1210]'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Featured Story */}
      {featured && (
        <article className="rounded-2xl bg-white dark:bg-[#0B172A] border border-slate-200 dark:border-slate-700/80 p-5 sm:p-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            {featured.imageUrl && (
              <div className="lg:col-span-5 relative rounded-xl overflow-hidden bg-[#0B1210] aspect-video lg:aspect-[4/3]">
                <img
                  src={featured.imageUrl}
                  alt={featured.headline}
                  className="w-full h-full object-cover"
                />
                {featured.footballer && (
                  <div className="absolute top-3 left-3 px-2.5 py-1 rounded bg-[#F5A524] text-[#0B1210] font-bold text-xs">
                    {featured.footballer}
                  </div>
                )}
              </div>
            )}

            <div className={`space-y-3 ${featured.imageUrl ? 'lg:col-span-7' : 'lg:col-span-12'}`}>
              <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                <Clock className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                <span>
                  {new Date(featured.published).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </span>
                {featured.byline && <span>· {featured.byline}</span>}
              </div>

              <h2 className="text-xl sm:text-2xl font-extrabold text-[#0B1210] dark:text-white leading-snug">
                {featured.headline}
              </h2>

              <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed">
                {featured.description}
              </p>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <a
                  href={featured.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#009270] hover:bg-[#00745A] text-white font-semibold text-sm transition-colors inline-flex items-center gap-2 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009270]"
                >
                  <span>Read Report</span>
                  <ExternalLink className="w-4 h-4" />
                </a>

                <button
                  type="button"
                  onClick={() => handleShare(featured)}
                  className="min-h-[44px] px-4 py-2.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-sm transition-colors inline-flex items-center gap-1.5 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009270]"
                >
                  <Share2 className="w-4 h-4" />
                  <span>Share</span>
                </button>
              </div>
            </div>
          </div>
        </article>
      )}

      {/* Remaining News Grid (deduplicated from featured) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between pb-1 border-b border-slate-200 dark:border-slate-700/80 text-xs">
          <span className="font-bold uppercase tracking-wider text-slate-800 dark:text-slate-200">
            More Stories ({gridArticles.length})
          </span>
        </div>

        {gridArticles.length === 0 ? (
          <div className="p-10 text-center rounded-2xl bg-white dark:bg-[#0B172A] border border-slate-200 dark:border-slate-700/80 text-slate-600 dark:text-slate-400 text-sm">
            {loading ? 'Loading football news...' : 'No additional football news found matching your query.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {gridArticles.map((art) => (
              <article
                key={art.id}
                className="bg-white dark:bg-[#0B172A] rounded-2xl border border-slate-200 dark:border-slate-700/80 hover:border-[#009270] dark:hover:border-emerald-500 p-4 transition-colors flex flex-col justify-between space-y-3"
              >
                {art.imageUrl && (
                  <div className="relative rounded-xl overflow-hidden aspect-video bg-[#0B1210] shrink-0">
                    <img
                      src={art.imageUrl}
                      alt={art.headline}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                    {art.footballer && (
                      <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-[#F5A524] text-[#0B1210] font-bold text-[11px]">
                        {art.footballer}
                      </span>
                    )}
                  </div>
                )}

                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>{new Date(art.published).toLocaleDateString()}</span>
                  </div>

                  <h3 className="text-base font-bold text-[#0B1210] dark:text-white line-clamp-2 leading-snug">
                    {art.headline}
                  </h3>

                  <p className="text-sm text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                    {art.description}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedId(art.id);
                      window.scrollTo({ top: 120, behavior: 'smooth' });
                    }}
                    className="text-[#009270] dark:text-emerald-400 hover:underline cursor-pointer"
                  >
                    Preview
                  </button>
                  <a
                    href={art.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-slate-700 dark:text-slate-300 hover:text-[#009270] dark:hover:text-emerald-400 inline-flex items-center gap-1"
                  >
                    <span>Open</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
