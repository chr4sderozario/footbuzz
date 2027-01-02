/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz In-App Notification Center & Device Alert Settings Modal
 * Real-time alerts for goals, red cards, lineups, kickoffs, and full-time results.
 */

import React, { useState, useEffect } from 'react';
import { Bell, BellRing, Trash2, X, CheckCircle2, AlertCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  type AlertPermissionState,
  getAlertPermissionState,
  requestGoalAlertPermission,
  sendTestGoalNotification,
} from '../../utils/goalAlertsEngine';

export const NotificationCenterModal: React.FC = () => {
  const {
    notifications,
    unreadNotificationsCount,
    markNotificationAsRead,
    clearAllNotifications,
    notificationModalOpen,
    setNotificationModalOpen,
    notificationPreferences,
    updateNotificationPreferences,
    navigateTo,
    addToast,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'ALERTS' | 'PREFERENCES'>('ALERTS');
  const [permission, setPermission] = useState<AlertPermissionState>(() => getAlertPermissionState());
  const [isRequesting, setIsRequesting] = useState(false);

  useEffect(() => {
    if (notificationModalOpen) {
      setPermission(getAlertPermissionState());
    }
  }, [notificationModalOpen]);

  if (!notificationModalOpen) return null;

  const handleEnableAlerts = async () => {
    setIsRequesting(true);
    const next = await requestGoalAlertPermission();
    setPermission(next);
    setIsRequesting(false);

    if (next === 'granted') {
      addToast('Alerts Enabled', 'Browser match alerts are now active on this device.', 'SUCCESS');
      await sendTestGoalNotification();
    } else if (next === 'denied') {
      addToast(
        'Alerts Blocked',
        'Please allow notifications for FootBuzz in your browser site settings.',
        'ALERT'
      );
    } else if (next === 'unsupported') {
      addToast(
        'Unavailable',
        'This browser does not support system notifications. In-app alerts remain active.',
        'INFO'
      );
    }
  };

  const handleTestAlert = async () => {
    const mode = await sendTestGoalNotification();
    if (mode === 'sw' || mode === 'notification') {
      addToast('Test Alert Sent', 'Check your device notification shade.', 'SUCCESS');
    } else {
      addToast('In-App Only', 'System notifications are unavailable or blocked here.', 'INFO');
    }
  };

  const permissionStatusText: Record<AlertPermissionState, string> = {
    granted: 'Device alerts enabled',
    denied: 'Blocked in browser settings',
    default: 'Not enabled yet',
    unsupported: 'In-app alerts only (browser unsupported)',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) setNotificationModalOpen(false);
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Notification Center"
        className="relative w-full max-w-lg rounded-2xl bg-white dark:bg-[#0d1f2f] border border-slate-200 dark:border-slate-700 shadow-2xl text-slate-900 dark:text-slate-100 overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="bg-[#081521] text-white p-5 sm:p-6 relative shrink-0 border-b border-emerald-500/20">
          <button
            type="button"
            onClick={() => setNotificationModalOpen(false)}
            aria-label="Close notifications"
            className="absolute top-4 right-4 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300 uppercase tracking-wider">
            <Bell className="w-3.5 h-3.5" />
            <span>Matchday Alerts</span>
          </div>

          <h2 className="text-xl font-extrabold font-display mt-1.5 text-white flex items-center gap-2">
            <span>Notification Center</span>
            {unreadNotificationsCount > 0 && (
              <span className="text-xs font-bold text-amber-300 tabular-nums">
                ({unreadNotificationsCount} unread)
              </span>
            )}
          </h2>

          <p className="text-xs text-slate-300 mt-1 leading-relaxed">
            Real-time goal, red card, kickoff, lineup, and full-time alerts for your followed clubs and reminded fixtures.
          </p>
        </div>

        {/* Device permission bar */}
        <div className="px-4 sm:px-6 py-3 bg-slate-50 dark:bg-slate-900/70 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {permission === 'granted' ? (
              <CheckCircle2 className="w-4 h-4 text-[#009270] shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
            )}
            <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
              {permissionStatusText[permission]}
            </span>
          </div>

          {permission === 'default' && (
            <button
              type="button"
              disabled={isRequesting}
              onClick={handleEnableAlerts}
              className="px-3 py-1.5 rounded-lg bg-[#009270] hover:bg-[#007a5e] disabled:opacity-60 text-white font-bold text-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <BellRing className="w-3.5 h-3.5" />
              <span>{isRequesting ? 'Enabling...' : 'Enable Device Alerts'}</span>
            </button>
          )}
          {permission === 'granted' && (
            <button
              type="button"
              onClick={handleTestAlert}
              className="px-3 py-1.5 rounded-lg border border-emerald-600/40 text-[#007a5e] dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 font-bold text-xs transition-colors cursor-pointer"
            >
              Send Test Alert
            </button>
          )}
        </div>

        {/* Tab switch */}
        <div className="flex border-b border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0d1f2f] text-xs font-bold shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('ALERTS')}
            className={`flex-1 py-3 text-center border-b-2 transition-colors cursor-pointer ${
              activeTab === 'ALERTS'
                ? 'border-[#009270] text-[#009270] dark:text-emerald-300'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Live Alerts ({notifications.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('PREFERENCES')}
            className={`flex-1 py-3 text-center border-b-2 transition-colors cursor-pointer ${
              activeTab === 'PREFERENCES'
                ? 'border-[#009270] text-[#009270] dark:text-emerald-300'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Alert Settings
          </button>
        </div>

        {/* Tab Content */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-3">
          {activeTab === 'ALERTS' ? (
            <>
              {notifications.length > 0 ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pb-1">
                    <span>Recent match updates</span>
                    <button
                      type="button"
                      onClick={clearAllNotifications}
                      className="text-rose-600 dark:text-rose-400 hover:underline flex items-center gap-1 font-bold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Clear All</span>
                    </button>
                  </div>

                  {notifications.map((notif) => (
                    <div
                      key={notif.id}
                      onClick={() => {
                        markNotificationAsRead(notif.id);
                        if (notif.matchId) {
                          setNotificationModalOpen(false);
                          navigateTo('match-centre', { matchId: notif.matchId });
                        }
                      }}
                      className={`p-3.5 rounded-xl border transition-all cursor-pointer flex items-start gap-3 ${
                        notif.read
                          ? 'bg-slate-50 dark:bg-slate-900/50 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                          : 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-700 text-slate-900 dark:text-white'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="font-bold text-xs sm:text-sm truncate">
                            {notif.title}
                          </h4>
                          <span className="text-[11px] font-mono text-slate-400 shrink-0 tabular-nums">
                            {new Date(notif.timestamp).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-2 leading-relaxed">
                          {notif.message}
                        </p>
                      </div>

                      {!notif.read && (
                        <span className="w-2 h-2 rounded-full bg-[#009270] shrink-0 mt-1.5" />
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-10 space-y-2">
                  <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 mx-auto flex items-center justify-center">
                    <Bell className="w-6 h-6 opacity-50" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    No Alerts Yet
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mx-auto leading-relaxed">
                    Follow your favourite clubs or tap Remind Me on any fixture. Score changes and full-time whistles will appear here automatically.
                  </p>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-3">
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Event Subscriptions
              </div>

              {(
                [
                  {
                    key: 'goals',
                    label: 'Goal & Penalty Alerts',
                    desc: 'Alert when a followed club or reminded match scores or enters penalties.',
                  },
                  {
                    key: 'redCards',
                    label: 'Red Card Alerts',
                    desc: 'Notify when a red card is recorded in the live match feed.',
                  },
                  {
                    key: 'lineups',
                    label: 'Starting Lineups',
                    desc: 'Alert when official starting XIs become available before kickoff.',
                  },
                  {
                    key: 'kickoffSoon',
                    label: 'Kickoff Alerts',
                    desc: 'Notify the moment a reminded or followed match kicks off.',
                  },
                  {
                    key: 'fullTime',
                    label: 'Full-Time Scores',
                    desc: 'Final score summary when a match reaches full time.',
                  },
                  {
                    key: 'favoriteTeamOnly',
                    label: 'Favourite Teams Only',
                    desc: 'Limit alerts to your followed clubs and explicitly reminded fixtures.',
                  },
                ] as const
              ).map((item) => {
                const isEnabled = notificationPreferences[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="switch"
                    aria-checked={isEnabled}
                    onClick={() => updateNotificationPreferences({ [item.key]: !isEnabled })}
                    className="w-full text-left p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 hover:border-emerald-500/60 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div>
                      <div className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white">
                        {item.label}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {item.desc}
                      </div>
                    </div>

                    <div
                      className={`w-11 h-6 rounded-full transition-colors relative flex items-center p-0.5 shrink-0 ${
                        isEnabled ? 'bg-[#009270]' : 'bg-slate-300 dark:bg-slate-600'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform ${
                          isEnabled ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </div>
                  </button>
                );
              })}

              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed pt-1">
                Powered by the browser Web Notifications API &amp; PWA Service Worker. Keep FootBuzz open or installed for live polling alerts every 45 seconds.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 dark:bg-slate-900/70 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 shrink-0">
          <span>Checks live scores every 45s while active</span>
          <button
            type="button"
            onClick={() => setNotificationModalOpen(false)}
            className="px-4 py-2 rounded-lg bg-[#081521] dark:bg-emerald-600 text-white font-bold text-xs hover:opacity-90 cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
