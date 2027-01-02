/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz 2.0 Application Context
 * - Real Firebase Authentication (Google Sign-In + Email/Password)
 * - Firestore persistence for authenticated users (/users/{uid})
 * - Local storage persistence for guest preferences
 * - Server-authoritative FootBuzz Plus subscription status
 */

import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
  deleteUser,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  UserProfile,
  InAppNotification,
  GlobalGenderFilter,
  SubscriptionRecord,
} from '../types/football';
import { getBrowserTimezone } from '../utils/footballClassification';
import { fetchSubscriptionStatus } from '../services/subscriptionService';
import { footballApi } from '../services/footballApi';
import {
  buildCompetitionSlug,
  buildMatchSlugFromMatch,
  buildPlayerSlug,
  buildTeamSlug,
  getCompetitionPath,
  getMatchPath,
  getPlayerPath,
  getStandingsPath,
  getTeamPath,
  parseFootBuzzPathname,
} from '../utils/urlArchitecture';
import {
  type MatchScoreSnapshot,
  createScoreSnapshotMap,
  diffLiveScoresForAlerts,
  dispatchSystemNotification,
  requestGoalAlertPermission,
} from '../utils/goalAlertsEngine';

export type AccountSection = 'profile' | 'favourite-teams' | 'saved-matches' | 'settings';

export type NavTab =
  | 'home'
  | 'matches'
  | 'competitions'
  | 'teams'
  | 'players'
  | 'discover'
  | 'history'
  | 'search'
  | 'lightning-news'
  | 'tournament-countdowns'
  | 'womens-football'
  | 'account'
  | 'match-centre'
  | 'team-detail'
  | 'player-detail'
  | 'competition-detail'
  | 'concept-detail'
  | 'match-comparison'
  | 'player-comparison'
  | 'founder'
  | 'acknowledgements'
  | 'contact'
  | 'privacy'
  | 'terms'
  | 'about'
  | 'not-found';

const ACCOUNT_SECTION_PATHS: Record<AccountSection, string> = {
  profile: '/profile',
  'favourite-teams': '/favourite-teams',
  'saved-matches': '/saved-matches',
  settings: '/settings',
};

function resolveAccountSectionFromPathname(pathname: string): AccountSection {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/favourite-teams') return 'favourite-teams';
  if (clean === '/saved-matches') return 'saved-matches';
  if (clean === '/settings') return 'settings';
  return 'profile';
}

function isAccountPath(pathname: string): boolean {
  const clean = pathname.replace(/\/+$/, '') || '/';
  return (
    clean === '/account' ||
    clean === '/profile' ||
    clean === '/favourite-teams' ||
    clean === '/saved-matches' ||
    clean === '/settings'
  );
}

function parseEntityDeepLink(pathname: string): {
  tab: NavTab;
  matchId?: string;
  teamId?: string;
  playerId?: string;
  competitionId?: string;
  newsSlug?: string;
  isStandings?: boolean;
  isLegacy?: boolean;
  legacyKind?: string;
} | null {
  const parsed = parseFootBuzzPathname(pathname);
  if (!parsed) return null;
  if (parsed.kind === 'matches-entity' || parsed.kind === 'legacy-match') {
    return { tab: 'match-centre', matchId: parsed.slug, isLegacy: parsed.isLegacy, legacyKind: parsed.kind };
  }
  if (parsed.kind === 'teams-entity' || parsed.kind === 'legacy-team') {
    return { tab: 'team-detail', teamId: parsed.slug, isLegacy: parsed.isLegacy, legacyKind: parsed.kind };
  }
  if (parsed.kind === 'players-entity' || parsed.kind === 'legacy-player') {
    return { tab: 'player-detail', playerId: parsed.slug, isLegacy: parsed.isLegacy, legacyKind: parsed.kind };
  }
  if (parsed.kind === 'competitions-entity' || parsed.kind === 'legacy-competition') {
    return { tab: 'competition-detail', competitionId: parsed.slug, isLegacy: parsed.isLegacy, legacyKind: parsed.kind };
  }
  if (parsed.kind === 'standings-entity' || parsed.kind === 'legacy-standings') {
    return { tab: 'competition-detail', competitionId: parsed.slug, isStandings: true, isLegacy: parsed.isLegacy, legacyKind: parsed.kind };
  }
  if (parsed.kind === 'news-entity') {
    return { tab: 'lightning-news', newsSlug: parsed.slug, isLegacy: false };
  }
  return null;
}

function isEntityDeepLinkPath(pathname: string): boolean {
  return parseEntityDeepLink(pathname) !== null;
}

function resolveTabFromPathname(pathname: string): NavTab {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const deep = parseEntityDeepLink(clean);
  if (deep) return deep.tab;
  if (clean === '/' || clean === '/index.html' || clean === '/home') return 'home';
  if (clean === '/matches' || clean === '/live' || clean === '/scores') return 'matches';
  if (clean === '/news' || clean === '/lightning-news') return 'lightning-news';
  if (clean === '/leagues' || clean === '/competitions') return 'competitions';
  if (clean === '/teams') return 'teams';
  if (clean === '/players') return 'players';
  if (clean === '/discover') return 'discover';
  if (clean === '/history') return 'history';
  if (clean === '/search') return 'search';
  if (clean === '/womens-football' || clean === '/women') return 'womens-football';
  if (clean === '/tournament-countdowns' || clean === '/countdowns') return 'tournament-countdowns';
  if (clean === '/founder') return 'founder';
  if (clean === '/acknowledgements') return 'acknowledgements';
  if (clean === '/contact') return 'contact';
  if (clean === '/privacy') return 'privacy';
  if (clean === '/terms') return 'terms';
  if (clean === '/about') return 'about';
  if (isAccountPath(clean)) return 'account';
  return 'not-found';
}

function isStandaloneEditorialPath(pathname: string): boolean {
  const clean = pathname.replace(/\/+$/, '') || '/';
  return (
    clean === '/founder' ||
    clean === '/acknowledgements' ||
    clean === '/contact' ||
    clean === '/privacy' ||
    clean === '/terms' ||
    clean === '/about'
  );
}

export function getUserInitials(name?: string | null, email?: string | null): string {
  const cleanName = (name || '').trim();
  if (cleanName) {
    const parts = cleanName.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return cleanName.slice(0, 2).toUpperCase();
  }
  const cleanEmail = (email || '').trim();
  if (cleanEmail) {
    return cleanEmail[0].toUpperCase();
  }
  return 'FB';
}

export interface ToastMessage {
  id: string;
  title: string;
  description: string;
  type?: 'GOAL' | 'INFO' | 'SUCCESS' | 'ALERT';
  timestamp: number;
}

interface GuestPreferences {
  favoriteTeamIds: string[];
  favoriteNationalTeamIds: string[];
  favoritePlayerIds: string[];
  favoriteCompetitionIds: string[];
  favoriteMatchIds: string[];
  preferredCategory: GlobalGenderFilter;
  preferredTimezone: string;
  spoilerFree: boolean;
  privacySettings: {
    adConsent: boolean;
    analyticsConsent: boolean;
  };
}

const DEFAULT_GUEST_PREFS: GuestPreferences = {
  favoriteTeamIds: [],
  favoriteNationalTeamIds: [],
  favoritePlayerIds: [],
  favoriteCompetitionIds: [],
  favoriteMatchIds: [],
  preferredCategory: 'ALL',
  preferredTimezone: getBrowserTimezone(),
  spoilerFree: false,
  privacySettings: {
    adConsent: true,
    analyticsConsent: true,
  },
};

