/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz.in — Founded and developed by John Christiano Rozario (2026).
 * Technology & Acknowledgements page (/acknowledgements).
 */

import React from 'react';
import { ArrowRight, ArrowUpRight, ShieldCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ACKNOWLEDGEMENTS_LIST, ACKNOWLEDGEMENTS_META } from '../../data/founder';

export const AcknowledgementsPage: React.FC = () => {
  const { navigateTo } = useApp();

  return (
    <article
      className="bg-[#FBF9F5] text-[#1C1917] -mx-4 sm:-mx-6 lg:-mx-8 -mt-6 px-4 sm:px-6 lg:px-8 border-b border-stone-200"
      aria-labelledby="acknowledgements-heading"
    >
      <div className="max-w-5xl mx-auto py-12 sm:py-20 space-y-12">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="pb-4 border-b border-stone-200 flex items-center gap-2 text-xs font-mono text-stone-500">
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
          <span className="text-stone-900">Acknowledgements</span>
        </nav>

        {/* Header */}
        <header className="space-y-4 max-w-3xl">
          <p className="text-xs font-mono uppercase tracking-[0.2em] text-[#00745A] font-semibold">
            Technology &amp; Ecosystem
          </p>
          <h1
            id="acknowledgements-heading"
            className="text-4xl sm:text-5xl font-medium tracking-tight text-[#081521] leading-tight"
            style={{ fontFamily: "'Fraunces', Georgia, serif", textWrap: 'balance' }}
          >
            {ACKNOWLEDGEMENTS_META.heading}
          </h1>
          <p className="text-[17px] leading-[1.75] text-stone-700">
            {ACKNOWLEDGEMENTS_META.opening}
          </p>
          <p className="text-[15px] leading-[1.75] text-stone-600">
            {ACKNOWLEDGEMENTS_META.subOpening}
          </p>
        </header>

        {/* Verified Acknowledgements List */}
        <section aria-label="Acknowledged organizations and technologies">
          <div className="divide-y divide-stone-300 border-t border-b border-stone-300">
            {ACKNOWLEDGEMENTS_LIST.map((entry) => (
              <div
                key={entry.id}
                className="py-7 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8 items-start"
              >
                <div className="md:col-span-4 space-y-1">
                  <p className="text-xs font-mono text-[#00745A] font-semibold">
                    {entry.category}
                  </p>
                  <h2
                    className="text-2xl font-medium text-[#081521]"
                    style={{ fontFamily: "'Fraunces', Georgia, serif" }}
                  >
                    {entry.name}
                  </h2>
                  <a
                    href={entry.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-stone-600 hover:text-[#00745A] underline underline-offset-4 pt-1 transition-colors"
                  >
                    <span>Visit website</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                </div>

                <div className="md:col-span-8 space-y-2">
                  <p className="text-[15px] leading-[1.72] text-stone-700">
                    {entry.description}
                  </p>
                  <p className="text-xs font-mono text-stone-500">
                    {entry.verifiedNote}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Required Independent Disclaimer */}
        <section className="border border-stone-300 bg-[#F4F0E8] p-6 sm:p-8 flex items-start gap-4">
          <ShieldCheck className="w-5 h-5 text-[#00745A] shrink-0 mt-0.5" />
          <p className="text-sm sm:text-[15px] leading-relaxed text-stone-800 font-medium">
            {ACKNOWLEDGEMENTS_META.disclaimer}
          </p>
        </section>

        {/* Navigation Links */}
        <div className="flex flex-wrap items-center gap-4 pt-2">
          <a
            href="/founder"
            onClick={(e) => {
              e.preventDefault();
              navigateTo('founder');
            }}
            className="inline-flex items-center gap-2 px-6 py-3 bg-[#06241B] text-[#FBF9F5] text-sm font-semibold hover:bg-[#00745A] transition-colors"
          >
            <span>Read the Founder Story</span>
            <ArrowRight className="w-4 h-4" />
          </a>
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigateTo('home');
            }}
            className="inline-flex items-center gap-2 px-6 py-3 border border-stone-400 text-[#081521] text-sm font-semibold hover:border-[#00745A] hover:text-[#00745A] transition-colors"
          >
            <span>Explore FootBuzz</span>
          </a>
        </div>
      </div>
    </article>
  );
};
