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
  { id: 'ALL', label: 'All Football', shortLabel: 'All' },
  { id: 'MEN', label: "Men's Football", shortLabel: "Men's" },
  { id: 'WOMEN', label: "Women's Football", shortLabel: "Women's" },
  { id: 'YOUTH', label: 'Youth Football', shortLabel: 'Youth' },
  { id: 'UNCLASSIFIED', label: 'Unclassified', shortLabel: 'Unclassified' },
];

export const CategoryFilterBar: React.FC<CategoryFilterBarProps> = ({
  value,
  onChange,
  counts,
  compact = false,
  className = '',
}) => {
  return (
    <div
      role="tablist"
      aria-label="Filter by football category"
      className={`flex items-center gap-1.5 overflow-x-auto no-scrollbar ${className}`}
    >
      {OPTIONS.map((opt) => {
        const isActive = value === opt.id;
        const count = counts?.[opt.id];
        return (
          <button
            key={opt.id}
            role="tab"
            type="button"
            aria-selected={isActive}
            onClick={() => onChange(opt.id)}
            className={`shrink-0 inline-flex items-center gap-1.5 rounded-lg font-bold transition-all cursor-pointer border ${
              compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs'
            } ${
              isActive
                ? 'bg-[#008F72] border-[#006B57] text-white shadow-xs'
                : 'bg-white dark:bg-[#0e2030] border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-slate-200 hover:border-[#008F72]/60 hover:text-[#006B57] dark:hover:text-[#00d4a8]'
            }`}
          >
            <span className="hidden sm:inline">{compact ? opt.shortLabel : opt.label}</span>
            <span className="sm:hidden">{opt.shortLabel}</span>
            {typeof count === 'number' && (
              <span
                className={`text-[10px] font-mono tabular-nums px-1.5 py-0.2 rounded ${
                  isActive
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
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