const DEFAULT_NOTIFICATION_SETTINGS = {
  matchStart: true,
  goals: true,
  redCards: true,
  fullTime: true,
  favoriteTeamOnly: false,
};

function readGuestPrefs(): GuestPreferences {
  if (typeof window === 'undefined') return DEFAULT_GUEST_PREFS;
  try {
    const raw = localStorage.getItem('footbuzz_guest_prefs');
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        favoriteTeamIds: Array.isArray(parsed.favoriteTeamIds) ? parsed.favoriteTeamIds : [],
        favoriteNationalTeamIds: Array.isArray(parsed.favoriteNationalTeamIds) ? parsed.favoriteNationalTeamIds : [],
        favoritePlayerIds: Array.isArray(parsed.favoritePlayerIds) ? parsed.favoritePlayerIds : [],
        favoriteCompetitionIds: Array.isArray(parsed.favoriteCompetitionIds) ? parsed.favoriteCompetitionIds : [],
        favoriteMatchIds: Array.isArray(parsed.favoriteMatchIds) ? parsed.favoriteMatchIds : [],
        preferredCategory: ['ALL', 'MEN', 'WOMEN', 'YOUTH', 'UNCLASSIFIED'].includes(parsed.preferredCategory)
          ? parsed.preferredCategory
          : 'ALL',
        preferredTimezone: typeof parsed.preferredTimezone === 'string' && parsed.preferredTimezone
          ? parsed.preferredTimezone
          : getBrowserTimezone(),
        spoilerFree: Boolean(parsed.spoilerFree),
        privacySettings: {
          adConsent: parsed.privacySettings?.adConsent !== false,
          analyticsConsent: parsed.privacySettings?.analyticsConsent !== false,
        },
      };
    }
  } catch {
    // ignore corrupt storage
  }
  return DEFAULT_GUEST_PREFS;
}

function writeGuestPrefs(prefs: GuestPreferences) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem('footbuzz_guest_prefs', JSON.stringify(prefs));
  } catch {
    // ignore storage quota
  }
}

interface AppContextType {
  theme: 'dark' | 'light';
  setTheme: (t: 'dark' | 'light') => void;
  toggleTheme: () => void;

  // Auth & Profile
  user: UserProfile | null;
  firebaseUser: FirebaseUser | null;
  authReady: boolean;
  isLoggedIn: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  sendResetEmail: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  logout: () => Promise<void>;
  updateUserProfile: (updates: Partial<UserProfile>) => Promise<void>;
  deleteAccount: () => Promise<void>;

  // Subscription (server-authoritative)
  subscription: SubscriptionRecord | null;
  isAdFree: boolean;
  refreshSubscription: () => Promise<void>;
  setSubscriptionState: (sub: SubscriptionRecord | null) => void;

  // Global Category, Timezone & Privacy Preferences (works for guests too!)
  preferredCategory: GlobalGenderFilter;
  setPreferredCategory: (cat: GlobalGenderFilter) => void;
  preferredTimezone: string;
  setPreferredTimezone: (tz: string) => void;
  spoilerFree: boolean;
  setSpoilerFree: (enabled: boolean) => void;
  followedTeamIds: string[];
  followedMatchIds: string[];
  privacySettings: { adConsent: boolean; analyticsConsent: boolean };
  updatePrivacySettings: (updates: Partial<{ adConsent: boolean; analyticsConsent: boolean }>) => void;

  // Navigation State
  currentTab: NavTab;
  accountSection: AccountSection;
  setAccountSection: (section: AccountSection) => void;
  navigateTo: (tab: NavTab, params?: Record<string, any>) => void;
  selectedMatchId: string | null;
  selectedTeamId: string | null;
  selectedPlayerId: string | null;
  selectedCompetitionId: string | null;
  selectedConceptId: string | null;
  compareMatchIds: [string, string] | null;
  comparePlayerIds: [string, string] | null;

  // Favorites & Followed (saved to Firestore when logged in, localStorage for guests)
  isTeamFollowed: (teamId: string) => boolean;
  isNationalTeamFollowed: (teamId: string) => boolean;
  isPlayerFollowed: (playerId: string) => boolean;
  isCompetitionFollowed: (compId: string) => boolean;
  isMatchBookmarked: (matchId: string) => boolean;
  isMatchFollowed: (matchId: string) => boolean;
  toggleFollowTeam: (teamId: string) => void;
  toggleFollowNationalTeam: (teamId: string) => void;
  toggleFollowPlayer: (playerId: string) => void;
  toggleFollowCompetition: (compId: string) => void;
  toggleBookmarkMatch: (matchId: string) => void;
  toggleFollowMatch: (matchId: string) => void;

  // Match Reminders
  remindedMatchIds: string[];
  toggleMatchReminder: (matchId: string) => Promise<boolean>;

  // Notification Center
  notifications: InAppNotification[];
  unreadNotificationsCount: number;
  markNotificationAsRead: (id: string) => void;
  clearAllNotifications: () => void;
  notificationModalOpen: boolean;
  setNotificationModalOpen: (open: boolean) => void;
  notificationPreferences: {
    goals: boolean;
    redCards: boolean;
    fullTime: boolean;
    lineups: boolean;
    kickoffSoon: boolean;
    favoriteTeamOnly: boolean;
  };
  updateNotificationPreferences: (
    prefs: Partial<{
      goals: boolean;
      redCards: boolean;
      fullTime: boolean;
      lineups: boolean;
      kickoffSoon: boolean;
      favoriteTeamOnly: boolean;
    }>
  ) => void;

  // Real Data Freshness & Live Ticker
  elapsedFreshnessSeconds: number;
  liveModeMatchId: string | null;
  setLiveModeMatchId: (id: string | null) => void;

  // Pick Your 5 matches
  picked5MatchIds: string[];
  togglePick5Match: (matchId: string) => void;

  // Toast Notifications
  toasts: ToastMessage[];
  addToast: (title: string, description: string, type?: ToastMessage['type']) => void;
  removeToast: (id: string) => void;

  // Search query persistence
  globalSearchQuery: string;
  setGlobalSearchQuery: (q: string) => void;

  // Selected League Filter
  selectedLeagueFilter: string;
  setSelectedLeagueFilter: (league: string) => void;

