/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz.in — Operated by John Christiano Rozario, Kolkata, India.
 * Privacy Policy (/privacy) and Terms of Service (/terms) pages.
 */

import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { FOUNDER_CONFIG } from '../../data/founder';

interface LegalPageProps {
  variant: 'privacy' | 'terms';
}

export const LegalPage: React.FC<LegalPageProps> = ({ variant }) => {
  const { navigateTo } = useApp();
  const isPrivacy = variant === 'privacy';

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
          <span className="text-slate-900 font-medium">{isPrivacy ? 'Privacy Policy' : 'Terms of Service'}</span>
        </nav>

        <header className="space-y-3">
          <p className="text-xs font-medium text-[#009270]">
            FootBuzz.in &middot; Last updated: 27 December 2026
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#009270]">
            {isPrivacy ? 'Privacy Policy' : 'Terms of Service'}
          </h1>
          <p className="text-sm text-slate-600">
            FootBuzz is operated by {FOUNDER_CONFIG.fullName}, Kolkata, India.
          </p>
        </header>

        {isPrivacy ? (
          <div className="space-y-7 text-[15px] leading-7 text-slate-700">
            <section className="space-y-2">
              <h2 className="text-xl font-semibold text-[#009270]">1. Information stored locally in your browser</h2>
              <p>
                FootBuzz works without requiring an account. Guest preferences — such as theme, preferred football category, timezone, saved matches, followed clubs, and reminder selections — are stored locally in your browser&apos;s storage so your settings persist on your device.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-xl font-semibold text-[#009270]">2. Optional account information</h2>
              <p>
                If you choose to sign in using Google Sign-In or email and password, Firebase Authentication manages your session. Cloud Firestore stores only the profile details you provide or save inside FootBuzz (display name, email address, favourite teams/competitions/players/matches, timezone, preferred category, notification preferences, and privacy consent toggles) under owner-only security rules.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-xl font-semibold text-[#009270]">3. Analytics</h2>
              <p className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
                [DELETE THIS SECTION if no analytics is used — confirm before launch. As of 27 December 2026, no analytics or tracking SDK (such as Google Analytics, Firebase Analytics, Plausible, or Vercel Analytics) is initialized in the FootBuzz application code.]
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-xl font-semibold text-[#009270]">4. Third-party services and data providers</h2>
              <p>
                Live scores, fixtures, football news, and optional video links are fetched from external providers acknowledged on the{' '}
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
                . Hosting and authentication infrastructure are provided by Vercel and Google Firebase. External sites and embedded media operate under their own privacy policies.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-xl font-semibold text-[#009270]">5. Your choices and account deletion</h2>
              <p>
                You can clear locally stored preferences anytime via your browser settings. Signed-in users can update their saved preferences or permanently delete their account and Firestore profile from Account Settings inside FootBuzz.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-xl font-semibold text-[#009270]">6. Privacy contact</h2>
              <p>
                For privacy questions, data requests, or deletion assistance, contact {FOUNDER_CONFIG.fullName} (Kolkata, India) at{' '}
                <a
                  href="mailto:johnrozario@footbuzz.in"
                  className="text-[#009270] underline decoration-[#009270]/40 underline-offset-4 hover:decoration-[#009270] font-medium break-all"
                >
                  johnrozario@footbuzz.in
                </a>{' '}
                or{' '}
                <a
                  href="mailto:johnchristianorozario@gmail.com"
                  className="text-[#009270] underline decoration-[#009270]/40 underline-offset-4 hover:decoration-[#009270] font-medium break-all"
                >
                  johnchristianorozario@gmail.com
                </a>
                .
              </p>
            </section>
          </div>
        ) : (
          <div className="space-y-7 text-[15px] leading-7 text-slate-700">
            <section className="space-y-2">
              <h2 className="text-xl font-semibold text-[#009270]">1. Acceptance of terms</h2>
              <p>
                By accessing or using FootBuzz (footbuzz.in), you agree to these Terms of Service. If you do not agree with these terms, please stop using the site.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-xl font-semibold text-[#009270]">2. Independent platform</h2>
              <p>
                FootBuzz is an independent football scores, fixtures, and news website operated by{' '}
                <a
                  href="/founder"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateTo('founder');
                  }}
                  className="text-[#009270] underline decoration-[#009270]/40 underline-offset-4 hover:decoration-[#009270] font-medium"
                >
                  {FOUNDER_CONFIG.fullName}
                </a>
                , Kolkata, India. FootBuzz is not officially affiliated with, sponsored by, or endorsed by any football league, federation, club, broadcaster, or third-party provider referenced on the site.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-xl font-semibold text-[#009270]">3. Informational football data</h2>
              <p>
                Match schedules, scores, lineups, standings, and news are provided for general informational purposes from external feeds. Upstream delays, omissions, or corrections may occur, and FootBuzz makes no guarantee that every feed item is error-free or real-time at all times.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-xl font-semibold text-[#009270]">4. Optional user accounts</h2>
              <p>
                Creating an account is optional. You are responsible for maintaining the confidentiality of your login credentials and for activity under your account. You may delete your account at any time from Account Settings.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-xl font-semibold text-[#009270]">5. Acceptable use</h2>
              <p>
                You agree not to misuse FootBuzz, interfere with its servers or APIs, attempt unauthorized access to user data or infrastructure, scrape the service excessively, or use the site for unlawful purposes.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-xl font-semibold text-[#009270]">6. Intellectual property and third-party marks</h2>
              <p>
                Club names, competition names, team crests, news headlines, and external trademarks remain the property of their respective owners. Original FootBuzz site design, branding, and software remain the property of {FOUNDER_CONFIG.fullName}.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-xl font-semibold text-[#009270]">7. Third-party links and external services</h2>
              <p>
                FootBuzz may link to external news articles, video sources, or referenced platforms. FootBuzz does not control and is not responsible for the content, availability, or policies of external websites.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-xl font-semibold text-[#009270]">8. Service availability and updates</h2>
              <p>
                As an actively maintained independent project, features, layouts, data coverage, and these terms may be updated, paused, or changed over time without prior notice. The &ldquo;Last updated&rdquo; date above reflects the most recent revision.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-xl font-semibold text-[#009270]">9. Limitation of liability</h2>
              <p>
                FootBuzz is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo; without warranties of any kind. To the fullest extent permitted by applicable law, the operator is not liable for indirect, incidental, or consequential damages arising from use of the site or reliance on displayed football data.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-xl font-semibold text-[#009270]">10. Governing law and contact</h2>
              <p>
                These terms are governed by the laws of India, with jurisdiction in Kolkata, West Bengal, India. For questions about these terms, email{' '}
                <a
                  href="mailto:johnrozario@footbuzz.in"
                  className="text-[#009270] underline decoration-[#009270]/40 underline-offset-4 hover:decoration-[#009270] font-medium break-all"
                >
                  johnrozario@footbuzz.in
                </a>{' '}
                or{' '}
                <a
                  href="mailto:johnchristianorozario@gmail.com"
                  className="text-[#009270] underline decoration-[#009270]/40 underline-offset-4 hover:decoration-[#009270] font-medium break-all"
                >
                  johnchristianorozario@gmail.com
                </a>
                .
              </p>
            </section>
          </div>
        )}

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
