/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Lightweight football-themed 404 page for unknown paths.
 */

import React from 'react';
import { Home, Calendar, Search } from 'lucide-react';
import { useApp } from '../../context/AppContext';

export const NotFoundPage: React.FC = () => {
  const { navigateTo } = useApp();

  return (
    <section className="min-h-[55vh] flex items-center justify-center py-12 px-4">
      <div className="max-w-lg w-full rounded-2xl bg-white dark:bg-[#0B172A] border border-slate-200 dark:border-slate-700 p-8 sm:p-10 text-center space-y-6 shadow-xs">
        <div className="space-y-1">
          <div className="text-6xl font-black tracking-tight text-[#008F72] tabular-nums">
            404
          </div>
          <p className="text-xs font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">
            Offside &middot; Page Not Found
          </p>
        </div>

        <div className="space-y-2">
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
            This page isn&apos;t on the pitch
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            The link you followed may be outdated or mistyped. Head back to live scores, fixtures, or search FootBuzz.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-[#008F72] hover:bg-[#006B56] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#008F72]"
          >
            <Home className="w-4 h-4" />
            <span>Return Home</span>
          </button>
          <button
            type="button"
            onClick={() => navigateTo('matches')}
            className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#008F72]"
          >
            <Calendar className="w-4 h-4" />
            <span>View Matches</span>
          </button>
          <button
            type="button"
            onClick={() => navigateTo('search')}
            className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-600 hover:border-[#008F72] text-slate-800 dark:text-slate-100 text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#008F72]"
          >
            <Search className="w-4 h-4" />
            <span>Search</span>
          </button>
        </div>
      </div>
    </section>
  );
};
