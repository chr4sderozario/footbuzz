/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Contact page for FootBuzz.in.
 */

import React from 'react';
import { ArrowRight, Mail } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { FOUNDER_CONFIG } from '../../data/founder';

export const ContactPage: React.FC = () => {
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
          <span className="text-slate-900 font-medium">Contact</span>
        </nav>

        <header className="space-y-3">
          <p className="text-xs font-medium text-[#009270]">
            FootBuzz.in &middot; Updated 27 December 2026
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#009270]">
            Contact FootBuzz
          </h1>
          <p className="text-base leading-7 text-slate-700">
            FootBuzz is operated by {FOUNDER_CONFIG.fullName}, Kolkata, India. Use either email address below for feedback, data corrections, privacy requests, or general enquiries.
          </p>
        </header>

        <div className="space-y-7 text-[15px] leading-7 text-slate-700">
          <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
            <h2 className="text-xl font-semibold text-[#009270]">Email</h2>
            <div className="flex flex-col gap-1">
              <a
                href="mailto:johnrozario@footbuzz.in"
                className="inline-flex items-center gap-2.5 min-h-[44px] text-[#009270] underline decoration-[#009270]/40 underline-offset-4 hover:decoration-[#009270] font-medium break-all"
              >
                <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>johnrozario@footbuzz.in</span>
              </a>
              <a
                href="mailto:johnchristianorozario@gmail.com"
                className="inline-flex items-center gap-2.5 min-h-[44px] text-[#009270] underline decoration-[#009270]/40 underline-offset-4 hover:decoration-[#009270] font-medium break-all"
              >
                <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>johnchristianorozario@gmail.com</span>
              </a>
            </div>
          </section>

          <section className="space-y-2">
            <h2 className="text-xl font-semibold text-[#009270]">What to include in your message</h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>For fixture or score issues: the teams, competition name, match date, and page URL.</li>
              <li>For bug reports: your device, browser, and a short description of what happened.</li>
              <li>For privacy or account requests: the email associated with your FootBuzz account.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-xl font-semibold text-[#009270]">Related pages</h2>
            <div className="flex flex-wrap gap-x-6 gap-y-1">
              <a
                href="/about"
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo('about');
                }}
                className="inline-flex items-center min-h-[44px] text-[#009270] underline decoration-[#009270]/40 underline-offset-4 hover:decoration-[#009270] font-medium"
              >
                About FootBuzz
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
