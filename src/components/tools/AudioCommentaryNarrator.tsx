/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz Audio Commentary (Web Speech API Text-to-Speech)
 * Reads verified match events aloud hands-free. Cleans up on unmount and
 * honestly falls back when browser speech synthesis is unavailable.
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Volume2, VolumeX, Square, Play } from 'lucide-react';
import type { MatchEvent } from '../../types/football';
import { formatEventMinute, getEventActorLabel } from '../../utils/matchEventNormalizer';

export interface AudioCommentaryNarratorProps {
  events: MatchEvent[];
  matchTitle: string;
  isLive?: boolean;
  teamNames?: string[];
  currentEventText?: string;
}

const RATES = [0.9, 1.0, 1.2] as const;

export function buildEventNarration(
  event: MatchEvent,
  teamNames: string[] = []
): string {
  const minute = formatEventMinute(event);
  const actor = getEventActorLabel(event, teamNames);
  const team = event.teamName ? ` for ${event.teamName}` : '';

  if (event.type === 'GOAL') {
    const assist = event.assistPlayerName ? `, assisted by ${event.assistPlayerName}` : '';
    return `${minute}. Goal${team}! Scored by ${actor}${assist}.`;
  }
  if (event.type === 'PENALTY_GOAL') {
    return `${minute}. Penalty goal${team} by ${actor}.`;
  }
  if (event.type === 'OWN_GOAL') {
    return `${minute}. Own goal by ${actor}.`;
  }
  if (event.type === 'RED_CARD') {
    return `${minute}. Red card shown to ${actor}${team}.`;
  }
  if (event.type === 'YELLOW_CARD') {
    return `${minute}. Yellow card for ${actor}${team}.`;
  }
  if (event.type === 'SUBSTITUTION' && event.playerInName && event.playerOutName) {
    return `${minute}. Substitution${team}: ${event.playerInName} replaces ${event.playerOutName}.`;
  }
  if (event.type === 'MISSED_PENALTY') {
    return `${minute}. Missed penalty by ${actor}${team}.`;
  }
  if (event.type === 'DISALLOWED_GOAL') {
    return `${minute}. Disallowed goal involving ${actor}${team}.`;
  }
  if (event.type === 'VAR_DECISION') {
    return `${minute}. VAR decision: ${event.description || event.detail || 'Play reviewed'}.`;
  }
  return `${minute}. ${actor}${event.description ? `. ${event.description}` : ''}.`;
}

export const AudioCommentaryNarrator: React.FC<AudioCommentaryNarratorProps> = ({
  events,
  matchTitle,
  isLive = false,
  teamNames = [],
  currentEventText,
}) => {
  const [hasSpeechSupport, setHasSpeechSupport] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [rateIndex, setRateIndex] = useState(1); // 1.0x default
  const [autoRead, setAutoRead] = useState(false);
  const lastReadEventIdRef = useRef<string | null>(null);
  const queueCancelledRef = useRef(false);

  const latestEvents = useMemo(() => {
    if (Array.isArray(events) && events.length > 0) {
      return events.slice(0, 6);
    }
    return [];
  }, [events]);

  useEffect(() => {
    setHasSpeechSupport(
      typeof window !== 'undefined' &&
        'speechSynthesis' in window &&
        typeof window.SpeechSynthesisUtterance === 'function'
    );
    return () => {
      queueCancelledRef.current = true;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const pickVoice = () => {
    try {
      const voices = window.speechSynthesis.getVoices();
      return (
        voices.find((v) => v.lang.toLowerCase().startsWith('en') && /natural|enhanced|google/i.test(v.name)) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('en')) ||
        voices[0]
      );
    } catch {
      return undefined;
    }
  };

  const stopSpeaking = () => {
    queueCancelledRef.current = true;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setIsSpeaking(false);
  };

  const speakLines = (lines: string[]) => {
    if (!hasSpeechSupport || lines.length === 0) return;
    stopSpeaking();
    queueCancelledRef.current = false;

    const voice = pickVoice();
    const rate = RATES[rateIndex];
    const utterance = new SpeechSynthesisUtterance(lines.join(' '));
    utterance.rate = rate;
    utterance.pitch = 1.0;
    if (voice) utterance.voice = voice;

    utterance.onstart = () => {
      if (!queueCancelledRef.current) setIsSpeaking(true);
    };
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);

    try {
      window.speechSynthesis.speak(utterance);
    } catch {
      setIsSpeaking(false);
    }
  };

  // Auto-read newly arriving verified events during live matches when enabled
  useEffect(() => {
    if (!autoRead || !isLive || !hasSpeechSupport || latestEvents.length === 0) return;
    const newest = latestEvents[0];
    if (!newest?.id) return;
    if (lastReadEventIdRef.current === null) {
      lastReadEventIdRef.current = newest.id;
      return;
    }
    if (newest.id !== lastReadEventIdRef.current) {
      lastReadEventIdRef.current = newest.id;
      speakLines([buildEventNarration(newest, teamNames)]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latestEvents, autoRead, isLive, hasSpeechSupport]);

  const handleListen = () => {
    if (isSpeaking) {
      stopSpeaking();
      return;
    }
    if (latestEvents.length > 0) {
      const lines = [
        `${matchTitle}. Latest verified match events.`,
        ...latestEvents.map((ev) => buildEventNarration(ev, teamNames)),
      ];
      speakLines(lines);
    } else if (currentEventText && currentEventText.trim().length > 0) {
      speakLines([`${matchTitle}. ${currentEventText}`]);
    }
  };

  const hasContent = latestEvents.length > 0 || Boolean(currentEventText?.trim());

  if (!hasSpeechSupport) {
    return (
      <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300">
        <VolumeX className="w-4 h-4 text-slate-400 shrink-0" />
        <span>Audio read-aloud is unavailable in this browser. Verified live text events appear below.</span>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-[#F5F7FA] dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 p-3 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 min-w-0">
        <div
          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
            isSpeaking ? 'bg-[#009270] text-white' : 'bg-white dark:bg-slate-800 text-[#007a5e] dark:text-emerald-300 border border-slate-200 dark:border-slate-700'
          }`}
        >
          <Volume2 className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
            Audio Commentary (Text-to-Speech)
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {hasContent
              ? isSpeaking
                ? 'Reading verified match events aloud...'
                : 'Hands-free read-aloud of verified match moments'
              : 'Waiting for match events to narrate'}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => setRateIndex((prev) => (prev + 1) % RATES.length)}
          aria-label={`Playback speed ${RATES[rateIndex]}x`}
          className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200 tabular-nums hover:border-[#009270] cursor-pointer"
        >
          {RATES[rateIndex].toFixed(1)}x
        </button>

        {isLive && (
          <button
            type="button"
            role="switch"
            aria-checked={autoRead}
            onClick={() => setAutoRead((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer ${
              autoRead
                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-[#009270] text-[#007a5e] dark:text-emerald-300'
                : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            Auto-Read: {autoRead ? 'On' : 'Off'}
          </button>
        )}

        <button
          type="button"
          disabled={!hasContent && !isSpeaking}
          onClick={handleListen}
          className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
            isSpeaking
              ? 'bg-rose-600 hover:bg-rose-700 text-white'
              : 'bg-[#009270] hover:bg-[#007a5e] text-white'
          }`}
        >
          {isSpeaking ? (
            <>
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Stop</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Listen</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
