/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * SEO metadata and connected Schema.org JSON-LD graph builders for FootBuzz.in.
 * Pure TypeScript module (safe in both browser client and Node/Express server).
 */

import { FOUNDER_CONFIG } from '../data/founder';

export const HOME_SEO = {
  title: 'FootBuzz — Everything Football. One Place.',
  description:
    'FootBuzz — Everything Football. One Place. Live scores, fixtures, tactical analytics, historic time machine, and football discovery.',
  canonical: 'https://www.footbuzz.in/',
  ogType: 'website',
  image: 'https://www.footbuzz.in/favicon.png',
} as const;

export const FOUNDER_SEO = {
  title: 'John Christiano Rozario — Founder, AI Power User & Developer of FootBuzz',
  description:
    'Discover John Christiano Rozario, the founder and independent developer of FootBuzz.in, exploring artificial intelligence, entrepreneurship, technology and digital product development.',
  canonical: 'https://www.footbuzz.in/founder',
  ogType: 'profile',
  image: 'https://www.footbuzz.in/favicon.png',
} as const;

export const ACKNOWLEDGEMENTS_SEO = {
  title: 'The Technology Behind FootBuzz — Acknowledgements',
  description:
    'Recognizing the platforms, data sources, developer ecosystems and open-source technologies that help power FootBuzz.in.',
  canonical: 'https://www.footbuzz.in/acknowledgements',
  ogType: 'website',
  image: 'https://www.footbuzz.in/favicon.png',
} as const;

export const CONTACT_SEO = {
  title: 'Contact — FootBuzz',
  description:
    'Contact FootBuzz and operator John Christiano Rozario in Kolkata, India for feedback, data corrections, or privacy requests.',
  canonical: 'https://www.footbuzz.in/contact',
  ogType: 'website',
  image: 'https://www.footbuzz.in/favicon.png',
} as const;

export const PRIVACY_SEO = {
  title: 'Privacy Policy — FootBuzz',
  description:
    'How FootBuzz handles local browser preferences, optional Firebase accounts, third-party football feeds, and user privacy requests.',
  canonical: 'https://www.footbuzz.in/privacy',
  ogType: 'website',
  image: 'https://www.footbuzz.in/favicon.png',
} as const;

export const TERMS_SEO = {
  title: 'Terms of Service — FootBuzz',
  description:
    'Terms of service governing use of FootBuzz, an independent football scores, fixtures, and news website operated from Kolkata, India.',
  canonical: 'https://www.footbuzz.in/terms',
  ogType: 'website',
  image: 'https://www.footbuzz.in/favicon.png',
} as const;

export const ABOUT_SEO = {
  title: 'About FootBuzz — Independent Football Scores & Fixtures',
  description:
    'Learn what FootBuzz is, how live football scores and competitions are organized, and who operates the site in Kolkata, India.',
  canonical: 'https://www.footbuzz.in/about',
  ogType: 'website',
  image: 'https://www.footbuzz.in/favicon.png',
} as const;

export const SCHEMA_IDS = {
  organization: 'https://www.footbuzz.in/#organization',
  website: 'https://www.footbuzz.in/#website',
  person: 'https://www.footbuzz.in/founder#person',
  profilePage: 'https://www.footbuzz.in/founder#webpage',
  breadcrumb: 'https://www.footbuzz.in/founder#breadcrumb',
  ackPage: 'https://www.footbuzz.in/acknowledgements#webpage',
  ackBreadcrumb: 'https://www.footbuzz.in/acknowledgements#breadcrumb',
} as const;

/**
 * Connected Schema.org JSON-LD @graph for /founder:
 * Person, Organization, WebSite, ProfilePage, BreadcrumbList.
 * `sameAs` is strictly gated by `FOUNDER_CONFIG.linkedin.enabled`.
 */
