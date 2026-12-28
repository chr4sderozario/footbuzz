/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * About page for FootBuzz.in.
 */

import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { FEATURED_PROJECT, FOUNDER_CONFIG } from '../../data/founder';

export const AboutPage: React.FC = () => {
  const { navigateTo } = useApp();

  return (
    <article className="py-10 sm:py-14">
      <div className="max-w-[720px] mx-auto space-y-8">
        <nav aria-label="Breadcrumb" className="pb-4 border-b border-slate-200 flex items-center gap-2 text-xs text-slate-500">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigateTo('home');
            }}
            className="hover:text-[#009270] transition-colors"
          >
            FootBuzz
          </a>
          <span aria-hidden="true">/</span>
          <span className="text-slate-900 font-medium">About</span>
        </nav>

        <header className="space-y-3">
          <p className="text-xs font-medium text-[#009270]">
            FootBuzz.in &middot; Updated 27 December 2026
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#009270]">
            About FootBuzz
          </h1>
          <p className="text-base leading-7 text-slate-700">
            {FEATURED_PROJECT.overview}
          </p>
        </header>

        <div className="space-y-7 text-[15px] leading-7 text-slate-700">
          <section className="space-y-2">
            <h2 className="text-xl font-semibold text-[#009270]">What FootBuzz covers</h2>
            <ul className="list-disc pl-5 space-y-1.5">
              {FEATURED_PROJECT.workingFeatures.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-xl font-semibold text-[#009270]">Independent operation</h2>
            <p>
              FootBuzz is operated by {FOUNDER_CONFIG.fullName}, Kolkata, India. It is an independent project started in {FOUNDER_CONFIG.foundedYear} and is not affiliated with, sponsored by, or endorsed by any football league, club, federation, or data provider referenced on the site.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-xl font-semibold text-[#009270]">Data sources and transparency</h2>
            <p>
              Live scores, fixtures, and football news are retrieved from external providers acknowledged on our{' '}
              <a
                href="/acknowledgements"
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo('acknowledgements');
                }}
                className="text-[#009270] underline decoration-[#009270]/40 underline-offset-4 hover:decoration-[#009270] font-medium"
              >
                Acknowledgements page
              </a>
              . Where data is unavailable from an upstream provider, FootBuzz avoids fabricating scores, lineups, or match statistics.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-xl font-semibold text-[#009270]">More information</h2>
            <div className="flex flex-wrap gap-x-6 gap-y-1">
              <a
                href="/founder"
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo('founder');
                }}
                className="inline-flex items-center min-h-[44px] text-[#009270] underline decoration-[#009270]/40 underline-offset-4 hover:decoration-[#009270] font-medium"
              >
                About the Founder
              </a>
              <a
                href="/contact"
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo('contact');
                }}
                className="inline-flex items-center min-h-[44px] text-[#009270] underline decoration-[#009270]/40 underline-offset-4 hover:decoration-[#009270] font-medium"
              >
                Contact
              </a>
              <a
                href="/privacy"
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo('privacy');
                }}
                className="inline-flex items-center min-h-[44px] text-[#009270] underline decoration-[#009270]/40 underline-offset-4 hover:decoration-[#009270] font-medium"
              >
                Privacy Policy
              </a>
              <a
                href="/terms"
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo('terms');
                }}
                className="inline-flex items-center min-h-[44px] text-[#009270] underline decoration-[#009270]/40 underline-offset-4 hover:decoration-[#009270] font-medium"
              >
                Terms of Service
              </a>
            </div>
          </section>
        </div>

        <div className="pt-2">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigateTo('home');
            }}
            className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-[#009270] text-white text-sm font-semibold hover:bg-[#007a5e] transition-colors"
          >
            <span>Return to FootBuzz</span>
            <ArrowRight className="w-4 h-4" />
          </a>
        </div>
      </div>
    </article>
  );
};
