# FootBuzz — Changelog

## Beta 1.0 (2026-12-28)

### Football Data Accuracy
- **Fixed goalscorer attribution bug**: Rebuilt ESPN match event parsing (`src/utils/matchEventNormalizer.ts`) to read `participants[0].athlete` instead of missing legacy fields, eliminating team names appearing as goalscorers.
- **Added verified event detail support**: Parses assists (`participants[1]` on goals or explicit `"Assisted by ..."` text), stoppage-time clocks (`90'+1'`, `45+2'`), penalty goals, missed penalties, own goals, disallowed goals (`DISALLOWED_GOAL`), VAR decisions, cards, and verified substitution order (IN/OUT).
- **Removed fabricated placeholders**: Stopped displaying invented `"Manager"` / `"Head Coach"` labels, fabricated default player bio fields (`Right` foot / `Global` nationality), and unverified `"Verified Provider Data"` badges.
- **Deduplicated event streams**: Merged and deduplicated events across `keyEvents` and `header.competitions[0].details`.
- **Upgraded interactive formations**: Added `src/utils/formationLayout.ts` supporting 20+ standard formations (e.g. `4-3-3`, `4-2-3-1`, `4-4-2`, `3-5-2`, `4-1-4-1`) with bounds checking and truthful fallback labeling when a formation is not reported by the provider.

### Player & Visual Craft
- **Circular player avatars & honest fallback**: Updated `PlayerAvatar.tsx` to prioritize sanitized HTTPS `photoUrl`, then verified local portraits under `/public/players/`, falling back to a clean neutral silhouette instead of broken images or green gradient boxes.
- **Refined Match Centre & Pitch UI**: Tightened scoreboard spacing, added larger club crests, improved timeline readability, passed real formation/coach data into `FootballPitch.tsx`, and added substitutes below the pitch.
- **Player cards & modal**: Simplified `PlayerCard.tsx`, refined `PlayerModal.tsx` with mobile bottom-sheet / desktop dialog responsiveness, and displayed match stats alongside season stats when available.
- **Dark mode initialization**: Added a pre-paint script in `index.html` honoring saved `footbuzz_theme` and `prefers-color-scheme: dark`, synchronized with `AppContext.tsx` to prevent theme flashing on load.

### Authentication & Personalization
- **Improved Firebase Auth error handling**: Expanded `mapFirebaseErrorMessage` in `src/context/AppContext.tsx` with actionable guidance for `auth/unauthorized-domain` (explicitly naming `footbuzz.in` and `www.footbuzz.in`), `auth/cancelled-popup-request`, `auth/account-exists-with-different-credential`, `auth/network-request-failed`, `auth/invalid-api-key`, `auth/internal-error`, and Google/Email `auth/operation-not-allowed`.
- **Prevented duplicate Google Sign-In popups**: Added an in-flight ref guard in `signInWithGoogle`.
- **Profile dropdown Sign Out**: Added a direct **Sign Out** action inside the header account menu.

### Public Beta Polish, Search & Resilience
- **Search UX**: Added 180ms debounce, stale-request cancellation, persistent recent searches with **Clear** action, inline clear button, and dark mode contrast in `SearchPage.tsx`.
- **Error Boundary & 404 Page**: Wrapped the main content in `ErrorBoundary.tsx` and added `NotFoundPage.tsx` for unknown paths (skipping the splash intro on 404 routes).
- **Feedback / Report an Issue**: Added a categorized mailto-based feedback builder in `ContactPage.tsx` (`johnrozario@footbuzz.in`) and linked it from the footer without fake server submissions.
- **Public Beta cleanliness**: Added subtle `Beta` / `Beta 1.0` badges in `Header.tsx` and `Footer.tsx`; removed inactive `FootBuzz Plus` sandbox upsells, `<AdSlot>` placeholders, the inactive sponsored-placements toggle, and the unused Google AdSense script tag in `index.html`.
- **Universal Intelligent Football Search Engine**: Implemented shared query parser, alias/rivalry registries, exact Damerau-Levenshtein typo tolerance (fixing the length-diff early-exit bug and false `"Mohun Bagan"` suggestion), strict both-team H2H matching, parallel cached `/api/search` service, Header autocomplete dropdown, `/search?q=...` URL sync, and privacy-scoped search history.
- **Ad-free cleanup & SEO parity**: Deleted orphaned `src/components/common/AdSlot.tsx` and aligned `public/robots.txt` with `public/sitemap.xml` (`/about`, `/contact`, `/privacy`, `/terms`).
- **Automated regression suites & handover report**: Added `scripts/test-search-engine.ts` (30/30 pass), `scripts/test-core-regressions.ts` (34/34 pass), and `BETA_1_AUDIT_REPORT.md`.
- **Security hardening**: Gated verbose `/api/debug` diagnostics behind non-production environments in both `api/debug.ts` and `server.ts` so commit SHAs, deployment IDs, and internal endpoint strings are not exposed in production.