export function buildFounderJsonLdGraph() {
  const sameAs: string[] = [];
  if (FOUNDER_CONFIG.linkedin.enabled && FOUNDER_CONFIG.linkedin.url) {
    sameAs.push(FOUNDER_CONFIG.linkedin.url);
  }

  const personEntity: Record<string, unknown> = {
    '@type': 'Person',
    '@id': SCHEMA_IDS.person,
    name: FOUNDER_CONFIG.fullName,
    url: FOUNDER_CONFIG.founderPageUrl,
    jobTitle: FOUNDER_CONFIG.role,
    nationality: {
      '@type': 'Country',
      name: FOUNDER_CONFIG.country,
    },
    worksFor: {
      '@id': SCHEMA_IDS.organization,
    },
    knowsAbout: [
      'Artificial intelligence',
      'Web development',
      'Entrepreneurship',
      'Digital product development',
      'Business strategy',
      'Commerce and finance',
      'Football',
      'Creative technology',
    ],
  };

  if (sameAs.length > 0) {
    personEntity.sameAs = sameAs;
  }

  const organizationEntity: Record<string, unknown> = {
    '@type': 'Organization',
    '@id': SCHEMA_IDS.organization,
    name: FOUNDER_CONFIG.organizationName,
    url: FOUNDER_CONFIG.siteUrl,
    logo: {
      '@type': 'ImageObject',
      url: FOUNDER_CONFIG.logoUrl,
    },
    foundingDate: String(FOUNDER_CONFIG.foundedYear),
    founder: {
      '@id': SCHEMA_IDS.person,
    },
  };

  const websiteEntity: Record<string, unknown> = {
    '@type': 'WebSite',
    '@id': SCHEMA_IDS.website,
    name: FOUNDER_CONFIG.organizationName,
    url: `${FOUNDER_CONFIG.siteUrl}/`,
    publisher: {
      '@id': SCHEMA_IDS.organization,
    },
  };

  const profilePageEntity: Record<string, unknown> = {
    '@type': 'ProfilePage',
    '@id': SCHEMA_IDS.profilePage,
    url: FOUNDER_CONFIG.founderPageUrl,
    name: FOUNDER_SEO.title,
    description: FOUNDER_SEO.description,
    inLanguage: 'en',
    isPartOf: {
      '@id': SCHEMA_IDS.website,
    },
    mainEntity: {
      '@id': SCHEMA_IDS.person,
    },
    about: {
      '@id': SCHEMA_IDS.person,
    },
    breadcrumb: {
      '@id': SCHEMA_IDS.breadcrumb,
    },
  };

  const breadcrumbEntity: Record<string, unknown> = {
    '@type': 'BreadcrumbList',
    '@id': SCHEMA_IDS.breadcrumb,
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'FootBuzz',
        item: `${FOUNDER_CONFIG.siteUrl}/`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: FOUNDER_CONFIG.fullName,
        item: FOUNDER_CONFIG.founderPageUrl,
      },
    ],
  };

  return {
    '@context': 'https://schema.org',
    '@graph': [
      personEntity,
      organizationEntity,
      websiteEntity,
      profilePageEntity,
      breadcrumbEntity,
    ],
  };
}

/**
 * Connected Schema.org JSON-LD @graph for /acknowledgements.
 */
