/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz Progressive Web App (PWA) Installation Modal
 * Honest, native browser installation guidance for Android, Windows, iOS, macOS, and Linux.
 * No synthetic APK/EXE binaries are presented as official native store packages.
 */

import React, { useState } from 'react';
import {
  Download,
  Smartphone,
  Monitor,
  Apple,
  X,
  CheckCircle2,
  Share,
  PlusSquare,
  Terminal,
  Laptop,
  ShieldCheck,
} from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { useApp } from '../../context/AppContext';

interface PWAInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type DevicePlatform = 'ANDROID' | 'WINDOWS' | 'IOS' | 'MACOS' | 'LINUX';

export const PWAInstallModal: React.FC<PWAInstallModalProps> = ({ isOpen, onClose }) => {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const { addToast } = useApp();

  const [selectedDevice, setSelectedDevice] = useState<DevicePlatform>(() => {
    if (typeof window !== 'undefined') {
      const ua = navigator.userAgent.toLowerCase();
      if (/android/.test(ua)) return 'ANDROID';
      if (/iphone|ipad|ipod/.test(ua)) return 'IOS';
      if (/macintosh|mac os x/.test(ua)) return 'MACOS';
      if (/linux/.test(ua)) return 'LINUX';
      if (/windows|win32/.test(ua)) return 'WINDOWS';
    }
    return 'ANDROID';
  });

  if (!isOpen) return null;

  const handleNativePWAInstall = async () => {
    if (!isInstallable) {
      addToast(
        'Browser Menu Install',
        'Follow the quick steps below for your browser to add FootBuzz to your home screen or desktop.',
        'INFO'
      );
      return;
    }
    try {
      await install();
      addToast('Install Prompt Opened', 'Confirm installation in your browser prompt.', 'SUCCESS');
      onClose();
    } catch {
      addToast('Install Unavailable', 'Use your browser menu to install FootBuzz as a web app.', 'INFO');
    }
  };

  const platforms: Array<{ id: DevicePlatform; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'ANDROID', label: 'Android', icon: Smartphone },
    { id: 'WINDOWS', label: 'Windows', icon: Monitor },
    { id: 'IOS', label: 'iOS', icon: Apple },
    { id: 'MACOS', label: 'macOS', icon: Laptop },
    { id: 'LINUX', label: 'Linux', icon: Terminal },
  ];

  const guideByPlatform: Record<DevicePlatform, { heading: string; note: string; steps: string[] }> = {
    ANDROID: {
      heading: 'Install on Android (Chrome / Edge)',
      note: 'Installs FootBuzz directly as a lightweight Progressive Web App with standalone window mode and automatic updates. No sideloaded APK required.',
      steps: [
        'Tap the Install FootBuzz App button below if supported by your browser.',
        'Or open Chrome menu (⋮) and tap Add to Home screen / Install app.',
        'Confirm Install — FootBuzz launches full-screen from your home screen.',
      ],
    },
    WINDOWS: {
      heading: 'Install on Windows 10 & 11 (Edge / Chrome)',
      note: 'Creates a standalone desktop web app window with taskbar/Start menu pinning via your browser. No third-party executable needed.',
      steps: [
        'Click the Install FootBuzz App button below if your browser shows an install prompt.',
        'Or click the Install icon in the address bar (Edge/Chrome) → Install FootBuzz.',
        'Launch FootBuzz anytime from your Desktop or Start Menu.',
      ],
    },
    IOS: {
      heading: 'Add to Home Screen on iPhone & iPad (Safari)',
      note: 'Apple installs web apps directly through Safari — fast, safe, and automatically up to date.',
      steps: [
        'Open footbuzz.in in Safari.',
        'Tap the Share button at the bottom of the screen.',
        'Scroll down and tap Add to Home Screen, then tap Add.',
      ],
    },
    MACOS: {
      heading: 'Install on macOS (Chrome / Edge / Safari)',
      note: 'Run FootBuzz in its own clean macOS window from your Dock or Applications launcher.',
      steps: [
        'In Safari (Sonoma+): File → Add to Dock.',
        'In Chrome or Edge: Click the Install icon in the address bar → Install.',
        'Open FootBuzz anytime directly from your Dock.',
      ],
    },
    LINUX: {
      heading: 'Install on Linux (Chrome / Chromium / Edge)',
      note: 'Adds FootBuzz to your application menu as an isolated desktop web app.',
      steps: [
        'Open footbuzz.in in Chrome, Chromium, or Edge.',
        'Click the Install icon in the right side of the address bar.',
        'Confirm Install to launch FootBuzz in standalone window mode.',
      ],
    },
  };

  const activeGuide = guideByPlatform[selectedDevice];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-label="Install FootBuzz Progressive Web App"
    >
      <div className="relative w-full max-w-xl rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl text-slate-900 dark:text-slate-100 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#009270] via-[#028060] to-[#091f16] text-white p-6 relative shrink-0 space-y-2">
          <button
            onClick={onClose}
            aria-label="Close install dialog"
            className="absolute top-4 right-4 p-2 rounded-full bg-black/20 hover:bg-black/40 text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/20 backdrop-blur-sm text-white text-xs font-mono font-bold tracking-wide">
            <Download className="w-3.5 h-3.5" />
            <span>PROGRESSIVE WEB APP (PWA)</span>
          </div>

          <h2 className="text-xl sm:text-2xl font-black font-display text-white">
            Install FootBuzz on Your Device
          </h2>
          <p className="text-xs text-emerald-100/90 leading-relaxed">
            Fast, lightweight standalone web app with zero store download required and automatic updates.
          </p>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
          {isInstalled && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 flex items-center gap-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>FootBuzz is already installed in standalone mode on this device.</span>
            </div>
          )}

          {/* Platform selector */}
          <div className="grid grid-cols-5 gap-2">
            {platforms.map((p) => {
              const Icon = p.icon;
              const active = selectedDevice === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedDevice(p.id)}
                  className={`flex flex-col items-center gap-1 py-2.5 px-1 rounded-xl border text-[11px] font-bold transition-all cursor-pointer ${
                    active
                      ? 'bg-[#009270] text-white border-[#009270] shadow-xs'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-[#009270]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{p.label}</span>
                </button>
              );
            })}
          </div>

          {/* Primary native prompt CTA */}
          {selectedDevice !== 'IOS' && (
            <button
              type="button"
              onClick={handleNativePWAInstall}
              className="w-full py-3.5 rounded-2xl bg-[#009270] hover:bg-[#007a5e] text-white text-sm font-black transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
            >
              <PlusSquare className="w-4 h-4" />
              <span>{isInstallable ? 'Install FootBuzz App Now' : 'Show Browser Install Prompt'}</span>
            </button>
          )}

          {/* Guide card */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
              {selectedDevice === 'IOS' ? (
                <Share className="w-4 h-4 text-[#009270]" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-[#009270]" />
              )}
              <span>{activeGuide.heading}</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {activeGuide.note}
            </p>
            <ol className="space-y-2 text-xs text-slate-700 dark:text-slate-200">
              {activeGuide.steps.map((step, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="w-5 h-5 shrink-0 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-[#009270] dark:text-emerald-300 flex items-center justify-center font-mono font-bold text-[10px]">
                    {idx + 1}
                  </span>
                  <span className="pt-0.5 leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 shrink-0">
          <span>Verified Web App &middot; No sideloaded installers</span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-900 dark:bg-emerald-600 text-white font-bold text-xs cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
