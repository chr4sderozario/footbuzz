/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz.in — Operated by John Christiano Rozario, Kolkata, India.
 * Compact, professional global footer consistent across all pages.
 */

import React from 'react';
import { useApp } from '../../context/AppContext';
import { FOUNDER_CONFIG } from '../../data/founder';

export const Footer: React.FC = () => {
  const { navigateTo } = useApp();

  const footerLinks = [
    { label: 'About', href: '/about', tab: 'about' as const },
    { label: 'Privacy', href: '/privacy', tab: 'privacy' as const },
    { label: 'Terms', href: '/terms', tab: 'terms' as const },
    { label: 'Contact', href: '/contact', tab: 'contact' as const },
    { label: 'Report an Issue', href: '/contact#report-issue', tab: 'contact' as const },
    { label: 'About the Founder', href: '/founder', tab: 'founder' as const },
    { label: 'Acknowledgements', href: '/acknowledgements', tab: 'acknowledgements' as const },
  ];

  return (
    <footer className="bg-[#081521] text-slate-300 border-t border-slate-800 mt-12 py-10 pb-24 md:pb-10 text-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-slate-800">
          <div className="space-y-1.5 max-w-sm">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigateTo('home');
              }}
              className="font-display text-lg font-bold tracking-tight text-white hover:text-emerald-300 transition-colors inline-flex items-center min-h-[44px] md:min-h-0"
            >
              Foot<span className="text-emerald-400">Buzz</span>
              <span className="ml-2 text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                Beta 1.0
              </span>
            </a>
            <p className="text-xs text-slate-400 leading-relaxed">
              Everything Football. One Place. Live scores, fixtures, leagues and match discovery.
            </p>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center gap-x-6 gap-y-1 md:gap-y-2.5 text-xs font-medium text-slate-300"
          >
            {footerLinks.map((link) => (
              <a
                key={link.label}
                href={link.href}
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo(link.tab);
                }}
                className="inline-flex items-center min-h-[44px] md:min-h-0 hover:text-emerald-400 transition-colors whitespace-nowrap"
              >
                {link.label}
              </a>
            ))}
          </nav>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-400">
          <p>
            FootBuzz is operated by{' '}
            <a
              href="/founder"
              onClick={(e) => {
                e.preventDefault();
                navigateTo('founder');
              }}
              className="font-semibold text-slate-200 hover:text-emerald-300 underline decoration-emerald-400/40 underline-offset-4 transition-colors"
            >
              {FOUNDER_CONFIG.fullName}
            </a>
            , Kolkata, India.
          </p>

          <p className="text-slate-400">&copy; 2026 FootBuzz &middot; Public Beta 1.0</p>
        </div>
      </div>
    </footer>
  );
};