export function buildAcknowledgementsJsonLdGraph() {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': SCHEMA_IDS.organization,
        name: FOUNDER_CONFIG.organizationName,
        url: FOUNDER_CONFIG.siteUrl,
        logo: {
          '@type': 'ImageObject',
          url: FOUNDER_CONFIG.logoUrl,
        },
        foundingDate: String(FOUNDER_CONFIG.foundedYear),
        founder: {
          '@type': 'Person',
          '@id': SCHEMA_IDS.person,
          name: FOUNDER_CONFIG.fullName,
          url: FOUNDER_CONFIG.founderPageUrl,
        },
      },
      {
        '@type': 'WebSite',
        '@id': SCHEMA_IDS.website,
        name: FOUNDER_CONFIG.organizationName,
        url: `${FOUNDER_CONFIG.siteUrl}/`,
        publisher: {
          '@id': SCHEMA_IDS.organization,
        },
      },
      {
        '@type': 'WebPage',
        '@id': SCHEMA_IDS.ackPage,
        url: FOUNDER_CONFIG.acknowledgementsPageUrl,
        name: ACKNOWLEDGEMENTS_SEO.title,
        description: ACKNOWLEDGEMENTS_SEO.description,
        inLanguage: 'en',
        isPartOf: {
          '@id': SCHEMA_IDS.website,
        },
        publisher: {
          '@id': SCHEMA_IDS.organization,
        },
        breadcrumb: {
          '@id': SCHEMA_IDS.ackBreadcrumb,
        },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': SCHEMA_IDS.ackBreadcrumb,
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'FootBuzz',
            item: `${FOUNDER_CONFIG.siteUrl}/`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Acknowledgements',
            item: FOUNDER_CONFIG.acknowledgementsPageUrl,
          },
        ],
      },
    ],
  };
}

/**
 * Updates document <head> tags during client-side route transitions.
 */
export function applyClientSeo(meta: {
  title: string;
  description: string;
  canonical: string;
  ogType: string;
  image: string;
}) {
  if (typeof document === 'undefined') return;

  document.title = meta.title;

  const setMeta = (selector: string, attr: 'content' | 'href', value: string, create?: () => HTMLElement) => {
    let el = document.querySelector(selector) as HTMLElement | null;
    if (!el && create) {
      el = create();
      document.head.appendChild(el);
    }
    if (el) {
      el.setAttribute(attr, value);
    }
  };

  setMeta('meta[name="description"]', 'content', meta.description, () => {
    const m = document.createElement('meta');
    m.name = 'description';
    return m;
  });

  setMeta('link[rel="canonical"]', 'href', meta.canonical, () => {
    const l = document.createElement('link');
    l.rel = 'canonical';
    return l;
  });

  setMeta('meta[property="og:type"]', 'content', meta.ogType);
  setMeta('meta[property="og:url"]', 'content', meta.canonical);
  setMeta('meta[property="og:title"]', 'content', meta.title);
  setMeta('meta[property="og:description"]', 'content', meta.description);
  setMeta('meta[property="og:image"]', 'content', meta.image);

  setMeta('meta[name="twitter:url"]', 'content', meta.canonical);
  setMeta('meta[name="twitter:title"]', 'content', meta.title);
  setMeta('meta[name="twitter:description"]', 'content', meta.description);
  setMeta('meta[name="twitter:image"]', 'content', meta.image);
}

/**
 * Injects or swaps dynamic JSON-LD structured data during client-side route transitions.
 */
export function syncFounderJsonLd(enabled: boolean, mode: 'founder' | 'acknowledgements' | 'none' = 'founder') {
  if (typeof document === 'undefined') return;
  const scriptId = 'footbuzz-dynamic-jsonld';
  const existing = document.getElementById(scriptId);
  const resolvedMode = enabled ? mode : 'none';

  if (resolvedMode === 'none') {
    if (existing) existing.remove();
    return;
  }

  // Avoid duplicating static HTML JSON-LD shipped on dedicated entry routes
  if (resolvedMode === 'founder' && document.getElementById('footbuzz-founder-static-jsonld')) {
    if (existing) existing.remove();
    return;
  }
  if (resolvedMode === 'acknowledgements' && document.getElementById('footbuzz-ack-static-jsonld')) {
    if (existing) existing.remove();
    return;
  }

  const graph = resolvedMode === 'founder' ? buildFounderJsonLdGraph() : buildAcknowledgementsJsonLdGraph();
  const payload = JSON.stringify(graph);

  if (existing) {
    existing.textContent = payload;
  } else {
    const script = document.createElement('script');
    script.id = scriptId;
    script.type = 'application/ld+json';
    script.textContent = payload;
    document.head.appendChild(script);
  }
}
