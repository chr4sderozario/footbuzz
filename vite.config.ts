import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig, Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { fetchRealProviderMatches, fetchRealMatchSummary } from './src/server/apiHandler.js';
import { runUniversalSearch } from './src/server/universalSearchService.js';
import { fetchLeagueStandingsAndLeaders, resolveEspnLeagueSlug } from './src/server/standingsService.js';
import { searchRealMatchVideos } from './src/server/youtubeService.js';
import { generateDefaultMatches } from './src/data/matches.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function safeViteServerShimPlugin(): Plugin {
  return {
    name: 'safe-vite-server-shim',
    enforce: 'pre',
    configureServer(server) {
      if (!(server as any).ws) {
        (server as any).ws = {
          send: () => {},
          on: () => {},
          off: () => {},
          close: () => {},
        };
      }
      if (!(server as any).hot) {
        (server as any).hot = {
          send: () => {},
          on: () => {},
          off: () => {},
          close: () => {},
        };
      }
    },
  };
}

function footballApiDevPlugin(): Plugin {
  return {
    name: 'football-api-dev-plugin',
    configureServer(server) {
      if (!(server as any).ws) {
        (server as any).ws = {
          send: () => {},
          on: () => {},
          off: () => {},
          close: () => {},
        };
      }

      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/')) {
          return next();
        }

        try {
          const urlObj = new URL(req.url, 'http://localhost:3000');
          const pathname = urlObj.pathname;

          if (pathname === '/api/matches') {
            const todayDateStr = new Date().toISOString().split('T')[0];
            const requestedDate = urlObj.searchParams.get('date') || todayDateStr;
            const horizon = urlObj.searchParams.get('horizon') || 'today';
            const league = urlObj.searchParams.get('league');
            const status = urlObj.searchParams.get('status');

            let allMatches: any[] = [];
            if (horizon === 'today') {
              allMatches = await fetchRealProviderMatches(requestedDate);
            } else if (horizon === 'tomorrow') {
              const tomorrow = new Date();
              tomorrow.setDate(tomorrow.getDate() + 1);
              allMatches = await fetchRealProviderMatches(tomorrow.toISOString().split('T')[0]);
            } else if (horizon === '7days') {
              const promises: Promise<any[]>[] = [];
              for (let i = 0; i < 7; i++) {
                const d = new Date();
                d.setDate(d.getDate() + i);
                promises.push(fetchRealProviderMatches(d.toISOString().split('T')[0]));
              }
              const results = await Promise.allSettled(promises);
              results.forEach((r) => {
                if (r.status === 'fulfilled' && Array.isArray(r.value)) {
                  allMatches.push(...r.value);
                }
              });
            } else if (horizon === '30days') {
              const promises: Promise<any[]>[] = [];
              for (let i = 0; i < 14; i++) {
                const d = new Date();
                d.setDate(d.getDate() + i);
                promises.push(fetchRealProviderMatches(d.toISOString().split('T')[0]));
              }
              const results = await Promise.allSettled(promises);
              results.forEach((r) => {
                if (r.status === 'fulfilled' && Array.isArray(r.value)) {
                  allMatches.push(...r.value);
                }
              });
            } else {
              allMatches = await fetchRealProviderMatches(requestedDate);
            }

            // Deduplicate matches
            const seen = new Set<string>();
            allMatches = allMatches.filter((m) => {
              if (seen.has(m.id)) return false;
              seen.add(m.id);
              return true;
            });

            // If empty, fall back to verified default matches
            if (allMatches.length === 0) {
              const defaults = generateDefaultMatches();
              if (horizon === 'tomorrow') {
                const tomorrow = new Date();
                tomorrow.setDate(tomorrow.getDate() + 1);
                const tomorrowStr = tomorrow.toISOString().split('T')[0];
                const dayMatches = defaults.filter((m) => m.date === tomorrowStr);
                allMatches = dayMatches.length > 0 ? dayMatches : defaults;
              } else if (horizon === '7days' || horizon === '30days') {
                allMatches = defaults;
              } else {
                const dayMatches = defaults.filter((m) => m.date === requestedDate);
                allMatches = dayMatches.length > 0 ? dayMatches : defaults;
              }
            }

            if (league && league !== 'all') {
              allMatches = allMatches.filter((m) => m.competitionId === league);
            }
            if (status && status !== 'ALL') {
              if (status === 'LIVE') {
                allMatches = allMatches.filter((m) => m.status === 'LIVE' || m.status === 'HT');
              } else {
                allMatches = allMatches.filter((m) => m.status === status);
              }
            }

            const liveCount = allMatches.filter((m) => m.status === 'LIVE' || m.status === 'HT').length;

            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                matches: allMatches,
                date: requestedDate,
                horizon,
                liveCount,
                total: allMatches.length,
                lastUpdated: new Date().toISOString(),
                status: 'SUCCESS',
              })
            );
            return;
          }

          if (pathname.startsWith('/api/matches/')) {
            const matchId = pathname.replace('/api/matches/', '');
            const summary = await fetchRealMatchSummary(matchId);
            res.setHeader('Content-Type', 'application/json');
            if (!summary) {
              const defaults = generateDefaultMatches();
              const fallback = defaults.find((m) => m.id === matchId);
              if (fallback) {
                res.end(
                  JSON.stringify({
                    summary: {
                      header: {
                        id: fallback.id,
                        league: fallback.competitionName,
                        venue: fallback.venue,
                        status: fallback.status,
                      },
                      boxscore: {
                        teams: [
                          { team: fallback.homeTeam, score: fallback.score.home },
                          { team: fallback.awayTeam, score: fallback.score.away },
                        ],
                      },
                    },
                    status: 'SUCCESS',
                  })
                );
                return;
              }
              res.end(JSON.stringify({ summary: null, status: 'SUCCESS' }));
              return;
            }
            res.end(JSON.stringify({ summary, status: 'SUCCESS' }));
            return;
          }

          if (pathname === '/api/youtube/match-videos') {
            const home = urlObj.searchParams.get('homeTeam') || '';
            const away = urlObj.searchParams.get('awayTeam') || '';
            const comp = urlObj.searchParams.get('competition') || '';
            const date = urlObj.searchParams.get('date') || '';

            const videos = await searchRealMatchVideos({
              homeTeamName: home,
              awayTeamName: away,
              competitionName: comp,
              date,
            });

            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                videos,
                status: videos.length > 0 ? 'SUCCESS' : 'NO_VERIFIED_VIDEOS',
                message: videos.length > 0 ? undefined : 'No verified YouTube video found yet.',
              })
            );
            return;
          }

          if (pathname === '/api/standings') {
            const leagueParam = (urlObj.searchParams.get('league') || '').trim();
            if (!leagueParam || !resolveEspnLeagueSlug(leagueParam)) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(
                JSON.stringify({
                  error: 'Unsupported or missing league identifier.',
                  available: false,
                })
              );
              return;
            }
            const payload = await fetchLeagueStandingsAndLeaders(leagueParam);
            if (!payload) {
              res.statusCode = 502;
              res.setHeader('Content-Type', 'application/json');
              res.end(
                JSON.stringify({
                  error: 'Live standings could not be retrieved right now.',
                  available: false,
                })
              );
              return;
            }
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(payload));
            return;
          }

          if (pathname === '/api/search') {
            const rawQuery = urlObj.searchParams.get('q') || '';
            const timezone = urlObj.searchParams.get('tz') || undefined;
            const category = urlObj.searchParams.get('category') || undefined;
            const status = urlObj.searchParams.get('status') || undefined;
            const page = urlObj.searchParams.get('page') ? Number(urlObj.searchParams.get('page')) : 1;
            const limit = urlObj.searchParams.get('limit') ? Number(urlObj.searchParams.get('limit')) : 24;

            const result = await runUniversalSearch(rawQuery, {
              timezone,
              category,
              status,
              page,
              limit,
            });
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                ...result,
                status: 'SUCCESS',
              })
            );
            return;
          }

          if (pathname === '/api/health') {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ status: 'ok', time: new Date().toISOString() }));
            return;
          }

          next();
        } catch (err: any) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: err?.message || 'Server error', matches: [] }));
        }
      });
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      safeViteServerShimPlugin(),
      react(),
      tailwindcss(),
      footballApiDevPlugin(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.ico', 'favicon-48x48.png', 'favicon.png', 'favicon-512x512.png', 'favicon-maskable-512x512.png', 'icon.svg'],
        manifest: {
          id: '/',
          name: 'FootBuzz — Everything Football. One Place.',
          short_name: 'FootBuzz',
          description: 'Football platform for live scores, fixtures, standings, news, and match discovery.',
          theme_color: '#009270',
          background_color: '#081521',
          display: 'standalone',
          orientation: 'any',
          categories: ['sports', 'news'],
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/favicon-48x48.png',
              sizes: '48x48',
              type: 'image/png',
            },
            {
              src: '/favicon.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/favicon-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/favicon-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
            {
              src: '/icon.svg',
              sizes: '192x192 512x512',
              type: 'image/svg+xml',
              purpose: 'any',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          navigateFallbackDenylist: [/^\/api/, /^\/founder/, /^\/acknowledgements/],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        },
        devOptions: {
          enabled: false,
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      rollupOptions: {
        input: {
          main: path.resolve(__dirname, 'index.html'),
          founder: path.resolve(__dirname, 'founder/index.html'),
          acknowledgements: path.resolve(__dirname, 'acknowledgements/index.html'),
        },
        output: {
          manualChunks(id: string) {
            if (!id.includes('node_modules')) return undefined;
            if (id.includes('/firebase/') || id.includes('/@firebase/')) {
              return 'vendor-firebase';
            }
            if (id.includes('/framer-motion/') || id.includes('/motion/')) {
              return 'vendor-motion';
            }
            if (id.includes('/lucide-react/')) {
              return 'vendor-icons';
            }
            if (id.includes('/qrcode/')) {
              return 'vendor-qrcode';
            }
            if (
              id.includes('/react/') ||
              id.includes('/react-dom/') ||
              id.includes('/scheduler/')
            ) {
              return 'vendor-react';
            }
            return undefined;
          },
        },
      },
    },
    server: {
      port: 3000,
      host: '0.0.0.0',
      hmr: false,
    },
  };
});
