/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz Main Application Root
 */

import React, { useEffect, useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Header } from './components/layout/Header';
import { Footer } from './components/layout/Footer';
import { MobileBottomNav } from './components/layout/MobileBottomNav';
import { ToastContainer } from './components/common/ToastContainer';
import { AuthModal } from './components/account/AuthModal';
import { IntroModal } from './components/common/IntroModal';
import { IntroVideoOverlay, isSharedDeepLink } from './components/common/IntroVideoOverlay';

import { HomePage } from './components/home/HomePage';
import { MatchesPage } from './components/matches/MatchesPage';
import { MatchCentre } from './components/matches/MatchCentre';
import { CompetitionsPage } from './components/competitions/CompetitionsPage';
import { CompetitionDetailPage } from './components/competitions/CompetitionDetailPage';
import { TeamsPage } from './components/teams/TeamsPage';
import { TeamDetailPage } from './components/teams/TeamDetailPage';
import { PlayersPage } from './components/players/PlayersPage';
import { PlayerDetailPage } from './components/players/PlayerDetailPage';
import { HistoryPage } from './components/history/HistoryPage';
import { ConceptDetailPage } from './components/history/ConceptDetailPage';
import { SearchPage } from './components/search/SearchPage';
import { AccountPage } from './components/account/AccountPage';
import { DiscoverPage } from './components/discover/DiscoverPage';
import { LiveScoreTicker } from './components/common/LiveScoreTicker';
import { FootBuzzLiveModeModal } from './components/matches/FootBuzzLiveModeModal';
import { LightningNewsPage } from './components/news/LightningNewsPage';
import { TournamentCountdownsPage } from './components/competitions/TournamentCountdownsPage';
import { WomensFootballPage } from './components/womens/WomensFootballPage';
import { FounderPage } from './components/founder/FounderPage';
import { AcknowledgementsPage } from './components/founder/AcknowledgementsPage';
import { ContactPage } from './components/common/ContactPage';
import { LegalPage } from './components/common/LegalPage';
import { AboutPage } from './components/common/AboutPage';
import { NotFoundPage } from './components/common/NotFoundPage';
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
      document.title = m
        ? `${m.homeTeam.name} vs ${m.awayTeam.name} — FootBuzz`
        : 'Match Centre — FootBuzz';
      syncFounderJsonLd(false);
    } else if (currentTab === 'team-detail') {
      const t = selectedTeamId ? footballApi.getTeamById(selectedTeamId) : undefined;
      document.title = t ? `${t.name} — Squad & Fixtures | FootBuzz` : 'Club Profile — FootBuzz';
      syncFounderJsonLd(false);
    } else if (currentTab === 'player-detail') {
      const p = selectedPlayerId ? footballApi.getPlayerById(selectedPlayerId) : undefined;
      document.title = p ? `${p.name} — Stats & Career | FootBuzz` : 'Player Profile — FootBuzz';
      syncFounderJsonLd(false);
    } else if (currentTab === 'competition-detail') {
      const c = selectedCompetitionId ? footballApi.getCompetitionById(selectedCompetitionId) : undefined;
      document.title = c ? `${c.name} — Standings & Leaders | FootBuzz` : 'League Standings — FootBuzz';
      syncFounderJsonLd(false);
    } else {
      applyClientSeo(HOME_SEO);
      syncFounderJsonLd(false);
    }
  }, [currentTab, selectedMatchId, selectedTeamId, selectedPlayerId, selectedCompetitionId]);

  // Render view based on active navigation tab
  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6">
      {currentTab === 'home' && <HomePage />}
      {currentTab === 'matches' && <MatchesPage />}
      {currentTab === 'discover' && <DiscoverPage />}
      {currentTab === 'match-centre' && (
        <MatchCentre matchId={selectedMatchId} />
      )}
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
    </main>
  );
};

const AppShell: React.FC = () => {
  const { currentTab } = useApp();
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
      <AuthModal />
      <IntroModal />
      <FootBuzzLiveModeModal />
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
