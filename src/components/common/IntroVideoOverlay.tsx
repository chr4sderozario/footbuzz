/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz 5-Second Cinematic Splash Intro
 * Silent, GPU-composited (transform + opacity only), session-scoped,
 * skipped on shared match/news links, pauses when tab is hidden,
 * and respects prefers-reduced-motion.
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';

const INTRO_SESSION_KEY = 'footbuzz_intro_seen_session';
const TOTAL_DURATION_MS = 5000;
const FADE_START_MS = 4100;
const FADE_DURATION_MS = 700;
const REDUCED_HOLD_MS = 800;
const REDUCED_FADE_MS = 250;

function hasSeenIntro(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.sessionStorage.getItem(INTRO_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

function markIntroSeen(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(INTRO_SESSION_KEY, '1');
  } catch {
    // Ignore storage errors (private browsing / blocked storage)
  }
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function isSharedDeepLink(): boolean {
  if (typeof window === 'undefined') return false;
  const path = (window.location.pathname || '').toLowerCase();
  const params = new URLSearchParams(window.location.search || '');
  return (
    path.includes('/match') ||
    path.includes('/news') ||
    params.has('match') ||
    params.has('matchId') ||
    params.has('news')
  );
}

const PitchLinesSvg: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 1200 800"
    fill="none"
    preserveAspectRatio="xMidYMid slice"
    className={`w-full h-full ${className}`}
    focusable="false"
  >
    {/* Outer touchlines */}
    <rect x="60" y="40" width="1080" height="720" stroke="#A7F3D0" strokeWidth="2.5" />
    {/* Halfway line */}
    <line x1="600" y1="40" x2="600" y2="760" stroke="#A7F3D0" strokeWidth="2.5" />
    {/* Centre circle & spot */}
    <circle cx="600" cy="400" r="108" stroke="#D1FAE5" strokeWidth="2.75" />
    <circle cx="600" cy="400" r="5" fill="#D1FAE5" />
    {/* Left penalty area & goal area */}
    <rect x="60" y="190" width="175" height="420" stroke="#A7F3D0" strokeWidth="2.2" />
    <rect x="60" y="295" width="64" height="210" stroke="#A7F3D0" strokeWidth="2.2" />
    <path d="M 235 322 A 95 95 0 0 1 235 478" stroke="#A7F3D0" strokeWidth="2.2" />
    {/* Right penalty area & goal area */}
    <rect x="965" y="190" width="175" height="420" stroke="#A7F3D0" strokeWidth="2.2" />
    <rect x="1076" y="295" width="64" height="210" stroke="#A7F3D0" strokeWidth="2.2" />
    <path d="M 965 322 A 95 95 0 0 0 965 478" stroke="#A7F3D0" strokeWidth="2.2" />
  </svg>
);

export const IntroVideoOverlay: React.FC<{
  forceShow?: boolean;
  onComplete?: () => void;
}> = ({ forceShow = false, onComplete }) => {
  const [reducedMotion] = useState<boolean>(() => prefersReducedMotion());
  const [isVisible, setIsVisible] = useState<boolean>(() => {
    if (forceShow) return true;
    if (isSharedDeepLink()) return false;
    return !hasSeenIntro();
  });
  const [isFadingOut, setIsFadingOut] = useState(false);
  const [isTabHidden, setIsTabHidden] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.hidden : false
  );

  const completedRef = useRef(false);
  const fadingRef = useRef(false);
  const fadeTimerRef = useRef<number | null>(null);
  const endTimerRef = useRef<number | null>(null);
  const elapsedRef = useRef(0);
  const startedAtRef = useRef<number | null>(null);

  const clearScheduledTimers = useCallback(() => {
    if (fadeTimerRef.current !== null) {
      window.clearTimeout(fadeTimerRef.current);
      fadeTimerRef.current = null;
    }
    if (endTimerRef.current !== null) {
      window.clearTimeout(endTimerRef.current);
      endTimerRef.current = null;
    }
  }, []);

  const unmountOverlay = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    clearScheduledTimers();
    markIntroSeen();
    setIsVisible(false);
    if (onComplete) onComplete();
  }, [clearScheduledTimers, onComplete]);

  const handleSkip = useCallback(() => {
    if (fadingRef.current || completedRef.current) return;
    fadingRef.current = true;
    clearScheduledTimers();
    markIntroSeen();
    setIsFadingOut(true);
    const fadeMs = reducedMotion ? REDUCED_FADE_MS : FADE_DURATION_MS;
    endTimerRef.current = window.setTimeout(unmountOverlay, fadeMs);
  }, [clearScheduledTimers, reducedMotion, unmountOverlay]);

  useEffect(() => {
    if (!isVisible || completedRef.current) return;

    const fadeStartMs = reducedMotion ? REDUCED_HOLD_MS : FADE_START_MS;
    const totalMs = reducedMotion ? REDUCED_HOLD_MS + REDUCED_FADE_MS : TOTAL_DURATION_MS;

    const scheduleRemaining = () => {
      clearScheduledTimers();
      if (completedRef.current || fadingRef.current) {
        if (fadingRef.current && !completedRef.current) {
          const remainingTotal = Math.max(0, totalMs - elapsedRef.current);
          endTimerRef.current = window.setTimeout(unmountOverlay, remainingTotal);
        }
        return;
      }

      const remainingFade = Math.max(0, fadeStartMs - elapsedRef.current);
      const remainingTotal = Math.max(remainingFade, totalMs - elapsedRef.current);

      startedAtRef.current = performance.now();

      fadeTimerRef.current = window.setTimeout(() => {
        fadingRef.current = true;
        setIsFadingOut(true);
      }, remainingFade);

      endTimerRef.current = window.setTimeout(unmountOverlay, remainingTotal);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        setIsTabHidden(true);
        if (startedAtRef.current !== null) {
          elapsedRef.current += performance.now() - startedAtRef.current;
          startedAtRef.current = null;
        }
        clearScheduledTimers();
      } else {
        setIsTabHidden(false);
        scheduleRemaining();
      }
    };

    if (!document.hidden) {
      scheduleRemaining();
    }

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (startedAtRef.current !== null) {
        elapsedRef.current += performance.now() - startedAtRef.current;
        startedAtRef.current = null;
      }
      clearScheduledTimers();
    };
  }, [isVisible, reducedMotion, clearScheduledTimers, unmountOverlay]);

  if (!isVisible) return null;

  const playState = isTabHidden ? 'paused' : 'running';
  const fadeTransitionMs = reducedMotion ? REDUCED_FADE_MS : FADE_DURATION_MS;

  return (
    <div
      className="fixed inset-0 z-[9999] overflow-hidden select-none"
      style={{
        background: 'radial-gradient(circle at 50% 50%, #009270 0%, #05271E 100%)',
        opacity: isFadingOut ? 0 : 1,
        transition: `opacity ${fadeTransitionMs}ms ease-out`,
        pointerEvents: isFadingOut ? 'none' : 'auto',
      }}
    >
      {/* Decorative animation layers hidden from screen readers */}
      <div aria-hidden="true" className="absolute inset-0 flex items-center justify-center overflow-hidden">
        {!reducedMotion && (
          <>
            {/* Faint overhead pitch lines zooming smoothly into centre */}
            <div
              className="absolute inset-0 fb-intro-pitch"
              style={{ animationPlayState: playState }}
            >
              <PitchLinesSvg />
            </div>

            {/* Subtle GPU-friendly motion-blur echo peaking during zoom (0.6s–2.4s) */}
            <div
              className="absolute inset-0 fb-intro-pitch-echo"
              style={{
                animationPlayState: playState,
                filter: 'blur(4px)',
              }}
            >
              <PitchLinesSvg />
            </div>
          </>
        )}

        {/* Circular fb FootBuzz emblem & wordmark */}
        <div className="relative flex flex-col items-center justify-center text-center px-6">
          <div
            className={reducedMotion ? 'relative w-28 h-28 sm:w-32 sm:h-32' : 'relative w-28 h-28 sm:w-32 sm:h-32 fb-intro-emblem'}
            style={reducedMotion ? undefined : { animationPlayState: playState }}
          >
            <div className="relative w-full h-full rounded-full overflow-hidden bg-white border-4 border-white/25">
              <img
                src="/favicon.png"
                alt=""
                width={128}
                height={128}
                className="w-full h-full object-cover"
              />
              {/* Single soft light sweep across the emblem (2.4s–3.6s) */}
              {!reducedMotion && (
                <div
                  className="absolute inset-0 pointer-events-none fb-intro-sweep"
                  style={{
                    animationPlayState: playState,
                    background:
                      'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.75) 50%, rgba(255,255,255,0) 100%)',
                  }}
                />
              )}
            </div>
          </div>

          <span
            className={
              reducedMotion
                ? 'mt-5 text-3xl sm:text-4xl font-extrabold tracking-tight text-white'
                : 'mt-5 text-3xl sm:text-4xl font-extrabold tracking-tight text-white fb-intro-wordmark'
            }
            style={reducedMotion ? undefined : { animationPlayState: playState }}
          >
            FootBuzz
          </span>
        </div>
      </div>

      {/* Top-right Skip button — visible from frame 0, >=44x44px, accessible label */}
      <button
        type="button"
        onClick={handleSkip}
        aria-label="Skip intro"
        className="absolute top-4 right-4 z-10 min-w-[44px] min-h-[44px] px-4 py-2 rounded-full bg-[#05271E]/65 hover:bg-[#05271E]/85 border border-white/30 text-white text-sm font-semibold cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#05271E]"
      >
        Skip
      </button>
    </div>
  );
};
