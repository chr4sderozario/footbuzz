/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz 2.0 Compact Responsive Header
 * Keeps primary navigation uncluttered: Logo, Home, Live Scores, News, Leagues, Search, More, Account.
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  User,
  Menu,
  X,
  ChevronDown,
  ChevronRight,
  Crown,
  Layers,
  Sparkles,
  Heart,
  Bookmark,
  Settings,
} from 'lucide-react';
import { AccountSection, NavTab, getUserInitials, useApp } from '../../context/AppContext';
import { PWAInstallButton } from '../common/PWAInstallButton';
import { FootballToolHubModal } from '../tools/FootballToolHubModal';
import { SubscriptionPlansModal } from '../common/SubscriptionPlansModal';

export const Header: React.FC = () => {
  const {
    currentTab,
    accountSection,
    navigateTo,
    user,
    firebaseUser,
    authReady,
    isLoggedIn,
    isAdFree,
    setAuthModalOpen,
    setIntroModalOpen,
    globalSearchQuery,
    setGlobalSearchQuery,
  } = useApp();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [avatarLoadFailed, setAvatarLoadFailed] = useState(false);
  const [toolHubOpen, setToolHubOpen] = useState(false);
  const [subPlansOpen, setSubPlansOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement | null>(null);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  // Preserved 10-second alternating logo animations
  const [logoAnimIdx, setLogoAnimIdx] = useState(0);
  const [isLogoActive, setIsLogoActive] = useState(false);

  useEffect(() => {
    let resetTimer: ReturnType<typeof setTimeout> | null = null;
    const interval = setInterval(() => {
      setLogoAnimIdx((prev) => (prev + 1) % 5);
      setIsLogoActive(true);
      resetTimer = setTimeout(() => setIsLogoActive(false), 2400);
    }, 10000);
    return () => {
      clearInterval(interval);
      if (resetTimer) clearTimeout(resetTimer);
    };
  }, []);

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
    { label: isAdFree ? 'FootBuzz Plus (Active)' : 'FootBuzz Plus', action: () => setSubPlansOpen(true) },
    { id: 'founder', label: 'Founder · John Christiano Rozario' },
    { id: 'contact', label: 'Support & Contact' },
  ];

  const isNavActive = (id: NavTab) =>
    currentTab === id ||
    (id === 'matches' && currentTab === 'match-centre') ||
    (id === 'competitions' && currentTab === 'competition-detail');

  return (
    <header className="sticky top-0 z-40 w-full bg-[#008F72] text-white shadow-md border-b border-[#006B57]">
      <div className="max-w-7xl mx-auto px-3 sm:px-5 lg:px-8 h-14 flex items-center justify-between gap-2 sm:gap-4">
        {/* Left: Mobile Menu + Brand Wordmark */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden p-1.5 rounded-lg hover:bg-black/15 transition-colors cursor-pointer"
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={() => navigateTo('home')}
            onDoubleClick={() => {
              if (typeof window !== 'undefined') {
                localStorage.removeItem('footbuzz_video_intro_seen');
                window.location.reload();
              }
            }}
            className={`flex items-center gap-1.5 rounded-xl px-1.5 py-1 transition-all duration-500 cursor-pointer ${
              isLogoActive && logoAnimIdx === 0
                ? 'scale-105 ring-2 ring-emerald-200/80 bg-[#006B57]'
                : isLogoActive && logoAnimIdx === 1
                ? 'scale-105 -translate-y-0.5 ring-2 ring-[#FFB800] bg-black/15'
                : isLogoActive && logoAnimIdx === 2
                ? 'scale-105 ring-1 ring-white/50 bg-[#006B57]'
                : isLogoActive && logoAnimIdx === 3
                ? '-translate-y-0.5 ring-2 ring-emerald-200'
                : isLogoActive && logoAnimIdx === 4
                ? 'scale-105 ring-2 ring-[#FFB800]/80 bg-black/15'
                : 'hover:bg-white/10'
            }`}
            title="FootBuzz — Home"
          >
            <span
              className={`inline-block text-base transition-transform duration-500 ${
                isLogoActive && logoAnimIdx === 0
                  ? 'rotate-360 scale-110'
                  : isLogoActive && logoAnimIdx === 3
                  ? 'animate-bounce'
                  : ''
              }`}
            >
              {isLogoActive && logoAnimIdx === 4 ? '🏆' : isLogoActive && logoAnimIdx === 1 ? '⚡' : '⚽'}
            </span>
            <span
              className={`text-xl font-black tracking-tight font-display ${
                isLogoActive && logoAnimIdx === 2
                  ? 'bg-gradient-to-r from-white via-[#FFB800] to-emerald-100 bg-clip-text text-transparent'
                  : 'text-white'
              }`}
            >
              foot<span className="text-emerald-100 font-extrabold">buzz</span>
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
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#006B57] text-white shadow-inner'
                    : 'text-white/90 hover:text-white hover:bg-white/10'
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
                    {item.label.includes('Plus') && (
                      <Crown className="w-3.5 h-3.5 text-[#FFB800]" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </nav>

        {/* Right: Search + Account */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              navigateTo('search');
            }}
            className="hidden lg:flex items-center gap-1.5 bg-[#006B57]/70 focus-within:bg-white focus-within:text-slate-900 border border-white/20 rounded-lg px-2.5 py-1 transition-colors"
          >
            <Search className="w-3.5 h-3.5 text-emerald-100 shrink-0" />
            <input
              type="text"
              placeholder="Search matches, teams..."
              value={globalSearchQuery}
              onChange={(e) => setGlobalSearchQuery(e.target.value)}
              onFocus={() => {
                if (currentTab !== 'search') navigateTo('search');
              }}
              className="bg-transparent border-none text-xs text-white placeholder-emerald-100/80 focus:text-slate-900 focus:placeholder-slate-400 focus:outline-none w-36 xl:w-44"
            />
          </form>

          <button
            type="button"
            onClick={() => navigateTo('search')}
            className="lg:hidden p-2 rounded-lg bg-[#006B57]/70 hover:bg-[#006B57] text-white transition-colors cursor-pointer"
            aria-label="Search football"
          >
            <Search className="w-4 h-4" />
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
                {isAdFree && (
                  <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#081521] border border-white flex items-center justify-center">
                    <Crown className="w-2.5 h-2.5 text-[#FFB800]" />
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
                  {item.label.includes('Plus') && <Crown className="w-3.5 h-3.5 text-[#FFB800]" />}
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

      <FootballToolHubModal isOpen={toolHubOpen} onClose={() => setToolHubOpen(false)} />
      <SubscriptionPlansModal isOpen={subPlansOpen} onClose={() => setSubPlansOpen(false)} />
    </header>
  );
};