  // Modals
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  introModalOpen: boolean;
  setIntroModalOpen: (open: boolean) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

function mapFirebaseErrorMessage(err: any): string {
  const code = err?.code || '';
  if (code === 'auth/operation-not-allowed') {
    return 'This sign-in method is not yet enabled in Firebase Console. Enable Google and Email/Password under Firebase Console → Authentication → Sign-in method.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This domain is not yet authorized for sign-in. Add footbuzz.in and www.footbuzz.in under Firebase Console → Authentication → Settings → Authorized domains.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'An account with this email already exists. Try signing in instead.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Invalid email or password.';
  }
  if (code === 'auth/weak-password') {
    return 'Password should be at least 6 characters long.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Sign-in window was closed before finishing.';
  }
  if (code === 'auth/cancelled-popup-request') {
    return 'Another sign-in window is already open. Please finish or close it and try again.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Sign-in popup was blocked by your browser. Please allow popups for this site.';
  }
  if (code === 'auth/account-exists-with-different-credential') {
    return 'An account already exists with this email using a different sign-in method.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error during sign-in. Check your internet connection and try again.';
  }
  if (code === 'auth/invalid-api-key' || code === 'auth/internal-error') {
    return 'Authentication service configuration error. Please try again later.';
  }
  if (code === 'auth/requires-recent-login') {
    return 'For security, please sign out and sign back in before deleting your account.';
  }
  return err?.message || 'Authentication failed. Please try again.';
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<'dark' | 'light'>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('footbuzz_theme');
      if (saved === 'light' || saved === 'dark') return saved;
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        return 'dark';
      }
    }
    return 'light';
  });

  const [guestPrefs, setGuestPrefs] = useState<GuestPreferences>(() => readGuestPrefs());
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [subscription, setSubscription] = useState<SubscriptionRecord | null>(null);

  const [currentTab, setCurrentTab] = useState<NavTab>(() => {
    if (typeof window !== 'undefined') {
      return resolveTabFromPathname(window.location.pathname);
    }
    return 'home';
  });
  const [accountSection, setAccountSectionState] = useState<AccountSection>(() => {
    if (typeof window !== 'undefined') {
      return resolveAccountSectionFromPathname(window.location.pathname);
    }
    return 'profile';
  });
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(() =>
    typeof window !== 'undefined' ? parseEntityDeepLink(window.location.pathname)?.matchId ?? null : null
  );
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(() =>
    typeof window !== 'undefined' ? parseEntityDeepLink(window.location.pathname)?.teamId ?? null : null
  );
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(() =>
    typeof window !== 'undefined' ? parseEntityDeepLink(window.location.pathname)?.playerId ?? null : null
  );
  const [selectedCompetitionId, setSelectedCompetitionId] = useState<string | null>(() =>
    typeof window !== 'undefined' ? parseEntityDeepLink(window.location.pathname)?.competitionId ?? null : null
  );
  const [selectedConceptId, setSelectedConceptId] = useState<string | null>(null);
  const [compareMatchIds, setCompareMatchIds] = useState<[string, string] | null>(null);
  const [comparePlayerIds, setComparePlayerIds] = useState<[string, string] | null>(null);

  const [globalSearchQuery, setGlobalSearchQuery] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const q = new URLSearchParams(window.location.search).get('q');
      if (q) return q;
    }
    return '';
  });
  const [selectedLeagueFilter, setSelectedLeagueFilter] = useState<string>('all');
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [introModalOpen, setIntroModalOpen] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const path = window.location.pathname || '';
      const params = new URLSearchParams(window.location.search || '');
      if (
        isStandaloneEditorialPath(path) ||
        isAccountPath(path) ||
        path.includes('/match') ||
        path.includes('/news') ||
        params.has('match') ||
        params.has('matchId') ||
        params.has('news')
      ) {
        return false;
      }
      try {
        return localStorage.getItem('footbuzz_intro_seen') !== 'true';
      } catch {
        return false;
      }
    }
    return false;
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const guestPrefsRef = useRef(guestPrefs);
  guestPrefsRef.current = guestPrefs;
  const pendingDisplayNameRef = useRef<string | null>(null);
  const profileDocExistsRef = useRef<string | null>(null);
  const currentTabRef = useRef<NavTab>(currentTab);
  currentTabRef.current = currentTab;
  const googleSignInPendingRef = useRef<boolean>(false);

  const addToast = useCallback((title: string, description: string, type: ToastMessage['type'] = 'INFO') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [{ id, title, description, type, timestamp: Date.now() }, ...prev.slice(0, 4)]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Persist theme
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    localStorage.setItem('footbuzz_theme', theme);
  }, [theme]);

  // Persist guest preferences locally
  useEffect(() => {
    writeGuestPrefs(guestPrefs);
  }, [guestPrefs]);

  // Clean up any legacy mock user entry from FootBuzz 1.0
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('footbuzz_user');
    }
  }, []);

  // Build an immediate UserProfile directly from the authenticated FirebaseUser so UI never stalls
  const buildProfileFromAuth = useCallback((fbUser: FirebaseUser): UserProfile => {
    const provider: 'google' | 'email' = fbUser.providerData.some((p) => p.providerId === 'google.com')
      ? 'google'
      : 'email';
    const gp = guestPrefsRef.current;
    const rawName = pendingDisplayNameRef.current || fbUser.displayName || fbUser.email?.split('@')[0] || 'Football Fan';
    const creationIso = fbUser.metadata?.creationTime
      ? new Date(fbUser.metadata.creationTime).toISOString().split('T')[0]
      : new Date().toISOString().split('T')[0];

    return {
      id: fbUser.uid,
      email: fbUser.email || '',
      name: rawName.trim().slice(0, 80) || 'Football Fan',
      avatarUrl: fbUser.photoURL || '',
      authProvider: provider,
      emailVerified: fbUser.emailVerified,
      favoriteTeamIds: gp.favoriteTeamIds.slice(0, 50),
      favoriteNationalTeamIds: gp.favoriteNationalTeamIds.slice(0, 30),
      favoritePlayerIds: gp.favoritePlayerIds.slice(0, 50),
      favoriteCompetitionIds: gp.favoriteCompetitionIds.slice(0, 40),
      favoriteMatchIds: gp.favoriteMatchIds.slice(0, 50),
      preferredCategory: gp.preferredCategory,
      preferredTimezone: gp.preferredTimezone.slice(0, 64) || 'UTC',
      notificationSettings: { ...DEFAULT_NOTIFICATION_SETTINGS },
      privacySettings: {
        adConsent: gp.privacySettings.adConsent !== false,
        analyticsConsent: gp.privacySettings.analyticsConsent !== false,
      },
      joinedDate: creationIso,
    };
  }, []);

  const toFirestoreTimestampDateString = (value: any, fallback: string): string => {
    if (value && typeof value.toDate === 'function') {
      try {
        return value.toDate().toISOString().split('T')[0];
      } catch {
        return fallback;
      }
    }
    if (typeof value === 'string' && value.length >= 10) {
      return value.slice(0, 10);
    }
    return fallback;
  };

  // Load or initialize Firestore user profile using the EXACT schema required by firestore.rules
  const syncProfileFromFirestore = useCallback(async (fbUser: FirebaseUser) => {
    const fallbackProfile = buildProfileFromAuth(fbUser);
    if (!db) {
      setUser(fallbackProfile);
      return;
    }

    const userRef = doc(db, 'users', fbUser.uid);
    const provider: 'google' | 'email' = fbUser.providerData.some((p) => p.providerId === 'google.com')
      ? 'google'
      : 'email';

    try {
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        profileDocExistsRef.current = fbUser.uid;
        const data = snap.data();
        const notifSettings = {
          matchStart: data.notificationSettings?.matchStart !== false,
          goals: data.notificationSettings?.goals !== false,
          redCards: data.notificationSettings?.redCards !== false,
          fullTime: data.notificationSettings?.fullTime !== false,
          favoriteTeamOnly: Boolean(data.notificationSettings?.favoriteTeamOnly),
        };
        const profile: UserProfile = {
          id: fbUser.uid,
          email: fbUser.email || String(data.email || ''),
          name: String(
            pendingDisplayNameRef.current ||
              data.displayName ||
              fbUser.displayName ||
              fbUser.email?.split('@')[0] ||
              'Football Fan'
          )
            .trim()
            .slice(0, 80),
          avatarUrl: fbUser.photoURL || '',
          authProvider: provider,
          emailVerified: fbUser.emailVerified,
          favoriteTeamIds: Array.isArray(data.favoriteTeamIds) ? data.favoriteTeamIds.slice(0, 50) : [],
          favoriteNationalTeamIds: Array.isArray(data.favoriteNationalTeamIds)
            ? data.favoriteNationalTeamIds.slice(0, 30)
            : [],
          favoritePlayerIds: Array.isArray(data.favoritePlayerIds) ? data.favoritePlayerIds.slice(0, 50) : [],
          favoriteCompetitionIds: Array.isArray(data.favoriteCompetitionIds)
            ? data.favoriteCompetitionIds.slice(0, 40)
            : [],
          favoriteMatchIds: Array.isArray(data.favoriteMatchIds) ? data.favoriteMatchIds.slice(0, 50) : [],
          preferredCategory: ['ALL', 'MEN', 'WOMEN', 'YOUTH', 'UNCLASSIFIED'].includes(data.preferredCategory)
            ? data.preferredCategory
            : 'ALL',
          preferredTimezone:
            typeof data.preferredTimezone === 'string' && data.preferredTimezone.trim()
              ? data.preferredTimezone.trim().slice(0, 64)
              : getBrowserTimezone().slice(0, 64),
          notificationSettings: notifSettings,
          privacySettings: {
            adConsent: data.privacySettings?.adConsent !== false,
            analyticsConsent: data.privacySettings?.analyticsConsent !== false,
          },
          joinedDate: toFirestoreTimestampDateString(data.createdAt, fallbackProfile.joinedDate),
          updatedAt: toFirestoreTimestampDateString(data.updatedAt, new Date().toISOString().split('T')[0]),
        };
        // Ignore stale sync if user signed out or switched accounts mid-flight
        if (auth?.currentUser?.uid === fbUser.uid) {
          setUser(profile);
          setNotificationPreferences((prev) => ({
            ...prev,
            goals: notifSettings.goals,
            redCards: notifSettings.redCards,
            fullTime: notifSettings.fullTime,
            kickoffSoon: notifSettings.matchStart,
            favoriteTeamOnly: notifSettings.favoriteTeamOnly,
          }));
        }
      } else {
        const gp = guestPrefsRef.current;
        const cleanEmail = (fbUser.email || '').trim().slice(0, 254);
        const cleanDisplayName = fallbackProfile.name.trim().slice(0, 80) || 'Football Fan';
        const cleanTimezone = (gp.preferredTimezone || getBrowserTimezone() || 'UTC').trim().slice(0, 64);

        const newDocPayload = {
          uid: fbUser.uid,
          displayName: cleanDisplayName,
          email: cleanEmail,
          authProvider: provider,
          preferredCategory: ['ALL', 'MEN', 'WOMEN', 'YOUTH', 'UNCLASSIFIED'].includes(gp.preferredCategory)
            ? gp.preferredCategory
            : 'ALL',
          preferredTimezone: cleanTimezone,
          favoriteTeamIds: gp.favoriteTeamIds.filter((s) => typeof s === 'string').slice(0, 50),
          favoriteNationalTeamIds: gp.favoriteNationalTeamIds.filter((s) => typeof s === 'string').slice(0, 30),
          favoritePlayerIds: gp.favoritePlayerIds.filter((s) => typeof s === 'string').slice(0, 50),
          favoriteCompetitionIds: gp.favoriteCompetitionIds.filter((s) => typeof s === 'string').slice(0, 40),
          favoriteMatchIds: gp.favoriteMatchIds.filter((s) => typeof s === 'string').slice(0, 50),
          notificationSettings: { ...DEFAULT_NOTIFICATION_SETTINGS },
          privacySettings: {
            adConsent: Boolean(gp.privacySettings.adConsent !== false),
            analyticsConsent: Boolean(gp.privacySettings.analyticsConsent !== false),
          },
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        if (cleanEmail.length >= 3) {
          try {
            await setDoc(userRef, newDocPayload);
            profileDocExistsRef.current = fbUser.uid;
          } catch (writeErr) {
            console.error('Firestore profile create failed (keeping Auth session active):', {
              operationType: OperationType.CREATE,
              path: `users/${fbUser.uid}`,
              error: writeErr instanceof Error ? writeErr.message : String(writeErr),
            });
          }
        }
        if (auth?.currentUser?.uid === fbUser.uid) {
          setUser({
            ...fallbackProfile,
            name: cleanDisplayName,
            email: cleanEmail,
          });
        }
      }
    } catch (readErr) {
      // NEVER throw out of onAuthStateChanged — keep real Firebase Auth session intact
      console.error('Firestore profile read failed (keeping Auth session active):', {
        operationType: OperationType.GET,
        path: `users/${fbUser.uid}`,
        error: readErr instanceof Error ? readErr.message : String(readErr),
      });
      if (auth?.currentUser?.uid === fbUser.uid) {
        setUser((prev) => (prev?.id === fbUser.uid ? prev : fallbackProfile));
      }
    }
  }, [buildProfileFromAuth]);

  const refreshSubscription = useCallback(async () => {
    if (!auth?.currentUser) {
      setSubscription(null);
      return;
    }
    const sub = await fetchSubscriptionStatus();
    if (auth?.currentUser) {
      setSubscription(sub);
    }
  }, []);

  // Subscribe to real Firebase Auth state (single source of truth)
  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser) {
        setUser((prev) => (prev?.id === fbUser.uid ? { ...prev, emailVerified: fbUser.emailVerified, avatarUrl: fbUser.photoURL || prev.avatarUrl } : buildProfileFromAuth(fbUser)));
        setAuthReady(true);
        void syncProfileFromFirestore(fbUser);
        void refreshSubscription();
      } else {
        profileDocExistsRef.current = null;
        pendingDisplayNameRef.current = null;
        setUser(null);
        setSubscription(null);
        setNotifications([]);
        setAuthReady(true);
      }
    });
    return () => unsub();
  }, [buildProfileFromAuth, syncProfileFromFirestore, refreshSubscription]);

  // Automatically redirect legacy URLs (/match/:id, /team/:id, /player/:id, /league/:id)
  // to clean FootBuzz canonical slugs in-browser (preserving bookmarks & shared links)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const pathname = window.location.pathname;
    const parsed = parseFootBuzzPathname(pathname);
    if (!parsed || !parsed.isLegacy) return;

    const replaceUrl = (nextPath: string) => {
      if (window.location.pathname !== nextPath) {
        window.history.replaceState(window.history.state, '', nextPath);
      }
    };

    if (parsed.kind === 'legacy-team') {
      const t = footballApi.getTeamById(parsed.slug);
      replaceUrl(getTeamPath(t || parsed.slug));
    } else if (parsed.kind === 'legacy-player') {
      const p = footballApi.getPlayerById(parsed.slug);
      replaceUrl(getPlayerPath(p || parsed.slug));
    } else if (parsed.kind === 'legacy-competition') {
      const c = footballApi.getCompetitionById(parsed.slug);
      replaceUrl(getCompetitionPath(c || parsed.slug));
    } else if (parsed.kind === 'legacy-standings') {
      const c = footballApi.getCompetitionById(parsed.slug);
      replaceUrl(getStandingsPath(c || parsed.slug));
    } else if (parsed.kind === 'legacy-match') {
      const m = footballApi.getMatchById(parsed.slug);
      if (m) {
        replaceUrl(getMatchPath(footballApi.getMatchSlug(m)));
      } else {
        fetch(`/api/resolve?type=match&slug=${encodeURIComponent(parsed.slug)}`)
          .then((r) => (r.ok ? r.json() : null))
          .then((data) => {
            if (data?.found && data.slug) {
              replaceUrl(getMatchPath(data.slug));
            }
          })
          .catch(() => {});
      }
    }
  }, []);

  // History popstate support for /founder, /contact, account, and canonical entity routes
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopState = () => {
      const pathname = window.location.pathname;
      const tab = resolveTabFromPathname(pathname);
      setCurrentTab(tab);
      const deep = parseEntityDeepLink(pathname);
      if (deep?.matchId) setSelectedMatchId(deep.matchId);
      if (deep?.teamId) setSelectedTeamId(deep.teamId);
      if (deep?.playerId) setSelectedPlayerId(deep.playerId);
      if (deep?.competitionId) setSelectedCompetitionId(deep.competitionId);
      if (isAccountPath(pathname)) {
        setAccountSectionState(resolveAccountSectionFromPathname(pathname));
      }
      if (tab === 'search') {
        const q = new URLSearchParams(window.location.search).get('q') || '';
        setGlobalSearchQuery(q);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Persist partial updates using EXACT allowed keys and bounds from firestore.rules
  const persistUserPatch = useCallback(async (patch: Record<string, any>) => {
    const current = auth?.currentUser;
    if (!current || !db) return;
    const sanitized: Record<string, any> = {};

    if (typeof patch.displayName === 'string' && patch.displayName.trim()) {
      sanitized.displayName = patch.displayName.trim().slice(0, 80);
    } else if (typeof patch.name === 'string' && patch.name.trim()) {
      sanitized.displayName = patch.name.trim().slice(0, 80);
    }
    if (['ALL', 'MEN', 'WOMEN', 'YOUTH', 'UNCLASSIFIED'].includes(patch.preferredCategory)) {
      sanitized.preferredCategory = patch.preferredCategory;
    }
    if (typeof patch.preferredTimezone === 'string' && patch.preferredTimezone.trim()) {
      sanitized.preferredTimezone = patch.preferredTimezone.trim().slice(0, 64);
    }
    if (Array.isArray(patch.favoriteTeamIds)) {
      sanitized.favoriteTeamIds = patch.favoriteTeamIds.filter((s: unknown) => typeof s === 'string').slice(0, 50);
    }
    if (Array.isArray(patch.favoriteNationalTeamIds)) {
      sanitized.favoriteNationalTeamIds = patch.favoriteNationalTeamIds.filter((s: unknown) => typeof s === 'string').slice(0, 30);
    }
    if (Array.isArray(patch.favoritePlayerIds)) {
      sanitized.favoritePlayerIds = patch.favoritePlayerIds.filter((s: unknown) => typeof s === 'string').slice(0, 50);
    }
    if (Array.isArray(patch.favoriteCompetitionIds)) {
      sanitized.favoriteCompetitionIds = patch.favoriteCompetitionIds.filter((s: unknown) => typeof s === 'string').slice(0, 40);
    }
    if (Array.isArray(patch.favoriteMatchIds)) {
      sanitized.favoriteMatchIds = patch.favoriteMatchIds.filter((s: unknown) => typeof s === 'string').slice(0, 50);
    }
    if (patch.notificationSettings && typeof patch.notificationSettings === 'object') {
      sanitized.notificationSettings = {
        matchStart: Boolean(patch.notificationSettings.matchStart),
        goals: Boolean(patch.notificationSettings.goals),
        redCards: Boolean(patch.notificationSettings.redCards),
        fullTime: Boolean(patch.notificationSettings.fullTime),
        favoriteTeamOnly: Boolean(patch.notificationSettings.favoriteTeamOnly),
      };
    }
    if (patch.privacySettings && typeof patch.privacySettings === 'object') {
      sanitized.privacySettings = {
        adConsent: Boolean(patch.privacySettings.adConsent),
        analyticsConsent: Boolean(patch.privacySettings.analyticsConsent),
      };
    }

    if (Object.keys(sanitized).length === 0) return;

    const uid = current.uid;
    const userRef = doc(db, 'users', uid);
    try {
      await updateDoc(userRef, {
        ...sanitized,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.error('Firestore profile update failed:', {
        operationType: OperationType.UPDATE,
        path: `users/${uid}`,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }, []);

  // --- Auth Actions ---
  const signInWithGoogle = async () => {
    if (!auth) throw new Error('Firebase Auth is not initialized.');
    if (googleSignInPendingRef.current) return;
    googleSignInPendingRef.current = true;
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      setFirebaseUser(cred.user);
      setUser((prev) => (prev?.id === cred.user.uid ? prev : buildProfileFromAuth(cred.user)));
      setAuthReady(true);
      setAuthModalOpen(false);
      addToast('Signed In with Google', `Welcome, ${cred.user.displayName || cred.user.email}`, 'SUCCESS');
    } catch (err: any) {
      throw new Error(mapFirebaseErrorMessage(err));
    } finally {
      googleSignInPendingRef.current = false;
    }
  };

  const signInWithEmail = async (email: string, password: string) => {
    if (!auth) throw new Error('Firebase Auth is not initialized.');
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      setFirebaseUser(cred.user);
      setUser((prev) => (prev?.id === cred.user.uid ? prev : buildProfileFromAuth(cred.user)));
      setAuthReady(true);
      setAuthModalOpen(false);
      addToast('Welcome Back', `Signed in as ${cred.user.displayName || cred.user.email}`, 'SUCCESS');
    } catch (err: any) {
      throw new Error(mapFirebaseErrorMessage(err));
    }
  };

  const registerWithEmail = async (name: string, email: string, password: string) => {
    if (!auth) throw new Error('Firebase Auth is not initialized.');
    const cleanName = name.trim().slice(0, 80);
    pendingDisplayNameRef.current = cleanName || null;
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (cleanName) {
        await updateProfile(cred.user, { displayName: cleanName });
        await persistUserPatch({ displayName: cleanName });
      }
      setFirebaseUser(cred.user);
      setUser((prev) =>
        prev?.id === cred.user.uid
          ? { ...prev, name: cleanName || prev.name }
          : { ...buildProfileFromAuth(cred.user), name: cleanName || cred.user.email?.split('@')[0] || 'Football Fan' }
      );
      setAuthReady(true);
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // non-fatal if verification email is throttled
      }
      setAuthModalOpen(false);
      addToast('Account Created', 'Please check your inbox to verify your email address.', 'SUCCESS');
    } catch (err: any) {
      pendingDisplayNameRef.current = null;
      throw new Error(mapFirebaseErrorMessage(err));
    } finally {
      pendingDisplayNameRef.current = null;
    }
  };

  const sendResetEmail = async (email: string) => {
    if (!auth) throw new Error('Firebase Auth is not initialized.');
    try {
      await sendPasswordResetEmail(auth, email.trim());
      addToast('Reset Email Sent', 'Check your inbox for password reset instructions.', 'SUCCESS');
    } catch (err: any) {
      throw new Error(mapFirebaseErrorMessage(err));
    }
  };

  const resendVerificationEmail = async () => {
    if (!auth?.currentUser) return;
    try {
      await sendEmailVerification(auth.currentUser);
      addToast('Verification Sent', 'Check your email inbox to confirm your address.', 'SUCCESS');
    } catch (err: any) {
      addToast('Could Not Send', mapFirebaseErrorMessage(err), 'ALERT');
    }
  };

  const logout = async () => {
    if (!auth) return;
    try {
      await signOut(auth);
      profileDocExistsRef.current = null;
      pendingDisplayNameRef.current = null;
      setFirebaseUser(null);
      setUser(null);
      setSubscription(null);
      setNotifications([]);
      setAuthModalOpen(false);
      setAccountSectionState('profile');
      if (typeof window !== 'undefined') {
        localStorage.removeItem('footbuzz_user');
      }
      if (currentTabRef.current === 'account') {
        setCurrentTab('home');
        if (typeof window !== 'undefined') {
          window.history.pushState({ tab: 'home' }, '', '/');
        }
      }
      addToast('Signed Out', 'You have been signed out of FootBuzz.', 'INFO');
    } catch (err: any) {
      addToast('Sign Out Error', mapFirebaseErrorMessage(err), 'ALERT');
    }
  };

  const updateUserProfile = async (updates: Partial<UserProfile>) => {
    if (!auth?.currentUser) return;
    const allowed: Record<string, any> = {};
    if (typeof updates.name === 'string' && updates.name.trim()) {
      allowed.name = updates.name.trim().slice(0, 80);
    }
    if (Array.isArray(updates.favoriteTeamIds)) allowed.favoriteTeamIds = updates.favoriteTeamIds.slice(0, 50);
    if (Array.isArray(updates.favoriteNationalTeamIds)) allowed.favoriteNationalTeamIds = updates.favoriteNationalTeamIds.slice(0, 30);
    if (Array.isArray(updates.favoritePlayerIds)) allowed.favoritePlayerIds = updates.favoritePlayerIds.slice(0, 50);
    if (Array.isArray(updates.favoriteCompetitionIds)) allowed.favoriteCompetitionIds = updates.favoriteCompetitionIds.slice(0, 40);
    if (Array.isArray(updates.favoriteMatchIds)) allowed.favoriteMatchIds = updates.favoriteMatchIds.slice(0, 50);
    if (updates.preferredCategory) allowed.preferredCategory = updates.preferredCategory;
    if (updates.preferredTimezone) allowed.preferredTimezone = updates.preferredTimezone.slice(0, 64);
    if (updates.notificationSettings) allowed.notificationSettings = updates.notificationSettings;
    if (updates.privacySettings) allowed.privacySettings = updates.privacySettings;

    setUser((prev) => (prev ? { ...prev, ...allowed } : prev));
    if (allowed.name && auth?.currentUser) {
      try {
        await updateProfile(auth.currentUser, { displayName: allowed.name });
      } catch {
        // ignore profile displayName error
      }
    }
    await persistUserPatch(allowed);
    addToast('Profile Updated', 'Your settings have been saved.', 'SUCCESS');
  };

  const deleteAccount = async () => {
    const current = auth?.currentUser;
    if (!current) return;
    if (db) {
      try {
        await deleteDoc(doc(db, 'users', current.uid));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `users/${current.uid}`);
      }
    }
    try {
      await deleteUser(current);
      profileDocExistsRef.current = null;
      setFirebaseUser(null);
      setUser(null);
      setSubscription(null);
      setNotifications([]);
      setCurrentTab('home');
      if (typeof window !== 'undefined') {
        localStorage.removeItem('footbuzz_user');
        window.history.pushState({ tab: 'home' }, '', '/');
      }
      addToast('Account Deleted', 'Your account and saved profile have been permanently deleted.', 'ALERT');
    } catch (err: any) {
      throw new Error(mapFirebaseErrorMessage(err));
    }
  };

  // --- Shared Preferences (works for guests & authenticated users) ---
  const preferredCategory: GlobalGenderFilter = user?.preferredCategory || guestPrefs.preferredCategory || 'ALL';
  const setPreferredCategory = (cat: GlobalGenderFilter) => {
    setGuestPrefs((prev) => ({ ...prev, preferredCategory: cat }));
    if (user) {
      setUser((prev) => (prev ? { ...prev, preferredCategory: cat } : null));
      persistUserPatch({ preferredCategory: cat });
    }
  };

  const preferredTimezone: string = user?.preferredTimezone || guestPrefs.preferredTimezone || getBrowserTimezone();
  const setPreferredTimezone = (tz: string) => {
    setGuestPrefs((prev) => ({ ...prev, preferredTimezone: tz }));
    if (user) {
      setUser((prev) => (prev ? { ...prev, preferredTimezone: tz } : null));
      persistUserPatch({ preferredTimezone: tz });
    }
    addToast('Timezone Updated', `Kickoff times now shown in ${tz}.`, 'INFO');
  };

  const spoilerFree = Boolean(guestPrefs.spoilerFree);
  const setSpoilerFree = (enabled: boolean) => {
    setGuestPrefs((prev) => ({ ...prev, spoilerFree: enabled }));
  };

  const followedTeamIds = user
    ? [...(user.favoriteTeamIds || []), ...(user.favoriteNationalTeamIds || [])]
    : [...(guestPrefs.favoriteTeamIds || []), ...(guestPrefs.favoriteNationalTeamIds || [])];
  const followedMatchIds = user ? (user.favoriteMatchIds || []) : (guestPrefs.favoriteMatchIds || []);

  const privacySettings = user?.privacySettings || guestPrefs.privacySettings;
  const updatePrivacySettings = (updates: Partial<{ adConsent: boolean; analyticsConsent: boolean }>) => {
    const next = {
      adConsent: updates.adConsent ?? privacySettings.adConsent,
      analyticsConsent: updates.analyticsConsent ?? privacySettings.analyticsConsent,
    };
    setGuestPrefs((prev) => ({ ...prev, privacySettings: next }));
    if (user) {
      setUser((prev) => (prev ? { ...prev, privacySettings: next } : null));
      persistUserPatch({ privacySettings: next });
    }
    addToast('Privacy Updated', 'Your consent preferences have been saved.', 'SUCCESS');
  };

  // --- Favorites (Guests save in localStorage; signed-in users sync to Firestore) ---
  const toggleArrayPref = (
    field: 'favoriteTeamIds' | 'favoriteNationalTeamIds' | 'favoritePlayerIds' | 'favoriteCompetitionIds' | 'favoriteMatchIds',
    id: string,
    addedTitle: string,
    removedTitle: string
  ) => {
    const currentList = user ? (user[field] || []) : (guestPrefs[field] || []);
    const exists = currentList.includes(id);
    const updated = exists ? currentList.filter((item) => item !== id) : [...currentList, id];

    if (user) {
      setUser((prev) => (prev ? { ...prev, [field]: updated } : null));
      persistUserPatch({ [field]: updated });
    } else {
      setGuestPrefs((prev) => ({ ...prev, [field]: updated }));
    }

    addToast(exists ? removedTitle : addedTitle, user ? 'Synced to your account.' : 'Saved locally on this device.', exists ? 'INFO' : 'SUCCESS');
  };

  const isTeamFollowed = (id: string) => (user ? user.favoriteTeamIds : guestPrefs.favoriteTeamIds).includes(id);
  const isNationalTeamFollowed = (id: string) =>
    (user ? (user.favoriteNationalTeamIds || []) : guestPrefs.favoriteNationalTeamIds).includes(id);
  const isPlayerFollowed = (id: string) => (user ? user.favoritePlayerIds : guestPrefs.favoritePlayerIds).includes(id);
  const isCompetitionFollowed = (id: string) =>
    (user ? user.favoriteCompetitionIds : guestPrefs.favoriteCompetitionIds).includes(id);
  const isMatchBookmarked = (id: string) => (user ? user.favoriteMatchIds : guestPrefs.favoriteMatchIds).includes(id);

  const toggleFollowTeam = (id: string) => toggleArrayPref('favoriteTeamIds', id, 'Club Followed', 'Club Unfollowed');
  const toggleFollowNationalTeam = (id: string) =>
    toggleArrayPref('favoriteNationalTeamIds', id, 'National Team Followed', 'National Team Unfollowed');
  const toggleFollowPlayer = (id: string) => toggleArrayPref('favoritePlayerIds', id, 'Player Followed', 'Player Unfollowed');
  const toggleFollowCompetition = (id: string) =>
    toggleArrayPref('favoriteCompetitionIds', id, 'Competition Followed', 'Competition Unfollowed');
  const toggleBookmarkMatch = (id: string) => toggleArrayPref('favoriteMatchIds', id, 'Match Saved', 'Match Removed');

  const setAccountSection = (section: AccountSection) => {
    setAccountSectionState(section);
    if (typeof window !== 'undefined' && currentTabRef.current === 'account') {
      const nextPath = ACCOUNT_SECTION_PATHS[section];
      const currentClean = window.location.pathname.replace(/\/+$/, '') || '/';
      if (currentClean !== nextPath) {
        window.history.pushState({ tab: 'account', section }, '', nextPath);
      }
    }
  };

  const navigateTo = (tab: NavTab, params?: Record<string, any>) => {
    setCurrentTab(tab);
    let targetSection: AccountSection | undefined;
    if (params) {
      if (params.matchId !== undefined) setSelectedMatchId(params.matchId);
      if (params.teamId !== undefined) setSelectedTeamId(params.teamId);
      if (params.playerId !== undefined) setSelectedPlayerId(params.playerId);
      if (params.competitionId !== undefined) setSelectedCompetitionId(params.competitionId);
      if (params.conceptId !== undefined) setSelectedConceptId(params.conceptId);
      if (params.compareMatchIds !== undefined) setCompareMatchIds(params.compareMatchIds);
      if (params.comparePlayerIds !== undefined) setComparePlayerIds(params.comparePlayerIds);
      if (params.query !== undefined) setGlobalSearchQuery(params.query);
      if (
        params.section === 'profile' ||
        params.section === 'favourite-teams' ||
        params.section === 'saved-matches' ||
        params.section === 'settings'
      ) {
        targetSection = params.section;
        setAccountSectionState(params.section);
      }
    }
    if (typeof window !== 'undefined') {
      const currentClean = window.location.pathname.replace(/\/+$/, '') || '/';
      if (tab === 'account') {
        const nextPath = ACCOUNT_SECTION_PATHS[targetSection || accountSection] || '/profile';
        if (currentClean !== nextPath) {
          window.history.pushState({ tab, section: targetSection || accountSection }, '', nextPath);
        }
      } else if (tab === 'search') {
        const targetQ = params?.query !== undefined ? String(params.query).trim() : globalSearchQuery.trim();
        const nextUrl = targetQ ? `/search?q=${encodeURIComponent(targetQ)}` : '/search';
        if (`${window.location.pathname}${window.location.search}` !== nextUrl) {
          window.history.pushState({ tab, query: targetQ }, '', nextUrl);
        }
      } else if (tab === 'match-centre' && (params?.matchId ?? selectedMatchId)) {
        const rawId = String(params?.matchId ?? selectedMatchId);
        const matchObj = params?.match || footballApi.getMatchById(rawId);
        const slug = matchObj
          ? footballApi.getMatchSlug(matchObj)
          : params?.matchSlug || (rawId.includes('-vs-') ? rawId : buildMatchSlugFromMatch({ homeTeam: { name: 'match' }, awayTeam: { name: 'centre' }, date: '', id: rawId } as any, true));
        const nextPath = getMatchPath(slug);
        if (currentClean !== nextPath) window.history.pushState({ tab, matchId: rawId, slug }, '', nextPath);
      } else if (tab === 'team-detail' && (params?.teamId ?? selectedTeamId)) {
        const rawId = String(params?.teamId ?? selectedTeamId);
        const teamObj = footballApi.getTeamById(rawId);
        const slug = teamObj ? buildTeamSlug(teamObj.name, teamObj.id) : params?.teamName ? buildTeamSlug(params.teamName, rawId) : buildTeamSlug(rawId.replace(/^team-/i, ''), rawId);
        const nextPath = getTeamPath(slug);
        if (currentClean !== nextPath) window.history.pushState({ tab, teamId: rawId, slug }, '', nextPath);
      } else if (tab === 'player-detail' && (params?.playerId ?? selectedPlayerId)) {
        const rawId = String(params?.playerId ?? selectedPlayerId);
        const playerObj = footballApi.getPlayerById(rawId);
        const slug = playerObj ? buildPlayerSlug(playerObj.name, playerObj.id) : params?.playerName ? buildPlayerSlug(params.playerName, rawId) : buildPlayerSlug(rawId.replace(/^player-/i, ''), rawId);
        const nextPath = getPlayerPath(slug);
        if (currentClean !== nextPath) window.history.pushState({ tab, playerId: rawId, slug }, '', nextPath);
      } else if (tab === 'competition-detail' && (params?.competitionId ?? selectedCompetitionId)) {
        const rawId = String(params?.competitionId ?? selectedCompetitionId);
        const compObj = footballApi.getCompetitionById(rawId);
        const slug = compObj ? buildCompetitionSlug(compObj.name, compObj.id) : buildCompetitionSlug(rawId);
        const nextPath = params?.view === 'standings' ? getStandingsPath(slug) : getCompetitionPath(slug);
        if (currentClean !== nextPath) window.history.pushState({ tab, competitionId: rawId, slug }, '', nextPath);
      } else if (
        tab === 'competitions' ||
        tab === 'discover' ||
        tab === 'matches' ||
        tab === 'history' ||
        tab === 'womens-football' ||
        tab === 'tournament-countdowns' ||
        tab === 'lightning-news'
      ) {
        const tabPaths: Record<string, string> = {
          competitions: '/competitions',
          discover: '/discover',
          matches: '/matches',
          history: '/history',
          'womens-football': '/womens-football',
          'tournament-countdowns': '/tournament-countdowns',
          'lightning-news': '/news',
        };
        const nextPath = tabPaths[tab] || '/';
        if (currentClean !== nextPath) window.history.pushState({ tab }, '', nextPath);
      } else if (
        tab === 'founder' ||
        tab === 'acknowledgements' ||
        tab === 'contact' ||
        tab === 'privacy' ||
        tab === 'terms' ||
        tab === 'about'
      ) {
        const nextPath = `/${tab}`;
        if (currentClean !== nextPath) {
          window.history.pushState({ tab }, '', nextPath);
        }
      } else if (
        isStandaloneEditorialPath(currentClean) ||
        isAccountPath(currentClean) ||
        isEntityDeepLinkPath(currentClean) ||
        currentClean !== '/'
      ) {
        window.history.pushState({ tab }, '', '/');
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Match Reminders
  const [remindedMatchIds, setRemindedMatchIds] = useState<string[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('footbuzz_reminded_matches');
        return saved ? JSON.parse(saved) : [];
      } catch {
        return [];
      }
    }
    return [];
  });

  const toggleMatchReminder = async (matchId: string): Promise<boolean> => {
    const exists = remindedMatchIds.includes(matchId);
    if (exists) {
      const next = remindedMatchIds.filter((id) => id !== matchId);
      setRemindedMatchIds(next);
      try { localStorage.setItem('footbuzz_reminded_matches', JSON.stringify(next)); } catch {}
      addToast('Reminder Removed', 'Kickoff alert cancelled for this fixture.', 'INFO');
      return false;
    }
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      await requestGoalAlertPermission();
    }
    const next = [...remindedMatchIds, matchId];
    setRemindedMatchIds(next);
    try { localStorage.setItem('footbuzz_reminded_matches', JSON.stringify(next)); } catch {}
    addToast('Reminder Scheduled', 'You will receive alerts for kickoff, goals, and full-time.', 'SUCCESS');
    return true;
  };

  // Notifications
  const [notificationModalOpen, setNotificationModalOpen] = useState(false);
  const [notificationPreferences, setNotificationPreferences] = useState({
    goals: true,
    redCards: true,
    fullTime: true,
    lineups: true,
    kickoffSoon: true,
    favoriteTeamOnly: false,
  });

  const [notifications, setNotifications] = useState<InAppNotification[]>([]);
  const unreadNotificationsCount = notifications.filter((n) => !n.read).length;

  const markNotificationAsRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };
  const clearAllNotifications = () => setNotifications([]);

  const updateNotificationPreferences = (
    prefs: Partial<{
      goals: boolean;
      redCards: boolean;
      fullTime: boolean;
      lineups: boolean;
      kickoffSoon: boolean;
      favoriteTeamOnly: boolean;
    }>
  ) => {
    setNotificationPreferences((prev) => ({ ...prev, ...prefs }));
    if (user) {
      const merged = {
        ...user.notificationSettings,
        ...(prefs.goals !== undefined ? { goals: prefs.goals } : {}),
        ...(prefs.redCards !== undefined ? { redCards: prefs.redCards } : {}),
        ...(prefs.fullTime !== undefined ? { fullTime: prefs.fullTime } : {}),
        ...(prefs.kickoffSoon !== undefined ? { matchStart: prefs.kickoffSoon } : {}),
        ...(prefs.favoriteTeamOnly !== undefined ? { favoriteTeamOnly: prefs.favoriteTeamOnly } : {}),
      };
      setUser((prev) => (prev ? { ...prev, notificationSettings: merged } : null));
      persistUserPatch({ notificationSettings: merged });
    }
    addToast('Preferences Updated', 'Match notification settings saved.', 'SUCCESS');
  };

  // Real live match alert subscription (diffs verified provider snapshots on every poll)
  const prevScoreMapRef = useRef<Map<string, MatchScoreSnapshot> | null>(null);
  const emittedAlertKeysRef = useRef<Set<string>>(new Set());
  const alertStateRef = useRef({
    remindedMatchIds,
    followedMatchIds,
    followedTeamIds,
    notificationPreferences,
  });
  alertStateRef.current = {
    remindedMatchIds,
    followedMatchIds,
    followedTeamIds,
    notificationPreferences,
  };

  useEffect(() => {
    const evaluateAlerts = () => {
      const currentMatches = footballApi.getAllMatches();
      if (!currentMatches.length) return;
      if (!prevScoreMapRef.current) {
        prevScoreMapRef.current = createScoreSnapshotMap(currentMatches);
        return;
      }

      const st = alertStateRef.current;
      const watchedMatchIds = Array.from(new Set([...st.remindedMatchIds, ...st.followedMatchIds]));
      const { alerts, nextMap } = diffLiveScoresForAlerts({
        prevMap: prevScoreMapRef.current,
        currentMatches,
        watchedMatchIds,
        favoriteTeamIds: st.followedTeamIds,
        preferences: st.notificationPreferences,
        emittedKeys: emittedAlertKeysRef.current,
      });
      prevScoreMapRef.current = nextMap;

      if (alerts.length === 0) return;

      const newNotifs: InAppNotification[] = alerts.map((a) => ({
        id: a.dedupeKey,
        type: a.type,
        title: a.title,
        message: a.body,
        matchId: a.matchId,
        timestamp: a.timestamp,
        read: false,
      }));
      setNotifications((prev) => [...newNotifs, ...prev].slice(0, 50));

      alerts.forEach((a) => {
        addToast(a.title, a.body, a.type === 'GOAL' ? 'SUCCESS' : a.type === 'RED_CARD' ? 'ALERT' : 'INFO');
        void dispatchSystemNotification({
          title: a.title,
          body: a.body,
          url: a.canonicalUrl,
          tag: a.tag,
        });
      });
    };

    evaluateAlerts();
    const unsubscribe = footballApi.subscribe(evaluateAlerts);
    return () => {
      unsubscribe();
    };
  }, [addToast]);

  // Freshness timer
  const [elapsedFreshnessSeconds, setElapsedFreshnessSeconds] = useState(1);
  const [liveModeMatchId, setLiveModeMatchId] = useState<string | null>(null);
  useEffect(() => {
    const timer = setInterval(() => {
      setElapsedFreshnessSeconds((prev) => (prev >= 45 ? 1 : prev + 1));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Pick 5 matches
  const [picked5MatchIds, setPicked5MatchIds] = useState<string[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('footbuzz_picked5');
        return saved ? JSON.parse(saved) : [];
      } catch {
        return [];
      }
    }
    return [];
  });

  const togglePick5Match = (matchId: string) => {
    setPicked5MatchIds((prev) => {
      let next: string[];
      if (prev.includes(matchId)) {
        next = prev.filter((id) => id !== matchId);
        addToast('Removed from Watchlist', 'Match unpinned.', 'INFO');
      } else {
        if (prev.length >= 5) {
          addToast('Watchlist Limit', 'You can pin up to 5 priority matches.', 'ALERT');
          return prev;
        }
        next = [...prev, matchId];
        addToast('Pinned to Watchlist', 'Match pinned to your top list.', 'SUCCESS');
      }
      try { localStorage.setItem('footbuzz_picked5', JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const isAdFree = Boolean(
    subscription &&
    subscription.status === 'ACTIVE' &&
    subscription.planId === 'FOOTBUZZ_PLUS' &&
    (!subscription.expiresAt || new Date(subscription.expiresAt).getTime() > Date.now())
  );

  return (
    <AppContext.Provider
      value={{
        theme,
        setTheme: (t) => setThemeState(t),
        toggleTheme: () => setThemeState((p) => (p === 'dark' ? 'light' : 'dark')),
        user,
        firebaseUser,
        authReady,
        isLoggedIn: Boolean(firebaseUser),
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        sendResetEmail,
        resendVerificationEmail,
        logout,
        updateUserProfile,
        deleteAccount,
        subscription,
        isAdFree,
        refreshSubscription,
        setSubscriptionState: setSubscription,
        preferredCategory,
        setPreferredCategory,
        preferredTimezone,
        setPreferredTimezone,
        spoilerFree,
        setSpoilerFree,
        followedTeamIds,
        followedMatchIds,
        privacySettings,
        updatePrivacySettings,
        currentTab,
        accountSection,
        setAccountSection,
        navigateTo,
        selectedMatchId,
        selectedTeamId,
        selectedPlayerId,
        selectedCompetitionId,
        selectedConceptId,
        compareMatchIds,
        comparePlayerIds,
        isTeamFollowed,
        isNationalTeamFollowed,
        isPlayerFollowed,
        isCompetitionFollowed,
        isMatchBookmarked,
        isMatchFollowed: isMatchBookmarked,
        toggleFollowTeam,
        toggleFollowNationalTeam,
        toggleFollowPlayer,
        toggleFollowCompetition,
        toggleBookmarkMatch,
        toggleFollowMatch: toggleBookmarkMatch,
        remindedMatchIds,
        toggleMatchReminder,
        notifications,
        unreadNotificationsCount,
        markNotificationAsRead,
        clearAllNotifications,
        notificationModalOpen,
        setNotificationModalOpen,
        notificationPreferences,
        updateNotificationPreferences,
        elapsedFreshnessSeconds,
        liveModeMatchId,
        setLiveModeMatchId,
        picked5MatchIds,
        togglePick5Match,
        toasts,
        addToast,
        removeToast,
        globalSearchQuery,
        setGlobalSearchQuery,
        selectedLeagueFilter,
        setSelectedLeagueFilter,
        authModalOpen,
        setAuthModalOpen,
        introModalOpen,
        setIntroModalOpen,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
