/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz Protected Account Area (My Profile, Favourite Teams, Saved Matches, Settings)
 */

import React, { useState, useEffect } from 'react';
import {
  User,
  Shield,
  Bell,
  Globe,
  Crown,
  Heart,
  Bookmark,
  Settings,
  LogOut,
  Trash2,
  Mail,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  Loader2,
  Lock,
  Calendar,
  ExternalLink,
} from 'lucide-react';
import { AccountSection, getUserInitials, useApp } from '../../context/AppContext';
import { COMMON_TIMEZONES } from '../../config/platformConfig';
import { CategoryFilterBar } from '../common/CategoryFilterBar';
import { SubscriptionPlansModal } from '../common/SubscriptionPlansModal';
import { footballApi } from '../../services/footballApi';

export const AccountPage: React.FC = () => {
  const {
    user,
    firebaseUser,
    authReady,
    isLoggedIn,
    accountSection,
    setAccountSection,
    setAuthModalOpen,
    updateUserProfile,
    resendVerificationEmail,
    logout,
    deleteAccount,
    preferredCategory,
    setPreferredCategory,
    preferredTimezone,
    setPreferredTimezone,
    privacySettings,
    updatePrivacySettings,
    notificationPreferences,
    updateNotificationPreferences,
    subscription,
    isAdFree,
    toggleFollowTeam,
    toggleFollowNationalTeam,
    toggleBookmarkMatch,
    navigateTo,
    addToast,
  } = useApp();

  const effectiveName =
    user?.name || firebaseUser?.displayName || firebaseUser?.email?.split('@')[0] || 'Football Fan';
  const effectiveEmail = user?.email || firebaseUser?.email || '';
  const avatarSrc = firebaseUser?.photoURL || user?.avatarUrl || '';
  const initials = getUserInitials(effectiveName, effectiveEmail);
  const authProvider =
    user?.authProvider ||
    (firebaseUser?.providerData.some((p) => p.providerId === 'google.com') ? 'google' : 'email');

  const [displayName, setDisplayName] = useState(effectiveName);
  const [savingName, setSavingName] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [avatarLoadFailed, setAvatarLoadFailed] = useState(false);
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    setDisplayName(effectiveName);
  }, [effectiveName]);

  useEffect(() => {
    setAvatarLoadFailed(false);
  }, [avatarSrc]);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    setSavingName(true);
    try {
      await updateUserProfile({ name: displayName.trim() });
    } finally {
      setSavingName(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  };

  const handleDelete = async () => {
    setDeleteError('');
    try {
      await deleteAccount();
      setConfirmDelete(false);
    } catch (err: any) {
      setDeleteError(err?.message || 'Could not delete account.');
    }
  };

  // Prevent flashing logged-out gate while Firebase Auth restores session
  if (!authReady) {
    return (
      <div className="max-w-xl mx-auto py-20 px-4 flex flex-col items-center justify-center gap-3 text-slate-600 dark:text-slate-300">
        <Loader2 className="w-7 h-7 animate-spin text-[#008F72]" />
        <p className="text-sm font-semibold">Checking your session...</p>
      </div>
    );
  }

  // Protected route gate when logged out
  if (!isLoggedIn || !firebaseUser) {
    return (
      <div className="max-w-xl mx-auto py-12 px-4 space-y-6">
        <div className="bg-white dark:bg-[#0d1f2f] border border-slate-200 dark:border-slate-700 rounded-2xl p-8 text-center space-y-4 shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-[#008F72]/10 text-[#008F72] mx-auto flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-black font-display text-slate-900 dark:text-white">
            Sign in to access your account
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Your profile, favourite teams, saved matches, and account settings are protected. Sign in or create an account to continue.
          </p>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="px-6 py-2.5 rounded-xl bg-[#008F72] hover:bg-[#006B57] text-white text-sm font-bold transition-colors cursor-pointer"
          >
            Sign In / Create Account
          </button>
        </div>
      </div>
    );
  }

  const favClubIds = user?.favoriteTeamIds || [];
  const favNatIds = user?.favoriteNationalTeamIds || [];
  const favCompsCount = user?.favoriteCompetitionIds?.length || 0;
  const savedMatchIds = user?.favoriteMatchIds || [];

  const memberSince =
    user?.joinedDate ||
    (firebaseUser.metadata?.creationTime
      ? new Date(firebaseUser.metadata.creationTime).toISOString().split('T')[0]
      : '—');

  const sectionTabs: Array<{
    id: AccountSection;
    label: string;
    icon: React.FC<{ className?: string }>;
  }> = [
    { id: 'profile', label: 'My Profile', icon: User },
    { id: 'favourite-teams', label: 'Favourite Teams', icon: Heart },
    { id: 'saved-matches', label: 'Saved Matches', icon: Bookmark },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const renderAvatar = (sizeClass: string, textClass: string) => (
    <div
      className={`${sizeClass} rounded-full bg-[#008F72] text-white flex items-center justify-center overflow-hidden border-2 border-[#008F72]/20 shrink-0`}
    >
      {avatarSrc && !avatarLoadFailed ? (
        <img
          src={avatarSrc}
          alt={effectiveName}
          onError={() => setAvatarLoadFailed(true)}
          className="w-full h-full object-cover"
          referrerPolicy="no-referrer"
        />
      ) : (
        <span className={`${textClass} font-black font-display select-none`}>{initials}</span>
      )}
    </div>
  );

  return (
    <div className="max-w-4xl mx-auto py-6 px-4 space-y-6 pb-24">
      {/* Compact Account Header */}
      <section className="bg-white dark:bg-[#0d1f2f] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-4 min-w-0">
          {renderAvatar('w-14 h-14', 'text-lg')}
          <div className="min-w-0">
            <h1 className="text-xl font-black font-display text-slate-900 dark:text-white truncate">
              {effectiveName}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5 mt-0.5">
              <Mail className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{effectiveEmail}</span>
              {firebaseUser.emailVerified ? (
                <span className="inline-flex items-center gap-1 text-[#008F72] font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-amber-600 font-bold">
                  <AlertTriangle className="w-3.5 h-3.5" /> Unverified
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isAdFree && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#081521] text-[#FFB800] text-xs font-bold">
              <Crown className="w-3.5 h-3.5" /> FootBuzz Plus
            </span>
          )}
        </div>
      </section>

      {/* Account Section Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="Account sections">
        {sectionTabs.map((tab) => {
          const Icon = tab.icon;
          const active = accountSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setAccountSection(tab.id)}
              className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                active
                  ? 'bg-[#008F72] text-white shadow-xs'
                  : 'bg-white dark:bg-[#0d1f2f] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-[#008F72] hover:text-[#008F72]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* SECTION: MY PROFILE */}
      {accountSection === 'profile' && (
        <div className="space-y-6">
          <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Favourite Clubs', count: favClubIds.length, action: () => setAccountSection('favourite-teams') },
              { label: 'National Teams', count: favNatIds.length, action: () => setAccountSection('favourite-teams') },
              { label: 'Competitions', count: favCompsCount, action: () => navigateTo('competitions') },
              { label: 'Saved Matches', count: savedMatchIds.length, action: () => setAccountSection('saved-matches') },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.action}
                className="bg-white dark:bg-[#0d1f2f] border border-slate-200 dark:border-slate-700 rounded-2xl p-4 text-left hover:border-[#008F72] transition-colors cursor-pointer"
              >
                <div className="text-2xl font-black font-mono text-slate-900 dark:text-white">
                  {item.count}
                </div>
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1">
                  <Heart className="w-3 h-3 text-[#008F72]" />
                  {item.label}
                </div>
              </button>
            ))}
          </section>

          <section className="bg-white dark:bg-[#0d1f2f] border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-4 shadow-xs">
            <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
              <User className="w-4 h-4 text-[#008F72]" /> Profile Overview
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700">
                <div className="text-slate-500 font-semibold">Display Name</div>
                <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">{effectiveName}</div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700">
                <div className="text-slate-500 font-semibold">Sign-In Method</div>
                <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">
                  {authProvider === 'google' ? 'Google Account' : 'Email & Password'}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700">
                <div className="text-slate-500 font-semibold">Member Since</div>
                <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[#008F72]" />
                  <span>{memberSince}</span>
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700">
                <div className="text-slate-500 font-semibold">Default Football Category</div>
                <div className="text-sm font-bold text-[#008F72] mt-0.5">{preferredCategory}</div>
              </div>
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setAccountSection('settings')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#008F72] hover:bg-[#006B57] text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Manage Account Settings</span>
              </button>
            </div>
          </section>
        </div>
      )}

      {/* SECTION: FAVOURITE TEAMS */}
      {accountSection === 'favourite-teams' && (
        <div className="space-y-6">
          <section className="bg-white dark:bg-[#0d1f2f] border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-5 shadow-xs">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
                <Heart className="w-4 h-4 text-[#008F72]" /> Favourite Clubs ({favClubIds.length})
              </h2>
              <button
                type="button"
                onClick={() => navigateTo('teams')}
                className="text-xs font-bold text-[#008F72] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Browse Teams</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>

            {favClubIds.length === 0 ? (
              <div className="p-6 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-3">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  You haven&apos;t followed any clubs yet. Follow teams to sync them across devices.
                </p>
                <button
                  type="button"
                  onClick={() => navigateTo('teams')}
                  className="px-4 py-2 rounded-xl bg-[#008F72] hover:bg-[#006B57] text-white text-xs font-bold cursor-pointer"
                >
                  Explore Clubs
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {favClubIds.map((teamId) => {
                  const team = footballApi.getTeamById(teamId);
                  return (
                    <div
                      key={teamId}
                      className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => navigateTo('team-detail', { teamId })}
                        className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
                      >
                        {team?.crestUrl ? (
                          <img src={team.crestUrl} alt={team.name} className="w-8 h-8 object-contain shrink-0" />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-[#008F72]/15 text-[#008F72] flex items-center justify-center text-xs font-black shrink-0">
                            {(team?.code || team?.name || teamId).slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {team?.name || teamId}
                          </div>
                          {team?.country && (
                            <div className="text-[11px] text-slate-500 truncate">{team.country}</div>
                          )}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleFollowTeam(teamId)}
                        className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-red-50 hover:text-red-600 hover:border-red-200 cursor-pointer shrink-0"
                      >
                        Remove
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="bg-white dark:bg-[#0d1f2f] border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-5 shadow-xs">
            <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#008F72]" /> Favourite National Teams ({favNatIds.length})
            </h2>

            {favNatIds.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No national teams followed yet.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {favNatIds.map((teamId) => {
                  const team = footballApi.getTeamById(teamId);
                  return (
                    <div
                      key={teamId}
                      className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => navigateTo('team-detail', { teamId })}
                        className="text-left min-w-0 cursor-pointer"
                      >
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {team?.name || teamId}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleFollowNationalTeam(teamId)}
                        className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-red-50 hover:text-red-600 hover:border-red-200 cursor-pointer shrink-0"
                      >
                        Remove
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* SECTION: SAVED MATCHES */}
      {accountSection === 'saved-matches' && (
        <section className="bg-white dark:bg-[#0d1f2f] border border-slate-200 dark:border-slate-700 rounded-2xl p-6 space-y-5 shadow-xs">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
              <Bookmark className="w-4 h-4 text-[#008F72]" /> Saved Matches ({savedMatchIds.length})
            </h2>
            <button
              type="button"
              onClick={() => navigateTo('matches')}
              className="text-xs font-bold text-[#008F72] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Browse Live Scores</span>
              <ExternalLink className="w-3 h-3" />
            </button>
          </div>

          {savedMatchIds.length === 0 ? (
            <div className="p-6 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-3">
              <p className="text-xs text-slate-600 dark:text-slate-400">
                You haven&apos;t saved any matches yet. Bookmark fixtures to revisit them quickly here.
              </p>
              <button
                type="button"
                onClick={() => navigateTo('matches')}
                className="px-4 py-2 rounded-xl bg-[#008F72] hover:bg-[#006B57] text-white text-xs font-bold cursor-pointer"
              >
                Explore Matches
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {savedMatchIds.map((matchId) => {
                const match = footballApi.getMatchById(matchId);
                return (
                  <div
                    key={matchId}
                    className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => navigateTo('match-centre', { matchId })}
                      className="text-left min-w-0 flex-1 cursor-pointer"
                    >
                      {match ? (
                        <>
                          <div className="text-[11px] font-semibold text-[#008F72] truncate">
                            {match.competitionName}
                          </div>
                          <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5 truncate">
                            {match.homeTeam.name} vs {match.awayTeam.name}
                          </div>
                          <div className="text-xs text-slate-500 font-mono mt-0.5">
                            {match.status}
                            {typeof match.homeScore === 'number' && typeof match.awayScore === 'number'
                              ? ` · ${match.homeScore} - ${match.awayScore}`
                              : ''}
                          </div>
                        </>
                      ) : (
                        <div className="text-xs font-mono text-slate-700 dark:text-slate-300 truncate">
                          Match ID: {matchId}
                        </div>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleBookmarkMatch(matchId)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-red-50 hover:text-red-600 hover:border-red-200 cursor-pointer shrink-0 self-start sm:self-center"
                    >
                      Remove
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* SECTION: SETTINGS */}
      {accountSection === 'settings' && (
        <div className="space-y-6">
          {/* 1. Account Information */}
          <section className="bg-white dark:bg-[#0d1f2f] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs">
            <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
              <User className="w-4 h-4 text-[#008F72]" /> Account Information
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-0.5">
                <span className="text-slate-500 font-semibold">Email Address</span>
                <div className="font-bold text-slate-900 dark:text-white break-all">{effectiveEmail}</div>
                <div className="pt-1 flex items-center gap-2">
                  {firebaseUser.emailVerified ? (
                    <span className="inline-flex items-center gap-1 text-[#008F72] font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Email verified
                    </span>
                  ) : (
                    <>
                      <span className="inline-flex items-center gap-1 text-amber-600 font-bold">
                        <AlertTriangle className="w-3.5 h-3.5" /> Not verified
                      </span>
                      {authProvider === 'email' && (
                        <button
                          type="button"
                          onClick={resendVerificationEmail}
                          className="text-[#008F72] font-bold hover:underline cursor-pointer"
                        >
                          Resend link
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-1">
                <span className="text-slate-500 font-semibold">Authentication Provider</span>
                <div className="font-bold text-slate-900 dark:text-white">
                  {authProvider === 'google' ? 'Google Sign-In' : 'Email & Password'}
                </div>
                <div className="text-slate-500">Member since {memberSince}</div>
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 2. Profile Preferences */}
            <section className="bg-white dark:bg-[#0d1f2f] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 space-y-5 shadow-xs">
              <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#008F72]" /> Profile Preferences
              </h2>

              <form onSubmit={handleSaveName} className="space-y-2">
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400">
                  Display name
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    maxLength={80}
                    className="flex-1 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#008F72]"
                  />
                  <button
                    type="submit"
                    disabled={savingName}
                    className="px-4 py-2 rounded-xl bg-[#008F72] hover:bg-[#006B57] text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {savingName ? 'Saving...' : 'Save'}
                  </button>
                </div>
              </form>

              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400">
                  Preferred Football Category
                </label>
                <CategoryFilterBar value={preferredCategory} onChange={setPreferredCategory} compact />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400">
                  Kickoff Timezone
                </label>
                <select
                  value={preferredTimezone}
                  onChange={(e) => setPreferredTimezone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-[#008F72]"
                >
                  {COMMON_TIMEZONES.map((tz) => (
                    <option key={tz.value} value={tz.value}>
                      {tz.label}
                    </option>
                  ))}
                </select>
              </div>
            </section>

            {/* 3. Membership Status */}
            <section className="bg-white dark:bg-[#0d1f2f] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 space-y-4 shadow-xs flex flex-col justify-between">
              <div className="space-y-3">
                <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
                  <Crown className="w-4 h-4 text-[#FFB800]" /> Membership Status
                </h2>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Current Plan:</span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {isAdFree ? 'FootBuzz Plus' : 'Free'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Status:</span>
                    <span className="font-mono font-bold text-[#008F72]">
                      {subscription?.status || 'FREE'}
                    </span>
                  </div>
                  {subscription?.expiresAt && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Expires:</span>
                      <span className="font-mono text-slate-700 dark:text-slate-300">
                        {new Date(subscription.expiresAt).toLocaleDateString()}
                      </span>
                    </div>
                  )}
                  <div className="text-[11px] text-slate-500 pt-1 border-t border-slate-200 dark:border-slate-700">
                    Payments and checkout are currently disabled.
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSubModalOpen(true)}
                className="w-full py-2.5 rounded-xl bg-[#081521] hover:bg-slate-900 text-[#FFB800] text-xs font-bold transition-colors cursor-pointer"
              >
                {isAdFree ? 'Manage FootBuzz Plus' : 'View FootBuzz Plus Details'}
              </button>
            </section>

            {/* 4. Notification Preferences */}
            <section className="bg-white dark:bg-[#0d1f2f] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 space-y-3 shadow-xs">
              <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#008F72]" /> Notification Preferences
              </h2>
              {(
                [
                  ['goals', 'Goal Alerts'],
                  ['redCards', 'Red Cards'],
                  ['fullTime', 'Full-Time Results'],
                  ['kickoffSoon', 'Kickoff Reminders'],
                  ['favoriteTeamOnly', 'Favourite Teams Only'],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-center justify-between py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    checked={notificationPreferences[key]}
                    onChange={(e) => updateNotificationPreferences({ [key]: e.target.checked })}
                    className="w-4 h-4 accent-[#008F72]"
                  />
                </label>
              ))}
            </section>

            {/* 5. Privacy Settings */}
            <section className="bg-white dark:bg-[#0d1f2f] border border-slate-200 dark:border-slate-700 rounded-2xl p-5 space-y-4 shadow-xs">
              <h2 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#008F72]" /> Privacy Settings
              </h2>
              <div className="space-y-1">
                <label className="flex items-center justify-between py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                  <span>Allow non-intrusive sponsored placements</span>
                  <input
                    type="checkbox"
                    checked={privacySettings.adConsent}
                    onChange={(e) => updatePrivacySettings({ adConsent: e.target.checked })}
                    className="w-4 h-4 accent-[#008F72]"
                  />
                </label>
                <label className="flex items-center justify-between py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                  <span>Basic anonymized analytics consent</span>
                  <input
                    type="checkbox"
                    checked={privacySettings.analyticsConsent}
                    onChange={(e) => updatePrivacySettings({ analyticsConsent: e.target.checked })}
                    className="w-4 h-4 accent-[#008F72]"
                  />
                </label>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => navigateTo('contact')}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#008F72] hover:underline cursor-pointer"
                >
                  <HelpCircle className="w-4 h-4" />
                  <span>Support & Contact</span>
                </button>

                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs font-bold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Account</span>
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2">
                    {deleteError && <span className="text-xs text-red-600">{deleteError}</span>}
                    <button
                      type="button"
                      onClick={handleDelete}
                      className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
                    >
                      Confirm Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmDelete(false);
                        setDeleteError('');
                        addToast('Cancelled', 'Your account was not deleted.', 'INFO');
                      }}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* 6. Log Out — visually separated at bottom of Settings */}
          <div className="mt-8 pt-6 border-t-2 border-slate-200 dark:border-slate-700">
            <section className="bg-white dark:bg-[#0d1f2f] border border-red-200 dark:border-red-900/60 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
              <div>
                <h2 className="text-sm font-black text-slate-900 dark:text-white">
                  Sign out of this device
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Logging out clears your active session data from this browser. Your saved account data remains safely synced.
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 shrink-0"
              >
                {loggingOut ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogOut className="w-4 h-4" />}
                <span>{loggingOut ? 'Logging Out...' : 'Log Out'}</span>
              </button>
            </section>
          </div>
        </div>
      )}

      <SubscriptionPlansModal isOpen={subModalOpen} onClose={() => setSubModalOpen(false)} />
    </div>
  );
};
