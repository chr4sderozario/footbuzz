/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz.in — Founded and developed by John Christiano Rozario (2026).
 * Clean Privacy Policy and Terms of Service pages.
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
    <article className="bg-[#FBF9F5] text-[#1C1917] -mx-4 sm:-mx-6 lg:-mx-8 -mt-6 px-4 sm:px-6 lg:px-8 border-b border-stone-200">
      <div className="max-w-3xl mx-auto py-14 sm:py-20 space-y-10">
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
          <span className="text-stone-900">{isPrivacy ? 'Privacy Policy' : 'Terms of Service'}</span>
        </nav>

        <header className="space-y-3">
          <p className="text-xs font-mono text-[#00745A] font-semibold">
            FootBuzz.in &middot; Updated 2026
          </p>
          <h1
            className="text-4xl font-medium text-[#081521]"
            style={{ fontFamily: "'Fraunces', Georgia, serif" }}
          >
            {isPrivacy ? 'Privacy Policy' : 'Terms of Service'}
          </h1>
        </header>

        {isPrivacy ? (
          <div className="space-y-6 text-[15px] leading-[1.78] text-stone-700">
            <section className="space-y-2">
              <h2 className="text-lg font-semibold text-[#081521]">1. Local preferences &amp; browsing</h2>
              <p>
                FootBuzz stores guest viewing preferences (such as theme, preferred football category, timezone and locally saved clubs or matches) directly in your browser&apos;s local storage so the site works smoothly without requiring an account.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="text-lg font-semibold text-[#081521]">2. Optional authenticated accounts</h2>
              <p>
                If you choose to sign in, Firebase Authentication manages your session securely and Cloud Firestore stores only your chosen profile display name, email address, saved football preferences, notification toggles and privacy consent settings under owner-only security rules.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="text-lg font-semibold text-[#081521]">3. Advertising &amp; analytics choices</h2>
              <p>
                Live commercial advertising is disabled by default. Signed-in users can review and update consent preferences anytime from Settings inside their FootBuzz account.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="text-lg font-semibold text-[#081521]">4. Third-party services</h2>
              <p>
                Match scores, news and embedded media links are retrieved from external providers acknowledged on our{' '}
                <a
                  href="/acknowledgements"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateTo('acknowledgements');
                  }}
                  className="underline decoration-[#00745A]/60 underline-offset-4 hover:text-[#00745A] font-medium"
                >
                  Acknowledgements page
                </a>
                . Those services operate under their own privacy policies.
              </p>
            </section>
          </div>
        ) : (
          <div className="space-y-6 text-[15px] leading-[1.78] text-stone-700">
            <section className="space-y-2">
              <h2 className="text-lg font-semibold text-[#081521]">1. Independent platform</h2>
              <p>
                FootBuzz.in is an independent football information platform founded and developed by{' '}
                <a
                  href="/founder"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateTo('founder');
                  }}
                  className="underline decoration-[#00745A]/60 underline-offset-4 hover:text-[#00745A] font-medium"
                >
                  {FOUNDER_CONFIG.fullName}
                </a>
                . It is not officially affiliated with or endorsed by any football league, club or third-party provider referenced on the site.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="text-lg font-semibold text-[#081521]">2. Football data &amp; accuracy</h2>
              <p>
                Fixtures, live scores and news are provided for informational and fan-discovery purposes from third-party feeds. While FootBuzz aims to classify and display information accurately, data delays or upstream errors can occur.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="text-lg font-semibold text-[#081521]">3. Acceptable use &amp; accounts</h2>
              <p>
                Please use FootBuzz responsibly and do not attempt to disrupt services, bypass security rules or misuse user accounts. You can delete your optional account data anytime from Account Settings.
              </p>
            </section>
            <section className="space-y-2">
              <h2 className="text-lg font-semibold text-[#081521]">4. Ongoing updates</h2>
              <p>
                As an actively evolving independent project, features and these terms may be updated as FootBuzz grows.
              </p>
            </section>
          </div>
        )}

        <div className="pt-4">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigateTo('home');
            }}
            className="inline-flex items-center gap-2 px-6 py-3 bg-[#06241B] text-[#FBF9F5] text-sm font-semibold hover:bg-[#00745A] transition-colors"
          >
            <span>Return to FootBuzz</span>
            <ArrowRight className="w-4 h-4" />
          </a>
        </div>
      </div>
    </article>
  );
};
