/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Privacy-respecting recent search history helper.
 * Guest history stays local; signed-in history is isolated per user UID.
 */

const GUEST_KEY = 'footbuzz_recent_searches';
const DISABLED_KEY = 'footbuzz_search_history_disabled';
const MAX_ITEMS = 8;

function getStorageKey(userId?: string | null): string {
  return userId ? `footbuzz_recent_searches_${userId}` : GUEST_KEY;
}

export function isSearchHistoryDisabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(DISABLED_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSearchHistoryDisabled(disabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (disabled) window.localStorage.setItem(DISABLED_KEY, '1');
    else window.localStorage.removeItem(DISABLED_KEY);
  } catch {}
}

export function readRecentSearches(userId?: string | null): string[] {
  if (typeof window === 'undefined' || isSearchHistoryDisabled()) return [];
  try {
    const raw = window.localStorage.getItem(getStorageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).slice(0, MAX_ITEMS)
      : [];
  } catch {
    return [];
  }
}

export function addRecentSearch(query: string, userId?: string | null): string[] {
  const clean = (query || '').trim();
  if (typeof window === 'undefined' || isSearchHistoryDisabled() || clean.length < 2) {
    return readRecentSearches(userId);
  }
  const existing = readRecentSearches(userId);
  const next = [clean, ...existing.filter((s) => s.toLowerCase() !== clean.toLowerCase())].slice(0, MAX_ITEMS);
  try {
    window.localStorage.setItem(getStorageKey(userId), JSON.stringify(next));
  } catch {}
  return next;
}

export function removeRecentSearch(query: string, userId?: string | null): string[] {
  const target = (query || '').trim().toLowerCase();
  const next = readRecentSearches(userId).filter((s) => s.toLowerCase() !== target);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(getStorageKey(userId), JSON.stringify(next));
    } catch {}
  }
  return next;
}

export function clearRecentSearches(userId?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(getStorageKey(userId));
  } catch {}
}
