/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz.in — Founded and developed by John Christiano Rozario (2026).
 *
 * Editorial founder portfolio and personal story for John Christiano Rozario.
 * Preserves authentic facts only: no fabricated degrees, awards, revenue, valuations,
 * visitor statistics, fake portraits, or individual conversational AI product names.
 */

import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  Calendar,
  ChevronDown,
  Clock,
  Code2,
  Compass,
  Cpu,
  Layers,
  Sparkles,
  Terminal,
  Trophy,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { footballApi } from '../../services/footballApi';
import {
  FOUNDER_CONFIG,
  FOUNDER_HERO,
  FOUNDER_ORIGIN,
  ABOUT_JOHN,
  AI_PHILOSOPHY,
  SKILLS_AND_INTERESTS,
  PROJECT_TIMELINE,
  FEATURED_PROJECT,
  FOUNDER_FAQS,
  EASTER_EGGS,
} from '../../data/founder';
import midnightDeskImg from '../../assets/images/midnight_desk_origin_1798034818529.jpg';
import emeraldPitchImg from '../../assets/images/emerald_pitch_aerial_1798034818840.jpg';

const SKILL_ICONS: Record<string, React.FC<{ className?: string }>> = {
  ai: Cpu,
  web: Code2,
  entrepreneurship: Briefcase,
  design: Layers,
  football: Trophy,
  commerce: TrendingUp,
};

const GOAL_ZONES = [
  { id: 'top-left', label: 'Top Left' },
  { id: 'top-right', label: 'Top Right' },
  { id: 'bottom-left', label: 'Bottom Left' },
  { id: 'bottom-right', label: 'Bottom Right' },
] as const;

