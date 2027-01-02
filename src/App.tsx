/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz Main Application Root
 * Route-level and modal-level code splitting for fast mobile 4G initial loads.
 */

import React, { Suspense, lazy, useEffect, useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/layout/Header';
import { Footer } from './components/layout/Footer';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { ToastContainer } from './components/common/ToastContainer';
import { IntroVideoOverlay, isSharedDeepLink } from './components/common/IntroVideoOverlay';
import { HomePage } from './components/home/HomePage';
import { LiveScoreTicker } from './components/common/LiveScoreTicker';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import {
  HOME_SEO,
  FOUNDER_SEO,
  ACKNOWLEDGEMENTS_SEO,
  CONTACT_SEO,
  PRIVACY_SEO,
  TERMS_SEO,
  ABOUT_SEO,
  applyClientSeo,
  syncFounderJsonLd,
} from './utils/founderSeo';
import { footballApi } from './services/footballApi';
import {
  OFFICIAL_PUBLIC_DOMAIN,
  getCanonicalCompetitionUrl,
  getCanonicalMatchUrl,
  getCanonicalPlayerUrl,
  getCanonicalTeamUrl,
} from './utils/urlArchitecture';

// Route-level lazy chunks (loaded on demand)
const MatchesPage = lazy(() =>
  import('./components/matches/MatchesPage').then((m) => ({ default: m.MatchesPage }))
);
const MatchCentre = lazy(() =>
  import('./components/matches/MatchCentre').then((m) => ({ default: m.MatchCentre }))
);
const CompetitionsPage = lazy(() =>
  import('./components/competitions/CompetitionsPage').then((m) => ({ default: m.CompetitionsPage }))
);
const CompetitionDetailPage = lazy(() =>
  import('./components/competitions/CompetitionDetailPage').then((m) => ({
    default: m.CompetitionDetailPage,
  }))
);
const TeamsPage = lazy(() =>
  import('./components/teams/TeamsPage').then((m) => ({ default: m.TeamsPage }))
);
const TeamDetailPage = lazy(() =>
  import('./components/teams/TeamDetailPage').then((m) => ({ default: m.TeamDetailPage }))
);
const PlayersPage = lazy(() =>
  import('./components/players/PlayersPage').then((m) => ({ default: m.PlayersPage }))
);
const PlayerDetailPage = lazy(() =>
  import('./components/players/PlayerDetailPage').then((m) => ({ default: m.PlayerDetailPage }))
);
const HistoryPage = lazy(() =>
  import('./components/history/HistoryPage').then((m) => ({ default: m.HistoryPage }))
);
const ConceptDetailPage = lazy(() =>
  import('./components/history/ConceptDetailPage').then((m) => ({ default: m.ConceptDetailPage }))
);
const SearchPage = lazy(() =>
  import('./components/search/SearchPage').then((m) => ({ default: m.SearchPage }))
);
const AccountPage = lazy(() =>
  import('./components/account/AccountPage').then((m) => ({ default: m.AccountPage }))
);
const DiscoverPage = lazy(() =>
  import('./components/discover/DiscoverPage').then((m) => ({ default: m.DiscoverPage }))
);
const LightningNewsPage = lazy(() =>
  import('./components/news/LightningNewsPage').then((m) => ({ default: m.LightningNewsPage }))
);
const TournamentCountdownsPage = lazy(() =>
  import('./components/competitions/TournamentCountdownsPage').then((m) => ({
    default: m.TournamentCountdownsPage,
  }))
);
const WomensFootballPage = lazy(() =>
  import('./components/womens/WomensFootballPage').then((m) => ({ default: m.WomensFootballPage }))
);
const FounderPage = lazy(() =>
  import('./components/founder/FounderPage').then((m) => ({ default: m.FounderPage }))
);
const AcknowledgementsPage = lazy(() =>
  import('./components/founder/AcknowledgementsPage').then((m) => ({
    default: m.AcknowledgementsPage,
  }))
);
const ContactPage = lazy(() =>
  import('./components/common/ContactPage').then((m) => ({ default: m.ContactPage }))
);
const LegalPage = lazy(() =>
  import('./components/common/LegalPage').then((m) => ({ default: m.LegalPage }))
);
const AboutPage = lazy(() =>
  import('./components/common/AboutPage').then((m) => ({ default: m.AboutPage }))
);
const NotFoundPage = lazy(() =>
  import('./components/common/NotFoundPage').then((m) => ({ default: m.NotFoundPage }))
);

// Modal-level lazy chunks (loaded only when opened)
const AuthModal = lazy(() =>
  import('./components/account/AuthModal').then((m) => ({ default: m.AuthModal }))
);
const IntroModal = lazy(() =>
  import('./components/common/IntroModal').then((m) => ({ default: m.IntroModal }))
);
const FootBuzzLiveModeModal = lazy(() =>
  import('./components/matches/FootBuzzLiveModeModal').then((m) => ({
    default: m.FootBuzzLiveModeModal,
  }))
);
const NotificationCenterModal = lazy(() =>
  import('./components/common/NotificationCenterModal').then((m) => ({
    default: m.NotificationCenterModal,
  }))
);

const RouteLoadingFallback: React.FC = () => (
  <div
    role="status"
    aria-live="polite"
    className="py-16 flex flex-col items-center justify-center gap-3 text-slate-500 dark:text-slate-400"
  >
    <div className="w-7 h-7 rounded-full border-2 border-slate-200 dark:border-slate-700 border-t-[#009270] animate-spin" />
    <span className="text-xs font-medium">Loading view...</span>
  </div>
);

const MainContent: React.FC = () => {
  const {
    currentTab,
    selectedMatchId,
    selectedTeamId,
    selectedPlayerId,
    selectedCompetitionId,
    selectedConceptId,
  } = useApp();

  // Keep document title, canonical, OpenGraph, and structured data aligned with the active view
  useEffect(() => {
    if (currentTab === 'founder') {
      applyClientSeo(FOUNDER_SEO);
      syncFounderJsonLd(true, 'founder');
    } else if (currentTab === 'acknowledgements') {
      applyClientSeo(ACKNOWLEDGEMENTS_SEO);
      syncFounderJsonLd(true, 'acknowledgements');
    } else if (currentTab === 'contact') {
      applyClientSeo(CONTACT_SEO);
      syncFounderJsonLd(false);
    } else if (currentTab === 'privacy') {
      applyClientSeo(PRIVACY_SEO);
      syncFounderJsonLd(false);
    } else if (currentTab === 'terms') {
      applyClientSeo(TERMS_SEO);
      syncFounderJsonLd(false);
    } else if (currentTab === 'about') {
      applyClientSeo(ABOUT_SEO);
      syncFounderJsonLd(false);
    } else if (currentTab === 'not-found') {
      document.title = 'Page Not Found — FootBuzz';
      syncFounderJsonLd(false);
    } else if (currentTab === 'match-centre') {
      const m = selectedMatchId ? footballApi.getMatchById(selectedMatchId) : undefined;
      if (m) {
        const slug = footballApi.getMatchSlug(m);
        applyClientSeo({
          title: `${m.homeTeam.name} vs ${m.awayTeam.name} (${m.date}) — Match Centre | FootBuzz`,
          description: `Score, lineups, key events, stats, and downloadable match card for ${m.homeTeam.name} vs ${m.awayTeam.name} on FootBuzz.`,
          canonical: getCanonicalMatchUrl(slug),
          ogType: 'article',
          image: `${OFFICIAL_PUBLIC_DOMAIN}/api/og/match/${encodeURIComponent(slug)}.svg`,
        });
      } else {
        document.title = 'Match Centre — FootBuzz';
      }
      syncFounderJsonLd(false);
    } else if (currentTab === 'team-detail') {
      const t = selectedTeamId ? footballApi.getTeamById(selectedTeamId) : undefined;
      if (t) {
        applyClientSeo({
          title: `${t.name} — Squad & Fixtures | FootBuzz`,
          description: `Explore ${t.name} squad, fixtures, results, and stats on FootBuzz.`,
          canonical: getCanonicalTeamUrl(t),
          ogType: 'website',
          image: `${OFFICIAL_PUBLIC_DOMAIN}/favicon.png`,
        });
      } else {
        document.title = 'Club Profile — FootBuzz';
      }
      syncFounderJsonLd(false);
    } else if (currentTab === 'player-detail') {
      const p = selectedPlayerId ? footballApi.getPlayerById(selectedPlayerId) : undefined;
      if (p) {
        applyClientSeo({
          title: `${p.name} — Stats & Career | FootBuzz`,
          description: `Career profile, club info, and statistics for ${p.name} on FootBuzz.`,
          canonical: getCanonicalPlayerUrl(p),
          ogType: 'profile',
          image: `${OFFICIAL_PUBLIC_DOMAIN}/favicon.png`,
        });
      } else {
        document.title = 'Player Profile — FootBuzz';
      }
      syncFounderJsonLd(false);
    } else if (currentTab === 'competition-detail') {
      const c = selectedCompetitionId ? footballApi.getCompetitionById(selectedCompetitionId) : undefined;
      if (c) {
        applyClientSeo({
          title: `${c.name} — Standings & Leaders | FootBuzz`,
          description: `Live table, fixtures, and top scorers for ${c.name} on FootBuzz.`,
          canonical: getCanonicalCompetitionUrl(c),
          ogType: 'website',
          image: `${OFFICIAL_PUBLIC_DOMAIN}/favicon.png`,
        });
      } else {
        document.title = 'League Standings — FootBuzz';
      }
      syncFounderJsonLd(false);
    } else {
      applyClientSeo(HOME_SEO);
      syncFounderJsonLd(false);
    }
  }, [currentTab, selectedMatchId, selectedTeamId, selectedPlayerId, selectedCompetitionId]);

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6">
      {currentTab === 'home' ? (
        <HomePage />
      ) : (
        <Suspense fallback={<RouteLoadingFallback />}>
          {currentTab === 'matches' && <MatchesPage />}
          {currentTab === 'discover' && <DiscoverPage />}
          {currentTab === 'match-centre' && <MatchCentre matchId={selectedMatchId} />}
          {currentTab === 'competitions' && <CompetitionsPage />}
          {currentTab === 'competition-detail' && (
            <CompetitionDetailPage competitionId={selectedCompetitionId || 'comp-pl'} />
          )}
          {currentTab === 'teams' && <TeamsPage />}
          {currentTab === 'team-detail' && (
            <TeamDetailPage teamId={selectedTeamId || 'team-mancity'} />
          )}
          {currentTab === 'players' && <PlayersPage />}
          {currentTab === 'player-detail' && (
            <PlayerDetailPage playerId={selectedPlayerId || 'player-haaland'} />
          )}
          {currentTab === 'history' && <HistoryPage />}
          {currentTab === 'concept-detail' && (
            <ConceptDetailPage conceptId={selectedConceptId || 'concept-433'} />
          )}
          {currentTab === 'search' && <SearchPage />}
          {currentTab === 'lightning-news' && <LightningNewsPage />}
          {currentTab === 'tournament-countdowns' && <TournamentCountdownsPage />}
          {currentTab === 'womens-football' && <WomensFootballPage />}
          {currentTab === 'account' && <AccountPage />}
          {currentTab === 'founder' && <FounderPage />}
          {currentTab === 'acknowledgements' && <AcknowledgementsPage />}
          {currentTab === 'contact' && <ContactPage />}
          {currentTab === 'privacy' && <LegalPage variant="privacy" />}
          {currentTab === 'terms' && <LegalPage variant="terms" />}
          {currentTab === 'about' && <AboutPage />}
          {currentTab === 'not-found' && <NotFoundPage />}
        </Suspense>
      )}
    </main>
  );
};

