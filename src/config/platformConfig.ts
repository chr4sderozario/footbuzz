/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Centralized configuration for FootBuzz Plus subscriptions, pricing, and advertising.
 * Keep live payments and live commercial ads disabled until formal onboarding & approvals complete.
 */

export const SUBSCRIPTION_CONFIG = {
  /** Plan identifier */
  planId: 'FOOTBUZZ_PLUS' as const,
  /** Display name */
  planName: 'FootBuzz Plus',
  /** Live real-money checkout MUST stay false until merchant onboarding & adult authorization complete */
  livePaymentsEnabled: false,
  /** Checkout is disabled when live payments are disabled */
  checkoutEnabled: false,
  /** Sandbox/test checkout workflow disabled when LIVE_PAYMENTS_ENABLED is false */
  testModeEnabled: false,
  /**
   * Configurable pricing (INR paise / major units).
   * Change here or override via backend environment variables (`PLUS_PRICE_INR`).
   */
  currency: 'INR' as const,
  priceInr: 99,
  durationDays: 30,
  billingType: 'one_time' as const,
  billingLabel: 'One-time 30-day pass (no automatic renewal)',
  /** Only advertise benefits that are genuinely implemented in FootBuzz 2.0 */
  implementedBenefits: [
    'Ad-free browsing across homepage, fixtures, and news',
    'Saved club, national team, and competition personalization synced to your account',
    'Side-by-side match and player comparison tools with available verified data',
    'Transparent membership status, expiry tracking, and instant cancellation',
  ],
  cancellationTerms:
    'One-time passes do not auto-renew. You can cancel test-mode membership status anytime from your Account Dashboard with zero hidden charges.',
} as const;

export type AdPlacementId =
  | 'HOME_BETWEEN_SECTIONS'
  | 'HOME_BELOW_FIXTURES'
  | 'NEWS_INLINE'
  | 'SIDEBAR_DESKTOP';

export const ADVERTISING_CONFIG = {
  /** Live commercial display ads MUST stay false until an authorized ad account is approved */
  liveAdsEnabled: false,
  /** Show clearly labelled non-intrusive development placeholder slots in dev mode only */
  showDevPlaceholders:
    typeof import.meta !== 'undefined' &&
    Boolean((import.meta as any).env?.DEV),
  /** Policy safeguards */
  allowedCategories: ['sports-apparel', 'technology', 'football-media', 'education'] as const,
  blockedCategories: ['gambling', 'betting', 'fantasy-real-money', 'age-restricted'] as const,
} as const;

export const COMMON_TIMEZONES = [
  { value: 'Asia/Kolkata', label: 'India (IST, UTC+5:30)' },
  { value: 'UTC', label: 'UTC (GMT+0)' },
  { value: 'Europe/London', label: 'London (GMT/BST)' },
  { value: 'Europe/Madrid', label: 'Central Europe (CET/CEST)' },
  { value: 'America/New_York', label: 'New York (ET)' },
  { value: 'America/Los_Angeles', label: 'Los Angeles (PT)' },
  { value: 'Asia/Dubai', label: 'Dubai (GST, UTC+4)' },
  { value: 'Asia/Singapore', label: 'Singapore (SGT, UTC+8)' },
  { value: 'Asia/Tokyo', label: 'Tokyo (JST, UTC+9)' },
  { value: 'Australia/Sydney', label: 'Sydney (AEST/AEDT)' },
] as const;
