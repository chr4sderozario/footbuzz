/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz 2.0 Compact Responsive Header
 * Keeps primary navigation uncluttered: Logo, Home, Live Scores, News, Leagues, Search, More, Account.
 */

import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import {
  Search,
  User,
  Menu,
  X,
  ChevronDown,
  ChevronRight,
  Layers,
  Sparkles,
  Heart,
  Bookmark,
  Settings,
  LogOut,
  Bell,
} from 'lucide-react';
import { AccountSection, NavTab, getUserInitials, useApp } from '../../context/AppContext';
import { PWAInstallButton } from '../common/PWAInstallButton';
import { GlobalSearchBar } from '../search/GlobalSearchBar';

const FootballToolHubModal = lazy(() =>
  import('../tools/FootballToolHubModal').then((m) => ({ default: m.FootballToolHubModal }))
);

export const Header: React.FC = () => {
  const {
    currentTab,
    accountSection,
    navigateTo,
    user,
    firebaseUser,
    authReady,
    isLoggedIn,
    logout,
    setAuthModalOpen,
    setIntroModalOpen,
    unreadNotificationsCount,
    setNotificationModalOpen,
  } = useApp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [avatarLoadFailed, setAvatarLoadFailed] = useState(false);
  const [toolHubOpen, setToolHubOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement | null>(null);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  const avatarSrc = firebaseUser?.photoURL || user?.avatarUrl || '';
  const displayName = user?.name || firebaseUser?.displayName || firebaseUser?.email?.split('@')[0] || 'Football Fan';
  const displayEmail = user?.email || firebaseUser?.email || '';
  const initials = getUserInitials(displayName, displayEmail);

  useEffect(() => {
    setAvatarLoadFailed(false);
  }, [avatarSrc]);

  useEffect(() => {
    if (!isLoggedIn) {
      setAccountMenuOpen(false);
    }
  }, [isLoggedIn]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (moreRef.current && !moreRef.current.contains(target)) {
        setMoreOpen(false);
      }
      if (accountMenuRef.current && !accountMenuRef.current.contains(target)) {
        setAccountMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMoreOpen(false);
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const accountDropdownItems: Array<{
    section: AccountSection;
    label: string;
    icon: React.FC<{ className?: string }>;
  }> = [
    { section: 'profile', label: 'My Profile', icon: User },
    { section: 'favourite-teams', label: 'Favourite Teams', icon: Heart },
    { section: 'saved-matches', label: 'Saved Matches', icon: Bookmark },
    { section: 'settings', label: 'Settings', icon: Settings },
  ];

  const primaryNav: Array<{ id: NavTab; label: string }> = [
    { id: 'home', label: 'Home' },
    { id: 'matches', label: 'Live Scores' },
    { id: 'lightning-news', label: 'News' },
    { id: 'competitions', label: 'Leagues' },
  ];

  const secondaryNav: Array<{ id?: NavTab; label: string; action?: () => void }> = [
    { id: 'womens-football', label: "Women's Football Hub" },
    { id: 'teams', label: 'Teams & Clubs' },
    { id: 'players', label: 'Players' },
    { id: 'discover', label: 'Discover' },
    { id: 'history', label: 'Time Machine' },
    { id: 'tournament-countdowns', label: 'Tournament Countdowns' },
    { label: 'FootBuzz Tools Hub', action: () => setToolHubOpen(true) },
    { label: 'League Guide', action: () => setIntroModalOpen(true) },
    { id: 'founder', label: 'Founder · John Christiano Rozario' },
    { id: 'contact', label: 'Support & Contact' },
  ];

  const isNavActive = (id: NavTab) =>
    currentTab === id ||
    (id === 'matches' && currentTab === 'match-centre') ||
    (id === 'competitions' && currentTab === 'competition-detail');

  return (
    <header className="sticky top-0 z-40 w-full bg-[#009270] text-white shadow-sm border-b border-[#00745A]">
      <div className="max-w-7xl mx-auto px-3 sm:px-5 lg:px-8 h-14 flex items-center justify-between gap-2 sm:gap-4">
        {/* Left: Mobile Menu + Brand Wordmark */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg hover:bg-black/15 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={() => navigateTo('home')}
            onDoubleClick={() => {
              if (typeof window !== 'undefined') {
                try {
                  localStorage.removeItem('footbuzz_intro_seen');
                  sessionStorage.removeItem('footbuzz_intro_seen_session');
                } catch {}
                window.location.reload();
              }
            }}
            className="flex items-center gap-2 rounded-lg px-1.5 py-1 min-h-[44px] hover:bg-black/10 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            title="FootBuzz — Home"
          >
            <img
              src="/favicon.png"
              alt="FootBuzz emblem"
              className="w-8 h-8 rounded-full object-cover border border-white/40 bg-white shrink-0"
              width={32}
              height={32}
            />
            <span className="text-xl font-extrabold tracking-tight text-white">
              FootBuzz
            </span>
          </button>
        </div>

        {/* Center: Compact Primary Nav (Desktop) */}
        <nav className="hidden md:flex items-center gap-1" aria-label="Primary navigation">
          {primaryNav.map((item) => {
            const active = isNavActive(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`px-3 py-2 min-h-[40px] rounded-lg text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                  active
                    ? 'bg-[#00745A] text-white'
                    : 'text-white/95 hover:text-white hover:bg-black/10'
                }`}
              >
                {item.label}
              </button>
            );
          })}

          {/* More Dropdown */}
          <div ref={moreRef} className="relative">
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              aria-expanded={moreOpen}
              className="px-3 py-1.5 rounded-lg text-xs font-bold text-white/90 hover:text-white hover:bg-white/10 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>More</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${moreOpen ? 'rotate-180' : ''}`} />
            </button>

            {moreOpen && (
              <div className="absolute left-0 top-full mt-2 w-60 rounded-xl bg-white dark:bg-[#0d1f2f] text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 shadow-xl py-1.5 z-50">
                {secondaryNav.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      if (item.action) item.action();
                      else if (item.id) navigateTo(item.id);
                      setMoreOpen(false);
                    }}
                    className="w-full text-left px-4 py-2 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer flex items-center justify-between"
                  >
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </nav>

        {/* Right: Search + Account */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <GlobalSearchBar />

          <button
            type="button"
            onClick={() => navigateTo('search')}
            className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg bg-[#00745A] hover:bg-black/20 text-white transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            aria-label="Search football"
          >
            <Search className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setNotificationModalOpen(true)}
            className="relative min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg bg-[#00745A] hover:bg-black/20 text-white transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            aria-label={
              unreadNotificationsCount > 0
                ? `Open notifications (${unreadNotificationsCount} unread)`
                : 'Open notifications'
            }
            title="Match Alerts"
          >
            <Bell className="w-4 h-4" />
            {unreadNotificationsCount > 0 && (
              <span
                aria-hidden="true"
                className="absolute top-2 right-2 w-2 h-2 rounded-full bg-amber-300 ring-2 ring-[#009270]"
              />
            )}
          </button>

          {!authReady ? (
            <div
              className="w-9 h-9 rounded-full bg-white/25 border border-white/20 animate-pulse shrink-0"
              aria-label="Checking session"
            />
          ) : isLoggedIn ? (
            <div ref={accountMenuRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => {
                  setAccountMenuOpen((v) => !v);
                  setMoreOpen(false);
                  setMobileMenuOpen(false);
                }}
                aria-expanded={accountMenuOpen}
                aria-haspopup="menu"
                aria-label="Open account menu"
                className={`relative w-9 h-9 rounded-full flex items-center justify-center transition-all cursor-pointer ring-2 ${
                  accountMenuOpen
                    ? 'ring-white bg-white text-[#006B57]'
                    : 'ring-white/60 hover:ring-white bg-white text-[#006B57]'
                }`}
              >
                {avatarSrc && !avatarLoadFailed ? (
                  <img
                    src={avatarSrc}
                    alt={displayName}
                    onError={() => setAvatarLoadFailed(true)}
                    className="w-full h-full rounded-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="text-xs font-black tracking-tight font-display select-none">
                    {initials}
                  </span>
                )}
              </button>

              {accountMenuOpen && (
                <div
                  role="menu"
                  aria-label="Account navigation"
                  className="absolute right-0 top-full mt-2 w-60 max-w-[calc(100vw-1.5rem)] rounded-2xl bg-white dark:bg-[#0d1f2f] text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden z-50"
                >
                  <div className="px-4 py-3 bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-700 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-[#008F72] text-white flex items-center justify-center overflow-hidden shrink-0">
                      {avatarSrc && !avatarLoadFailed ? (
                        <img
                          src={avatarSrc}
                          alt={displayName}
                          onError={() => setAvatarLoadFailed(true)}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <span className="text-xs font-black font-display">{initials}</span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-black text-slate-900 dark:text-white truncate">
                        {displayName}
                      </p>
                      {displayEmail && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {displayEmail}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="py-1.5">
                    {accountDropdownItems.map((item) => {
                      const Icon = item.icon;
                      const active = currentTab === 'account' && accountSection === item.section;
                      return (
                        <button
                          key={item.section}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            navigateTo('account', { section: item.section });
                            setAccountMenuOpen(false);
                          }}
                          className={`w-full text-left px-4 py-2.5 text-xs font-bold flex items-center gap-2.5 transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#008F72]/10 text-[#008F72]'
                              : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          <span>{item.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="border-t border-slate-200 dark:border-slate-700 py-1.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        void logout();
                      }}
                      className="w-full text-left px-4 py-2.5 text-xs font-bold flex items-center gap-2.5 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-4 h-4 shrink-0" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-[#006B57] hover:bg-emerald-50 text-xs font-bold transition-colors cursor-pointer shadow-xs whitespace-nowrap"
            >
              <User className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-[#006B57] border-t border-white/15 px-3 py-3 space-y-1 shadow-xl max-h-[80vh] overflow-y-auto">
          <div className="pb-2 mb-2 border-b border-white/15 space-y-1">
            {primaryNav.map((item) => (
              <button
                key={`mob-${item.id}`}
                type="button"
                onClick={() => {
                  navigateTo(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-bold flex items-center justify-between cursor-pointer ${
                  isNavActive(item.id) ? 'bg-[#081521]/40 text-white' : 'text-white/90 hover:bg-white/10'
                }`}
              >
                <span>{item.label}</span>
                <ChevronRight className="w-4 h-4 opacity-70" />
              </button>
            ))}
          </div>

          <div className="space-y-1">
            {secondaryNav.map((item) => (
              <button
                key={`mob-sec-${item.label}`}
                type="button"
                onClick={() => {
                  if (item.action) item.action();
                  else if (item.id) navigateTo(item.id);
                  setMobileMenuOpen(false);
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-xs font-semibold text-emerald-50 hover:bg-white/10 flex items-center justify-between cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  {item.label.includes('Tools') && <Layers className="w-3.5 h-3.5" />}
                  {item.label.includes('Guide') && <Sparkles className="w-3.5 h-3.5" />}
                  <span>{item.label}</span>
                </span>
                <ChevronRight className="w-3.5 h-3.5 opacity-60" />
              </button>
            ))}
          </div>

          <div className="pt-2 mt-2 border-t border-white/15">
            <PWAInstallButton />
          </div>
        </div>
      )}

      {toolHubOpen && (
        <Suspense fallback={null}>
          <FootballToolHubModal isOpen={toolHubOpen} onClose={() => setToolHubOpen(false)} />
        </Suspense>
      )}
    </header>
  );
};
