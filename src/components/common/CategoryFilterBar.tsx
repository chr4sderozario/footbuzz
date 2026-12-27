/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Shared Football Category Filter Bar (All / Men's / Women's / Youth / Unclassified).
 * Client-side instant filtering persisted locally via AppContext (zero extra API calls).
 */

import React from 'react';
import type { GlobalGenderFilter } from '../../types/football';

interface CategoryFilterBarProps {
  value: GlobalGenderFilter;
  onChange: (value: GlobalGenderFilter) => void;
  counts?: Partial<Record<GlobalGenderFilter, number>>;
  compact?: boolean;
  className?: string;
}

const OPTIONS: Array<{ id: GlobalGenderFilter; label: string; shortLabel: string }> = [
  { id: 'ALL', label: 'All Matches', shortLabel: 'All' },
  { id: 'MEN', label: "Men's", shortLabel: "Men's" },
  { id: 'WOMEN', label: "Women's", shortLabel: "Women's" },
  { id: 'YOUTH', label: 'Youth', shortLabel: 'Youth' },
  { id: 'UNCLASSIFIED', label: 'Other', shortLabel: 'Other' },
];

export const CategoryFilterBar: React.FC<CategoryFilterBarProps> = ({
  value,
  onChange,
  counts,
  compact = false,
  className = '',
}) => {
  const visibleOptions = OPTIONS.filter((opt) => {
    if (opt.id === 'ALL') return true;
    if (!counts) return opt.id !== 'UNCLASSIFIED';
    const count = counts[opt.id];
    if (typeof count === 'number') {
      return count > 0 || value === opt.id;
    }
    return opt.id !== 'UNCLASSIFIED';
  });

  return (
    <div
      role="tablist"
      aria-label="Filter by football category"
      className={`flex items-center gap-1.5 overflow-x-auto pb-1 ${className}`}
    >
      {visibleOptions.map((opt) => {
        const isActive = value === opt.id;
        const count = counts?.[opt.id];
        return (
          <button
            key={opt.id}
            role="tab"
            type="button"
            aria-selected={isActive}
            onClick={() => onChange(opt.id)}
            className={`shrink-0 inline-flex items-center justify-center gap-1.5 rounded-lg font-bold transition-colors cursor-pointer border focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009270] focus-visible:ring-offset-1 ${
              compact
                ? 'px-3 py-1.5 min-h-[36px] text-xs'
                : 'px-3.5 py-2 min-h-[44px] text-xs sm:text-sm'
            } ${
              isActive
                ? 'bg-[#009270] border-[#009270] text-white'
                : 'bg-white dark:bg-[#0B1210] border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-[#009270] hover:text-[#009270]'
            }`}
          >
            <span className="hidden sm:inline">{compact ? opt.shortLabel : opt.label}</span>
            <span className="sm:hidden">{opt.shortLabel}</span>
            {typeof count === 'number' && (
              <span
                className={`text-[11px] font-semibold tabular-nums px-1.5 py-0.5 rounded ${
                  isActive
                    ? 'bg-black/20 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
