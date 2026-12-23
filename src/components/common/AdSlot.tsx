/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Configurable, consent-aware & ad-free-respecting Advertising Slot.
 * Live commercial ads remain DISABLED by default (liveAdsEnabled: false).
 */

import React from 'react';
import { ADVERTISING_CONFIG, type AdPlacementId } from '../../config/platformConfig';
import { useApp } from '../../context/AppContext';

interface AdSlotProps {
  placement: AdPlacementId;
  className?: string;
}

const PLACEMENT_META: Record<AdPlacementId, { label: string; heightClass: string }> = {
  HOME_BETWEEN_SECTIONS: { label: 'Partner Feature Slot', heightClass: 'min-h-[90px]' },
  HOME_BELOW_FIXTURES: { label: 'Sponsored Banner Slot', heightClass: 'min-h-[90px]' },
  NEWS_INLINE: { label: 'Article Sponsor Slot', heightClass: 'min-h-[100px]' },
  SIDEBAR_DESKTOP: { label: 'Sidebar Sponsor Slot', heightClass: 'min-h-[250px]' },
};

export const AdSlot: React.FC<AdSlotProps> = ({ placement, className = '' }) => {
  const { isAdFree, privacySettings } = useApp();

  // Never render ads for FootBuzz Plus members or users who opted out
  if (isAdFree || privacySettings.adConsent === false) {
    return null;
  }

  // Keep live advertising disabled unless explicitly enabled with approved provider
  if (!ADVERTISING_CONFIG.liveAdsEnabled) {
    if (!ADVERTISING_CONFIG.showDevPlaceholders) {
      return null;
    }

    const meta = PLACEMENT_META[placement];
    return (
      <aside
        aria-label="Sponsored content placeholder"
        data-ad-placement={placement}
        className={`w-full rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/80 dark:bg-[#0c1c2a]/70 flex flex-col items-center justify-center text-center px-4 py-3 ${meta.heightClass} ${className}`}
      >
        <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500 dark:text-slate-400">
          Sponsored Placement · Inactive
        </span>
        <span className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">
          {meta.label} — Live ads disabled in development
        </span>
      </aside>
    );
  }

  // Reserved container when an approved ad provider script is later wired
  const meta = PLACEMENT_META[placement];
  return (
    <aside
      aria-label="Sponsored advertisement"
      data-ad-placement={placement}
      className={`w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0c1c2a] ${meta.heightClass} ${className}`}
    >
      <div className="px-3 py-1 border-b border-slate-100 dark:border-slate-800 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
        Sponsored
      </div>
      <div className="flex items-center justify-center p-3 text-xs text-slate-400">
        Ad provider not yet connected
      </div>
    </aside>
  );
};
