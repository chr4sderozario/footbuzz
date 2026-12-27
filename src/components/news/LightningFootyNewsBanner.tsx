/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Compact Non-Autoplaying 3-Headline Football News Strip
 */

import React, { useState, useEffect } from 'react';
import { Newspaper, ChevronRight } from 'lucide-react';
import { FootballNewsItem } from '../../types/football';
import { useApp } from '../../context/AppContext';

export const LightningFootyNewsBanner: React.FC<{
  articles?: FootballNewsItem[];
}> = ({ articles: articlesProp }) => {
  const { navigateTo } = useApp();
  const [fetchedArticles, setFetchedArticles] = useState<FootballNewsItem[]>([]);

  useEffect(() => {
    if (Array.isArray(articlesProp)) return;
    let isMounted = true;
    fetch('/api/news')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (isMounted && data && Array.isArray(data.articles)) {
          setFetchedArticles(data.articles);
        }
      })
      .catch(() => {
        // silent fail
      });
    return () => {
      isMounted = false;
    };
  }, [articlesProp]);

  const list = (articlesProp ?? fetchedArticles).slice(0, 3);
  if (list.length === 0) return null;

  return (
    <section
      aria-label="Top football headlines"
      className="rounded-2xl bg-[#0B1210] text-white border border-[#1E2E28] p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-300">
          <Newspaper className="w-4 h-4 shrink-0" />
          <span>Top Headlines</span>
        </div>
        <button
          type="button"
          onClick={() => navigateTo('lightning-news')}
          className="text-xs font-semibold text-emerald-300 hover:underline inline-flex items-center gap-0.5 cursor-pointer min-h-[32px] px-1 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009270]"
        >
          <span>All News</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {list.map((article) => (
          <a
            key={article.id}
            href={article.url}
            target="_blank"
            rel="noopener noreferrer"
            className="block p-3 rounded-xl bg-[#121D19] hover:bg-[#172620] border border-[#1E2E28] hover:border-[#009270] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009270]"
          >
            <div className="text-[11px] font-semibold text-emerald-300 mb-1 truncate">
              {article.footballer || article.category || 'Football News'}
            </div>
            <h3 className="text-sm font-semibold text-white leading-snug line-clamp-2">
              {article.headline}
            </h3>
          </a>
        ))}
      </div>
    </section>
  );
};