const AppShell: React.FC = () => {
  const {
    currentTab,
    authModalOpen,
    introModalOpen,
    liveModeMatchId,
    notificationModalOpen,
  } = useApp();

  const [skipIntroOnArrival] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const clean = window.location.pathname.replace(/\/+$/, '') || '/';
      let seenInSession = false;
      try {
        seenInSession = window.sessionStorage.getItem('footbuzz_intro_seen_session') === '1';
      } catch {
        seenInSession = false;
      }
      return (
        seenInSession ||
        isSharedDeepLink() ||
        clean === '/founder' ||
        clean === '/acknowledgements' ||
        clean === '/contact' ||
        clean === '/privacy' ||
        clean === '/terms' ||
        clean === '/about' ||
        clean === '/account' ||
        clean === '/profile' ||
        clean === '/favourite-teams' ||
        clean === '/saved-matches' ||
        clean === '/settings' ||
        !['/', '/home', '/index.html'].includes(clean)
      );
    }
    return false;
  });

  const isEditorialView =
    currentTab === 'founder' ||
    currentTab === 'acknowledgements' ||
    currentTab === 'contact' ||
    currentTab === 'privacy' ||
    currentTab === 'terms' ||
    currentTab === 'about' ||
    currentTab === 'not-found';

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8F7] dark:bg-[#08121E] text-[#0B1210] dark:text-slate-100 selection:bg-emerald-500/30 selection:text-emerald-900 transition-colors">
      {!skipIntroOnArrival && <IntroVideoOverlay />}
      <Header />
      {!isEditorialView && <LiveScoreTicker />}
      <ErrorBoundary>
        <MainContent />
      </ErrorBoundary>
      <Footer />
      <MobileBottomNav />
      <ToastContainer />
      {authModalOpen && (
        <Suspense fallback={null}>
          <AuthModal />
        </Suspense>
      )}
      {introModalOpen && (
        <Suspense fallback={null}>
          <IntroModal />
        </Suspense>
      )}
      {liveModeMatchId && (
        <Suspense fallback={null}>
          <FootBuzzLiveModeModal />
        </Suspense>
      )}
      {notificationModalOpen && (
        <Suspense fallback={null}>
          <NotificationCenterModal />
        </Suspense>
      )}
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
