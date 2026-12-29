# FootBuzz Public Beta 1.0 — Release Checklist

## Completed in Code
- [x] Centralized ESPN event & lineup normalizer (`src/utils/matchEventNormalizer.ts`)
- [x] Team-name-as-goalscorer root cause fixed and verified by unit test
- [x] Stoppage time (`90+1'`), assists, penalties, own goals, disallowed goals, VAR, and IN/OUT substitutions verified by unit test
- [x] Formation engine (`src/utils/formationLayout.ts`) tested for `4-3-3`, `4-2-3-1`, and missing-formation fallback
- [x] Circular player avatars with neutral silhouette fallback (no fabricated headshots or broken URLs)
- [x] Profile dropdown includes working **Sign Out** action
- [x] Firebase Auth error mapping covers `auth/unauthorized-domain`, popup conflicts, network errors, and provider toggles
- [x] Pre-paint dark mode script prevents theme flash on initial load
- [x] Search debounce, stale-request guard, and recent searches with clear button
- [x] React `ErrorBoundary` and football-themed 404 `NotFoundPage`
- [x] Categorized feedback / issue reporting via `mailto:johnrozario@footbuzz.in`
- [x] Inactive sandbox `FootBuzz Plus` upsells, `<AdSlot>` renders, orphaned `src/components/common/AdSlot.tsx`, and AdSense script tag removed for ad-free Public Beta
- [x] Universal Intelligent Football Search Engine (`src/utils/footballSearchEngine.ts`, `src/server/universalSearchService.ts`, `GlobalSearchBar.tsx`, `SearchPage.tsx`, `/api/search`) with strict both-team H2H matching, exact Damerau-Levenshtein typo tolerance, alias/rivalry registries, URL `?q=...` sync, and privacy-scoped history
- [x] `Mohun Bagan` exact-alias match no longer emits false typo suggestion
- [x] `public/robots.txt` updated with `/about`, `/contact`, `/privacy`, and `/terms` matching `public/sitemap.xml`
- [x] `/api/debug` gated in production in both `api/debug.ts` and `server.ts`
- [x] Automated search regression suite (`scripts/test-search-engine.ts`): **30/30 passed**
- [x] Automated core regression suite (`scripts/test-core-regressions.ts`): **34/34 passed**
- [x] `tsc --noEmit` (`lint_applet`) passed with 0 errors
- [x] Production Vite build (`compile_applet`) succeeded
- [x] Final audit report & handover document created (`BETA_1_AUDIT_REPORT.md`)

## Required External / Console Verification (Owner Action)
- [ ] **Firebase Console → Authentication → Settings → Authorized domains**: Confirm `footbuzz.in` AND `www.footbuzz.in` (and Vercel preview domains if used) are added.
- [ ] **Firebase Console → Authentication → Sign-in method**: Confirm **Google** and **Email/Password** providers are enabled.
- [ ] **Google Cloud Console → OAuth 2.0 Credentials**: Verify Authorized JavaScript origins (`https://footbuzz.in`, `https://www.footbuzz.in`) and redirect URI (`https://cellular-garage-wf900.firebaseapp.com/__/auth/handler`).
- [ ] **Canonical domain consistency (Vercel + Google Search Console)**: All SEO tags (`index.html`, `founderSeo.ts`, `robots.txt`, `sitemap.xml`) currently use `https://footbuzz.in` (non-www). Confirm Vercel redirects `www.footbuzz.in` → `footbuzz.in` (or update all SEO files consistently if `www` is preferred) to resolve GSC `"Page with redirect"`.
- [ ] **Real-device manual QA (no headless browser available in container)**:
  - Test Google Sign-In, Email Sign-In, refresh persistence, avatar loading, and dropdown Sign Out on production URL.
  - Inspect layout at 320px, 360px, 390px, 768px, and 1440px in both light and dark modes.
  - Confirm live ESPN responses on Vercel's production IP (container IP experienced intermittent Akamai `403` blocks from `site.api.espn.com` during burst testing).
  - Verify Match Centre goalscorers, assists, cards, substitutions, and formations on live Indian (ISL), European, international, and women's fixtures.
- [ ] **Legal / contact verification**: Send a test email to `johnrozario@footbuzz.in` from the **Report an Issue** form link to confirm delivery.

## Known Limitations
- **ESPN soccer player headshots**: ESPN returns HTTP 404 / `headshot: null` for many soccer athletes (tested live on Jude Bellingham, Lionel Messi, Erling Haaland, and Manvir Singh). Players without a verified HTTPS headshot or local portrait under `/public/players/` cleanly render a neutral silhouette fallback.
- **No automated visual screenshots**: This build container does not include a headless browser; responsive visual checks across 320–1920px must be performed on a real browser/device before announcing wide launch.
- **ESPN IP rate-limiting / WAF**: Cloud container outbound requests to `site.api.espn.com` returned HTTP `403` on repeated burst calls; Vercel production edge IPs should be spot-checked after deployment.
