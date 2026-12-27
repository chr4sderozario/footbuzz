/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Mobile Bottom Navigation strictly adhering to Thumb-Zone specs
 */

import React, { useState, useEffect } from 'react';
import { Home, Calendar, Search, History, User } from 'lucide-react';
import { NavTab, getUserInitials, useApp } from '../../context/AppContext';

export const MobileBottomNav: React.FC = () => {
  const { currentTab, navigateTo, setAuthModalOpen, user, firebaseUser, isLoggedIn, authReady } = useApp();
  const [imgFailed, setImgFailed] = useState(false);

  const avatarSrc = firebaseUser?.photoURL || user?.avatarUrl || '';
  const displayName = user?.name || firebaseUser?.displayName || firebaseUser?.email?.split('@')[0] || '';
  const initials = getUserInitials(displayName, user?.email || firebaseUser?.email);

  useEffect(() => {
    setImgFailed(false);
  }, [avatarSrc]);

  const tabs: { id: NavTab; label: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'matches', label: 'Matches', icon: Calendar },
    { id: 'search', label: 'Search', icon: Search },
    { id: 'history', label: 'History', icon: History },
    { id: 'account', label: isLoggedIn ? 'Account' : 'Profile', icon: User },
  ];

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white dark:bg-[#0B1210] border-t border-slate-200 dark:border-slate-800 px-2 py-1 shadow-sm">
      <div className="grid grid-cols-5 items-center h-14 max-w-md mx-auto">
        {tabs.map((tab) => {
          const isActive =
            currentTab === tab.id ||
            (tab.id === 'matches' && currentTab === 'match-centre') ||
            (tab.id === 'history' && currentTab === 'concept-detail');

          const Icon = tab.icon;

          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                if (tab.id === 'account') {
                  if (!authReady) return;
                  if (!isLoggedIn) {
                    setAuthModalOpen(true);
                  } else {
                    navigateTo('account', { section: 'profile' });
                  }
                } else {
                  navigateTo(tab.id);
                }
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center min-h-[44px] min-w-[44px] rounded-lg transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009270] focus-visible:ring-offset-1 ${
                isActive ? 'text-[#009270]' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {tab.id === 'account' && authReady && isLoggedIn ? (
                <div
                  className={`w-5 h-5 rounded-full flex items-center justify-center overflow-hidden ${
                    isActive ? 'ring-2 ring-[#009270]' : 'bg-[#008F72] text-white'
                  }`}
                >
                  {avatarSrc && !imgFailed ? (
                    <img
                      src={avatarSrc}
                      alt={displayName || 'Profile'}
                      onError={() => setImgFailed(true)}
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <span className="text-[9px] font-black bg-[#008F72] text-white w-full h-full flex items-center justify-center">
                      {initials}
                    </span>
                  )}
                </div>
              ) : (
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5px]' : 'stroke-2'}`} />
              )}
              <span className={`text-[10px] tracking-tight mt-0.5 ${isActive ? 'font-black' : 'font-medium'}`}>
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
