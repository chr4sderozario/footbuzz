/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Official Contact & Support page for FootBuzz.in.
 * Contains no fabricated personal contact details, addresses, or phone numbers.
 */

import React from 'react';
import { ArrowRight, HelpCircle, ShieldCheck, User } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { FOUNDER_CONFIG } from '../../data/founder';

export const ContactPage: React.FC = () => {
  const { navigateTo } = useApp();

  return (
    <article className="bg-[#FBF9F5] text-[#1C1917] -mx-4 sm:-mx-6 lg:-mx-8 -mt-6 px-4 sm:px-6 lg:px-8 border-b border-stone-200">
      <div className="max-w-4xl mx-auto py-16 sm:py-24 space-y-12">
        <div className="space-y-4 border-b border-stone-300 pb-8">
          <p className="text-xs font-mono uppercase tracking-[0.22em] text-[#00745A] font-semibold">
            FootBuzz.in &middot; Support
          </p>
          <h1
            className="text-4xl sm:text-5xl font-medium text-[#141918]"
            style={{ fontFamily: "'Fraunces', Georgia, serif" }}
          >
            Contact &amp; Support
          </h1>
          <p className="text-[17px] leading-[1.78] text-stone-700 max-w-2xl">
            FootBuzz is an independent football platform founded and developed by{' '}
            <a
              href="/founder"
              onClick={(e) => {
                e.preventDefault();
                navigateTo('founder');
              }}
              className="underline decoration-[#00745A]/50 underline-offset-4 hover:text-[#00745A] font-medium"
            >
              {FOUNDER_CONFIG.fullName}
            </a>
            . No personal email address, phone number, or home address is published publicly on this page.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <section className="border border-stone-300 bg-[#F4F0E8] p-7 space-y-3">
            <HelpCircle className="w-5 h-5 text-[#00745A]" />
            <h2
              className="text-xl font-medium text-[#141918]"
              style={{ fontFamily: "'Fraunces', Georgia, serif" }}
            >
              Platform feedback &amp; data notes
            </h2>
            <p className="text-sm leading-relaxed text-stone-700">
              Live fixture schedules, match statuses, and scores are retrieved directly from verified football data feeds. If a match or score appears delayed, please refresh the match centre after a few moments.
            </p>
          </section>

          <section className="border border-stone-300 bg-[#F4F0E8] p-7 space-y-3">
            <ShieldCheck className="w-5 h-5 text-[#00745A]" />
            <h2
              className="text-xl font-medium text-[#141918]"
              style={{ fontFamily: "'Fraunces', Georgia, serif" }}
            >
              Privacy &amp; independent project notice
            </h2>
            <p className="text-sm leading-relaxed text-stone-700">
              FootBuzz stores personal watchlist preferences locally in your browser. This page exists as the official FootBuzz contact and support hub while public contact channels are configured.
            </p>
          </section>
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-4">
          <a
            href="/founder"
            onClick={(e) => {
              e.preventDefault();
              navigateTo('founder');
            }}
            className="inline-flex items-center gap-2 px-6 py-3 bg-[#06241B] text-[#FBF9F5] text-sm font-semibold hover:bg-[#00745A] transition-colors"
          >
            <User className="w-4 h-4" />
            <span>Read the Founder Story</span>
          </a>
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigateTo('home');
            }}
            className="inline-flex items-center gap-2 px-6 py-3 border border-stone-400 text-[#141918] text-sm font-semibold hover:border-[#00745A] hover:text-[#00745A] transition-colors"
          >
            <span>Return to FootBuzz</span>
            <ArrowRight className="w-4 h-4" />
          </a>
        </div>
      </div>
    </article>
  );
};