export const FounderPage: React.FC = () => {
  const { navigateTo } = useApp();
  const prefersReducedMotion = useReducedMotion() ?? false;

  const [clockRevealed, setClockRevealed] = useState(false);
  const [secretRevealed, setSecretRevealed] = useState(false);
  const [activeSkillId, setActiveSkillId] = useState<string>(SKILLS_AND_INTERESTS[0].id);
  const [activeTimeline, setActiveTimeline] = useState<number>(0);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [terminalPinged, setTerminalPinged] = useState(false);

  // Miniature football goal challenge Easter egg
  const [shotsTaken, setShotsTaken] = useState(0);
  const [goalsScored, setGoalsScored] = useState(0);
  const [lastShotMessage, setLastShotMessage] = useState<string | null>(null);
  const [goalCelebrating, setGoalCelebrating] = useState(false);
  const [pitchImgFailed, setPitchImgFailed] = useState(false);
  const [deskImgFailed, setDeskImgFailed] = useState(false);
  const celebrateTimerRef = useRef<number | null>(null);

  const previewMatches = footballApi.getAllMatches().slice(0, 3);

  useEffect(() => {
    console.info(EASTER_EGGS.consoleLine1);
    console.info(EASTER_EGGS.consoleLine2);
    return () => {
      if (celebrateTimerRef.current) {
        window.clearTimeout(celebrateTimerRef.current);
      }
    };
  }, []);

  const handleScrollToStory = () => {
    const el = document.getElementById('origin-story');
    if (el) {
      el.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' });
    }
  };

  const handleTakeShot = (zoneId: string, zoneLabel: string) => {
    const keeperGuess = GOAL_ZONES[(shotsTaken + zoneId.length) % GOAL_ZONES.length].id;
    const isGoal = keeperGuess !== zoneId;
    setShotsTaken((n) => n + 1);

    if (isGoal) {
      setGoalsScored((g) => g + 1);
      setLastShotMessage(`Top-class finish into the ${zoneLabel.toLowerCase()} corner.`);
      setGoalCelebrating(true);
      if (!prefersReducedMotion) {
        try {
          confetti({
            particleCount: 48,
            spread: 58,
            origin: { y: 0.6 },
            colors: ['#008F72', '#34d399', '#FFB800', '#FBF9F5'],
            disableForReducedMotion: true,
          });
        } catch {
          // Graceful no-op
        }
      }
      if (celebrateTimerRef.current) window.clearTimeout(celebrateTimerRef.current);
      celebrateTimerRef.current = window.setTimeout(() => setGoalCelebrating(false), 2200);
    } else {
      setGoalCelebrating(false);
      setLastShotMessage(`Saved at the ${zoneLabel.toLowerCase()} post. Try another corner.`);
    }
  };

  const reveal = {
    initial: prefersReducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.15 },
    transition: { duration: prefersReducedMotion ? 0 : 0.5, ease: [0.22, 1, 0.36, 1] as const },
  };

  const activeSkill =
    SKILLS_AND_INTERESTS.find((s) => s.id === activeSkillId) || SKILLS_AND_INTERESTS[0];

  return (
    <article
      className="bg-[#FBF9F5] text-[#1C1917] -mx-4 sm:-mx-6 lg:-mx-8 -mt-6 px-4 sm:px-6 lg:px-8 border-b border-stone-200"
      aria-labelledby="founder-hero-heading"
    >
      {/* Breadcrumb bar */}
      <div className="max-w-6xl mx-auto pt-8 pb-4 border-b border-stone-200 flex items-center justify-between gap-4 text-xs font-mono text-stone-500">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigateTo('home');
            }}
            className="hover:text-[#00745A] transition-colors"
          >
            FootBuzz
          </a>
          <span aria-hidden="true">/</span>
          <span className="text-stone-900">Founder</span>
        </nav>
        <div className="hidden sm:flex items-center gap-2 text-stone-500">
          <span>{FOUNDER_CONFIG.country}</span>
          <span aria-hidden="true">&middot;</span>
          <span className="tabular-nums">Est. {FOUNDER_CONFIG.foundedYear}</span>
        </div>
      </div>

      {/* SECTION 1 — EDITORIAL HERO */}
      <section className="max-w-6xl mx-auto py-14 sm:py-20 lg:py-24 border-b border-stone-200 space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
          <motion.div
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-7 flex flex-col justify-between space-y-7"
          >
            <div className="space-y-4">
              <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#00745A]">
                {FOUNDER_HERO.eyebrow}
              </p>

              <h1
                id="founder-hero-heading"
                className="text-4xl sm:text-5xl lg:text-6xl font-medium tracking-tight text-[#081521] leading-[1.06]"
                style={{ fontFamily: "'Fraunces', Georgia, serif", textWrap: 'balance' }}
              >
                {FOUNDER_CONFIG.fullName}
              </h1>

              <p className="text-sm sm:text-base font-medium text-stone-600">
                {FOUNDER_HERO.subtitle}
              </p>
            </div>

            <div className="pt-5 border-t border-stone-300/80 space-y-4 max-w-2xl">
              <h2
                className="text-2xl sm:text-3xl font-medium text-[#081521] leading-snug"
                style={{ fontFamily: "'Fraunces', Georgia, serif", textWrap: 'balance' }}
              >
                {FOUNDER_HERO.supportingHeadline}
              </h2>
              <p className="text-[16px] sm:text-[17px] leading-[1.75] text-stone-700">
                {FOUNDER_HERO.supportingDescription}
              </p>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-3.5">
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo('home');
                }}
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#06241B] text-[#FBF9F5] text-sm font-semibold hover:bg-[#00745A] transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#008F72] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FBF9F5]"
              >
                <span>{FOUNDER_HERO.primaryCta}</span>
                <ArrowRight className="w-4 h-4" />
              </a>

              <button
                type="button"
                onClick={handleScrollToStory}
                className="inline-flex items-center gap-2 px-6 py-3 border border-stone-400 text-[#081521] text-sm font-semibold hover:border-[#00745A] hover:text-[#00745A] transition-colors whitespace-nowrap cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#008F72] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FBF9F5]"
              >
                <span>{FOUNDER_HERO.secondaryCta}</span>
                <ArrowDown className="w-4 h-4" />
              </button>

              {FOUNDER_CONFIG.linkedin.enabled && (
                <a
                  href={FOUNDER_CONFIG.linkedin.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-6 py-3 border border-stone-300 text-[#081521] text-sm font-semibold hover:border-[#00745A] hover:text-[#00745A] transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#008F72]"
                >
                  <span>{FOUNDER_HERO.linkedinCta}</span>
                  <ArrowUpRight className="w-4 h-4" />
                </a>
              )}
            </div>
          </motion.div>

          {/* Editorial atmosphere plate — no fabricated portrait */}
          <motion.div
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-5 relative overflow-hidden bg-[#06241B] min-h-[320px] lg:min-h-0"
          >
            {!pitchImgFailed ? (
              <img
                src={emeraldPitchImg}
                alt="Aerial view of a quiet emerald-green football pitch at twilight representing FootBuzz"
                referrerPolicy="no-referrer"
                onError={() => setPitchImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#06241B] via-[#004D3B] to-[#081521]" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#081521]/90 via-[#081521]/30 to-transparent" />
            <div className="absolute bottom-0 inset-x-0 p-6 text-white space-y-1.5">
              <p className="text-[11px] font-mono tracking-[0.16em] text-emerald-200/90">
                FootBuzz.in &middot; {FOUNDER_CONFIG.country}
              </p>
              <p
                className="text-xl font-medium text-white leading-snug"
                style={{ fontFamily: "'Fraunces', Georgia, serif" }}
              >
                {FOUNDER_CONFIG.role}
              </p>
              <p className="text-xs text-stone-300">
                {FOUNDER_CONFIG.secondaryRole}
              </p>
            </div>
          </motion.div>
        </div>

        {/* Full-width factual editorial strip below hero split */}
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-6 pt-8 border-t border-stone-200 text-xs">
          <div>
            <dt className="text-stone-500">Project founded</dt>
            <dd className="mt-1 text-base font-semibold text-[#081521] tabular-nums font-mono">
              {FOUNDER_CONFIG.foundedYear}
            </dd>
          </div>
          <div>
            <dt className="text-stone-500">Origin</dt>
            <dd className="mt-1 text-base font-semibold text-[#081521]">
              Bedroom project &middot; 3 AM
            </dd>
          </div>
          <div>
            <dt className="text-stone-500">Focus</dt>
            <dd className="mt-1 text-base font-semibold text-[#081521]">
              AI &middot; Web &middot; Football
            </dd>
          </div>
          <div>
            <dt className="text-stone-500">Country</dt>
            <dd className="mt-1 text-base font-semibold text-[#081521]">
              {FOUNDER_CONFIG.country}
            </dd>
          </div>
        </dl>
      </section>

      {/* SECTION 2 — THE ORIGIN STORY + 3 AM CLOCK */}
      <section
        id="origin-story"
        className="max-w-6xl mx-auto py-16 sm:py-24 border-b border-stone-200 scroll-mt-20"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          <motion.div {...reveal} className="lg:col-span-5 space-y-6 lg:sticky lg:top-24">
            <p className="text-xs font-mono text-stone-500">
              Chapter 01 &middot; Origin Story
            </p>

            {/* Interactive 03:00 Digital Clock (Easter Egg #1) */}
            <div className="border border-stone-300 bg-[#081521] text-white p-6 space-y-3">
              <div className="flex items-center justify-between text-[11px] font-mono text-emerald-300/85">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Origin time</span>
                </span>
                <span className="tabular-nums">2026</span>
              </div>
              <button
                type="button"
                onClick={() => setClockRevealed((prev) => !prev)}
                aria-expanded={clockRevealed}
                aria-controls="clock-easter-egg"
                className="w-full text-left font-mono text-5xl sm:text-6xl font-semibold tracking-wider text-white hover:text-emerald-300 transition-colors tabular-nums cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                {EASTER_EGGS.clockTime}
              </button>
              <AnimatePresence initial={false}>
                {clockRevealed ? (
                  <motion.p
                    id="clock-easter-egg"
                    initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
                    className="pt-3 border-t border-white/15 text-sm leading-relaxed text-emerald-100 italic"
                    style={{ fontFamily: "'Fraunces', Georgia, serif" }}
                  >
                    &ldquo;{EASTER_EGGS.clockMessage}&rdquo;
                  </motion.p>
                ) : (
                  <p className="text-xs text-stone-400">
                    Click the clock to see the late-night note.
                  </p>
                )}
              </AnimatePresence>
            </div>

            {/* Documentary desk atmosphere image */}
            <div className="overflow-hidden bg-[#081521] aspect-[16/9]">
              {!deskImgFailed ? (
                <img
                  src={midnightDeskImg}
                  alt="Minimalist desk illuminated by a warm lamp at night representing the late-night origin of FootBuzz"
                  referrerPolicy="no-referrer"
                  onError={() => setDeskImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#081521] to-[#06241B] flex items-center justify-center text-xs text-emerald-200/70 font-mono">
                  Late-night workspace &middot; 2026
                </div>
              )}
            </div>
          </motion.div>

          <motion.div {...reveal} className="lg:col-span-7 space-y-6 max-w-2xl">
            <h2
              className="text-3xl sm:text-4xl font-medium text-[#081521] leading-tight"
              style={{ fontFamily: "'Fraunces', Georgia, serif", textWrap: 'balance' }}
            >
              {FOUNDER_ORIGIN.heading}
            </h2>

            <div className="space-y-5 text-[17px] leading-[1.8] text-stone-700">
              {FOUNDER_ORIGIN.paragraphs.map((paragraph, idx) => (
                <p
                  key={idx}
                  className={
                    idx === 0
                      ? 'first-letter:text-5xl first-letter:font-medium first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:leading-none first-letter:text-[#00745A]'
                      : idx === 1
                      ? 'text-xl font-medium text-[#081521]'
                      : ''
                  }
                >
                  {paragraph}
                </p>
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* SECTION 3 — ABOUT JOHN */}
      <section className="max-w-6xl mx-auto py-16 sm:py-24 border-b border-stone-200">
        <motion.div {...reveal} className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-mono text-stone-500">
              Chapter 02 &middot; About John
            </p>
            <h2
              className="text-3xl sm:text-4xl font-medium text-[#081521] leading-tight"
              style={{ fontFamily: "'Fraunces', Georgia, serif", textWrap: 'balance' }}
            >
              {ABOUT_JOHN.heading}
            </h2>
            <p className="text-base leading-relaxed text-stone-700">{ABOUT_JOHN.lead}</p>
            <div className="space-y-4 pt-2 text-[15px] leading-[1.78] text-stone-600">
              {ABOUT_JOHN.paragraphs.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7">
            <p className="text-xs font-mono text-stone-500 mb-4">
              How John approaches building
            </p>
            <ol className="divide-y divide-stone-300 border-t border-b border-stone-300">
              {ABOUT_JOHN.approaches.map((item) => (
                <li
                  key={item.number}
                  className="py-4 grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4 items-baseline"
                >
                  <span className="sm:col-span-1 font-mono text-xs text-[#00745A] font-semibold tabular-nums">
                    {item.number}
                  </span>
                  <span
                    className="sm:col-span-4 text-lg font-medium text-[#081521]"
                    style={{ fontFamily: "'Fraunces', Georgia, serif" }}
                  >
                    {item.title}
                  </span>
                  <span className="sm:col-span-7 text-sm leading-relaxed text-stone-600">
                    {item.note}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </motion.div>
      </section>

      {/* SECTION 4 — ARTIFICIAL INTELLIGENCE PHILOSOPHY */}
      <section className="max-w-6xl mx-auto py-16 sm:py-24 border-b border-stone-200">
        <motion.div {...reveal} className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 mb-12">
          <div className="lg:col-span-5 space-y-3">
            <p className="text-xs font-mono text-stone-500">
              Chapter 03 &middot; AI Philosophy
            </p>
            <h2
              className="text-3xl sm:text-4xl font-medium text-[#081521] leading-tight"
              style={{ fontFamily: "'Fraunces', Georgia, serif", textWrap: 'balance' }}
            >
              {AI_PHILOSOPHY.heading}
            </h2>
          </div>
          <div className="lg:col-span-7 space-y-4 text-[16px] sm:text-[17px] leading-[1.78] text-stone-700 max-w-2xl">
            {AI_PHILOSOPHY.paragraphs.map((text, idx) => (
              <p key={idx}>{text}</p>
            ))}
          </div>
        </motion.div>

        <div className="border-t border-b border-stone-300 py-8" aria-label="Development lifecycle">
          <p className="text-xs font-mono text-stone-500 mb-6">
            AI-assisted product development lifecycle
          </p>
          <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-8">
            {AI_PHILOSOPHY.lifecycle.map((stage, idx) => (
              <motion.li
                key={stage.step}
                initial={prefersReducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{
                  duration: prefersReducedMotion ? 0 : 0.4,
                  delay: prefersReducedMotion ? 0 : idx * 0.05,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="pt-4 border-t border-[#00745A]/40"
              >
                <span className="font-mono text-xs font-semibold text-[#00745A] tabular-nums">
                  {stage.step}.
                </span>
                <h3 className="mt-1.5 text-base font-semibold text-[#081521]">{stage.label}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-stone-600">{stage.note}</p>
              </motion.li>
            ))}
          </ol>
        </div>
      </section>

      {/* SECTION 5 — SKILLS & INTERESTS */}
      <section className="max-w-6xl mx-auto py-16 sm:py-24 border-b border-stone-200">
        <motion.div {...reveal} className="max-w-2xl space-y-3 mb-10">
          <p className="text-xs font-mono text-stone-500">
            Chapter 04 &middot; Skills &amp; Interests
          </p>
          <h2
            className="text-3xl sm:text-4xl font-medium text-[#081521]"
            style={{ fontFamily: "'Fraunces', Georgia, serif", textWrap: 'balance' }}
          >
            Curiosity across technology, design and business
          </h2>
          <p className="text-sm text-stone-600">
            Select any area below to explore how it connects to John&apos;s ongoing learning.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 border border-stone-300 bg-[#FBF9F5]">
          {SKILLS_AND_INTERESTS.map((skill, idx) => {
            const Icon = SKILL_ICONS[skill.id] || Compass;
            const selected = activeSkillId === skill.id;
            return (
              <button
                key={skill.id}
                type="button"
                onClick={() => setActiveSkillId(skill.id)}
                aria-pressed={selected}
                className={`text-left p-6 sm:p-7 border-stone-300 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#008F72] ${
                  idx < 5 ? 'border-b' : ''
                } ${idx >= 3 ? 'lg:border-b-0' : ''} ${idx % 3 !== 2 ? 'lg:border-r' : ''} ${
                  idx % 2 === 0 ? 'md:border-r lg:border-r' : 'md:border-r-0'
                } ${
                  selected
                    ? 'bg-[#06241B] text-[#FBF9F5]'
                    : 'bg-[#FBF9F5] text-[#1C1917] hover:bg-[#F3EFE6]'
                }`}
              >
                <Icon
                  className={`w-5 h-5 mb-5 ${selected ? 'text-emerald-300' : 'text-[#00745A]'}`}
                />
                <h3
                  className="text-xl font-medium mb-2"
                  style={{ fontFamily: "'Fraunces', Georgia, serif" }}
                >
                  {skill.title}
                </h3>
                <p className={`text-sm leading-relaxed ${selected ? 'text-stone-200' : 'text-stone-600'}`}>
                  {skill.description}
                </p>
              </button>
            );
          })}
        </div>

        <p className="mt-4 text-xs font-mono text-stone-600">
          Selected focus &middot; <span className="text-[#081521] font-semibold">{activeSkill.title}:</span>{' '}
          {activeSkill.focus}
        </p>
      </section>

      {/* SECTION 6 — FOUNDER TIMELINE */}
      <section className="max-w-6xl mx-auto py-16 sm:py-24 border-b border-stone-200">
        <motion.div {...reveal} className="max-w-2xl space-y-3 mb-12">
          <p className="text-xs font-mono text-stone-500">
            Chapter 05 &middot; Timeline
          </p>
          <h2
            className="text-3xl sm:text-4xl font-medium text-[#081521]"
            style={{ fontFamily: "'Fraunces', Georgia, serif", textWrap: 'balance' }}
          >
            From late-night experiment to live platform
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
          <div className="lg:col-span-5 divide-y divide-stone-300 border-t border-b border-stone-300">
            {PROJECT_TIMELINE.map((entry, idx) => {
              const active = activeTimeline === idx;
              return (
                <button
                  key={`${entry.year}-${entry.title}`}
                  type="button"
                  onClick={() => setActiveTimeline(idx)}
                  aria-pressed={active}
                  className={`w-full text-left py-4 px-4 flex items-center justify-between gap-4 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#008F72] ${
                    active
                      ? 'bg-[#06241B] text-[#FBF9F5]'
                      : 'hover:bg-[#F3EFE6] text-[#1C1917]'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs font-mono">
                      <span className={`tabular-nums ${active ? 'text-emerald-300' : 'text-[#00745A]'}`}>
                        {entry.year}
                      </span>
                      <span aria-hidden="true" className="opacity-50">&middot;</span>
                      <span
                        className={
                          entry.isFuture
                            ? active
                              ? 'text-amber-300'
                              : 'text-amber-800'
                            : active
                            ? 'text-emerald-100/80'
                            : 'text-stone-500'
                        }
                      >
                        {entry.statusLabel}
                      </span>
                    </div>
                    <h3
                      className="mt-1 text-lg font-medium"
                      style={{ fontFamily: "'Fraunces', Georgia, serif" }}
                    >
                      {entry.title}
                    </h3>
                  </div>
                  <Calendar
                    className={`w-4 h-4 shrink-0 ${active ? 'text-emerald-300' : 'text-stone-400'}`}
                  />
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-7 border border-stone-300 bg-[#F4F0E8] p-8 sm:p-10 flex flex-col justify-center">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTimeline}
                initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
                className="space-y-4"
              >
                <div className="flex items-center gap-2 text-xs font-mono">
                  <span className="text-[#00745A] font-semibold tabular-nums">
                    {PROJECT_TIMELINE[activeTimeline].year}
                  </span>
                  <span aria-hidden="true" className="text-stone-400">&middot;</span>
                  <span
                    className={
                      PROJECT_TIMELINE[activeTimeline].isFuture
                        ? 'text-amber-900 font-semibold'
                        : 'text-stone-600'
                    }
                  >
                    {PROJECT_TIMELINE[activeTimeline].statusLabel}
                  </span>
                </div>

                <h3
                  className="text-3xl font-medium text-[#081521]"
                  style={{ fontFamily: "'Fraunces', Georgia, serif" }}
                >
                  {PROJECT_TIMELINE[activeTimeline].year} &mdash; {PROJECT_TIMELINE[activeTimeline].title}
                </h3>

                <p className="text-[17px] leading-[1.78] text-stone-700 max-w-xl">
                  {PROJECT_TIMELINE[activeTimeline].description}
                </p>

                {PROJECT_TIMELINE[activeTimeline].isFuture && (
                  <p className="pt-4 border-t border-stone-300 text-xs text-stone-600 inline-flex items-center gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-amber-800 shrink-0" />
                    <span>Planned future goal, not a completed milestone.</span>
                  </p>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </section>

      {/* SECTION 7 — FEATURED PROJECT SHOWCASE */}
      <section className="max-w-6xl mx-auto py-16 sm:py-24 border-b border-stone-200 space-y-10">
        <motion.div {...reveal} className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-mono text-stone-500">
              Chapter 06 &middot; Featured Project
            </p>
            <h2
              className="text-3xl sm:text-4xl font-medium text-[#081521]"
              style={{ fontFamily: "'Fraunces', Georgia, serif" }}
            >
              {FEATURED_PROJECT.name}
            </h2>
            <p className="text-sm font-medium text-[#00745A]">{FEATURED_PROJECT.subtitle}</p>
          </div>

          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigateTo('home');
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#06241B] text-[#FBF9F5] text-sm font-semibold hover:bg-[#00745A] transition-colors whitespace-nowrap self-start sm:self-auto"
          >
            <span>Visit FootBuzz</span>
            <ArrowUpRight className="w-4 h-4" />
          </a>
        </motion.div>

        {/* Genuine live platform snapshot rendered directly from the app */}
        <motion.div
          {...reveal}
          className="border border-stone-300 bg-[#081521] text-white overflow-hidden"
          aria-label="Live preview of FootBuzz.in"
        >
          <div className="px-5 py-3 bg-[#008F72] flex items-center justify-between text-xs font-semibold">
            <span className="font-display font-bold tracking-tight">FootBuzz.in &middot; Live Preview</span>
            <span className="text-emerald-100 font-mono">Live Scores &middot; Match Centre &middot; Accounts</span>
          </div>
          <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
            {previewMatches.length > 0 ? (
              previewMatches.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => navigateTo('match-centre', { matchId: m.id })}
                  className="text-left p-4 bg-white/5 hover:bg-white/10 border border-white/10 transition-colors cursor-pointer space-y-2"
                >
                  <p className="text-[11px] font-mono text-emerald-300 truncate">{m.competitionName}</p>
                  <div className="flex items-center justify-between gap-2 text-sm font-semibold">
                    <span className="truncate">{m.homeTeam.shortName || m.homeTeam.name}</span>
                    <span className="font-mono tabular-nums text-emerald-200">
                      {typeof m.score?.home === 'number' ? m.score.home : '-'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-sm font-semibold">
                    <span className="truncate">{m.awayTeam.shortName || m.awayTeam.name}</span>
                    <span className="font-mono tabular-nums text-emerald-200">
                      {typeof m.score?.away === 'number' ? m.score.away : '-'}
                    </span>
                  </div>
                </button>
              ))
            ) : (
              <div className="md:col-span-3 p-4 text-sm text-stone-300">
                Open the live homepage to view current football fixtures, match summaries and competition tables directly from active feeds.
              </div>
            )}
          </div>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-10 pt-2">
          <div className="space-y-6">
            <div>
              <h3 className="text-sm font-semibold text-[#081521] mb-2">Project overview</h3>
              <p className="text-sm leading-relaxed text-stone-700">{FEATURED_PROJECT.overview}</p>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#081521] mb-2">Development approach</h3>
              <p className="text-sm leading-relaxed text-stone-700">{FEATURED_PROJECT.developmentApproach}</p>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#081521] mb-2">Future development plans</h3>
              <ul className="space-y-2 text-sm text-stone-700 list-disc pl-5">
                {FEATURED_PROJECT.futurePlans.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="space-y-6">
            <div>
              <h3 className="text-sm font-semibold text-[#081521] mb-2">Current working features</h3>
              <ul className="space-y-2 text-sm text-stone-700 list-disc pl-5">
                {FEATURED_PROJECT.workingFeatures.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#081521] mb-2">Technical challenges</h3>
              <ul className="space-y-2 text-sm text-stone-700 list-disc pl-5">
                {FEATURED_PROJECT.technicalChallenges.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 8 — INTERACTIVE EASTER EGGS (Terminal + Mini Football Challenge + Secret Message) */}
      <section className="max-w-6xl mx-auto py-16 sm:py-24 border-b border-stone-200 space-y-10">
        <motion.div {...reveal} className="max-w-2xl space-y-2">
          <p className="text-xs font-mono text-stone-500">
            Interactive extras &middot; Optional
          </p>
          <h2
            className="text-3xl font-medium text-[#081521]"
            style={{ fontFamily: "'Fraunces', Georgia, serif" }}
          >
            A bit of personality under the hood
          </h2>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-stretch">
          {/* Decorative Developer Terminal */}
          <div className="bg-[#081521] text-emerald-100 border border-slate-800 flex flex-col justify-between font-mono text-xs sm:text-sm">
            <div>
              <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between text-[11px] text-emerald-300/80">
                <span className="inline-flex items-center gap-2">
                  <Terminal className="w-3.5 h-3.5" />
                  <span>founder-card.txt</span>
                </span>
                <span className="text-stone-400">Decorative display</span>
              </div>
              <dl className="p-5 space-y-2.5">
                {EASTER_EGGS.terminalRows.map((row) => (
                  <div key={row.key} className="flex flex-wrap items-baseline gap-2">
                    <dt className="text-emerald-400">{row.key}:</dt>
                    <dd className="text-stone-100">{row.value}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="px-5 py-3.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  setTerminalPinged(true);
                  setSecretRevealed((v) => !v);
                }}
                className="text-emerald-300 hover:text-white underline underline-offset-4 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                {secretRevealed ? 'Hide note' : EASTER_EGGS.secretMessageLabel}
              </button>
              <span className="text-[11px] text-stone-400">
                {terminalPinged ? 'Fictional card · not server output' : 'Interactive note'}
              </span>
            </div>
            <AnimatePresence initial={false}>
              {secretRevealed && (
                <motion.p
                  initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
                  className="px-5 pb-4 text-xs text-amber-200 italic overflow-hidden"
                  style={{ fontFamily: "'Fraunces', Georgia, serif" }}
                >
                  &ldquo;{EASTER_EGGS.secretMessage}&rdquo;
                </motion.p>
              )}
            </AnimatePresence>
          </div>

          {/* Mini Football Challenge */}
          <div className="border border-stone-300 bg-[#06241B] text-white p-6 flex flex-col justify-between space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3
                  className="text-xl font-medium text-white"
                  style={{ fontFamily: "'Fraunces', Georgia, serif" }}
                >
                  Penalty spot challenge
                </h3>
                <p className="text-xs text-emerald-100/80 mt-0.5">
                  Pick a corner of the goal to take a quick shot.
                </p>
              </div>
              <div className="text-right font-mono text-xs tabular-nums">
                <div className="text-emerald-300 font-semibold">Goals: {goalsScored}</div>
                <div className="text-stone-400">Shots: {shotsTaken}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 p-3 border-t-2 border-x-2 border-white/60 bg-emerald-950/50">
              {GOAL_ZONES.map((zone) => (
                <button
                  key={zone.id}
                  type="button"
                  onClick={() => handleTakeShot(zone.id, zone.label)}
                  className="py-5 px-3 text-xs font-semibold text-white bg-white/10 hover:bg-[#008F72] border border-white/20 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
                >
                  Shoot {zone.label}
                </button>
              ))}
            </div>

            <div className="min-h-[24px] flex items-center justify-between gap-3 text-xs">
              <span className={goalCelebrating ? 'text-amber-300 font-semibold' : 'text-emerald-100/85'}>
                {goalCelebrating ? 'Goal! ' : ''}
                {lastShotMessage || 'Choose a corner above to kick off.'}
              </span>
              {shotsTaken > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setShotsTaken(0);
                    setGoalsScored(0);
                    setLastShotMessage(null);
                    setGoalCelebrating(false);
                  }}
                  className="text-stone-300 hover:text-white underline underline-offset-4 cursor-pointer shrink-0"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 9 — FAQ */}
      <section className="max-w-6xl mx-auto py-16 sm:py-20 border-b border-stone-200">
        <div className="max-w-3xl">
          <h2
            className="text-2xl sm:text-3xl font-medium text-[#081521] mb-8"
            style={{ fontFamily: "'Fraunces', Georgia, serif" }}
          >
            Common questions
          </h2>

          <div className="divide-y divide-stone-300 border-t border-b border-stone-300">
            {FOUNDER_FAQS.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div key={faq.question}>
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    aria-controls={`founder-faq-${idx}`}
                    className="w-full py-5 text-left flex items-center justify-between gap-4 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#008F72]"
                  >
                    <h3
                      className="text-lg font-medium text-[#081521]"
                      style={{ fontFamily: "'Fraunces', Georgia, serif" }}
                    >
                      {faq.question}
                    </h3>
                    <ChevronDown
                      className={`w-5 h-5 text-stone-500 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#00745A]' : ''
                      }`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        id={`founder-faq-${idx}`}
                        initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                        transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
                        className="overflow-hidden"
                      >
                        <p className="pb-5 text-sm sm:text-[15px] leading-relaxed text-stone-700 max-w-2xl">
                          {faq.answer}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* CLOSING CTA & ACKNOWLEDGEMENTS LINK */}
      <section className="max-w-6xl mx-auto py-16 sm:py-24 text-center space-y-5">
        <h2
          className="text-3xl sm:text-4xl font-medium text-[#081521]"
          style={{ fontFamily: "'Fraunces', Georgia, serif", textWrap: 'balance' }}
        >
          Every version teaches the next one.
        </h2>
        <p className="text-base leading-relaxed text-stone-600 max-w-xl mx-auto">
          Thank you for reading the story behind FootBuzz. Explore the live football platform or see the technologies recognized in building it.
        </p>
        <div className="pt-2 flex flex-wrap items-center justify-center gap-4">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigateTo('home');
            }}
            className="inline-flex items-center gap-2 px-6 py-3 bg-[#06241B] text-[#FBF9F5] text-sm font-semibold hover:bg-[#00745A] transition-colors"
          >
            <span>Explore FootBuzz</span>
            <ArrowRight className="w-4 h-4" />
          </a>
          <a
            href="/acknowledgements"
            onClick={(e) => {
              e.preventDefault();
              navigateTo('acknowledgements');
            }}
            className="inline-flex items-center gap-2 px-6 py-3 border border-stone-400 text-[#081521] text-sm font-semibold hover:border-[#00745A] hover:text-[#00745A] transition-colors"
          >
            <span>View Acknowledgements</span>
            <ArrowUpRight className="w-4 h-4" />
          </a>
        </div>
      </section>
    </article>
  );
};
