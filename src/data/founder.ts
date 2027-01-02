/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz.in — Founded and developed by John Christiano Rozario (2026).
 *
 * Centralized verified configuration and editorial content for:
 * - /founder (John Christiano Rozario — Founder, AI Power User & Developer of FootBuzz)
 * - /acknowledgements (The Technology Behind FootBuzz)
 *
 * IMPORTANT:
 * - Only verified, honest public facts are included.
 * - No fabricated degrees, awards, revenue, valuations, or visitor statistics.
 * - No private personal details (birth date, school, residential address, private email/phone).
 * - Do not name individual conversational AI products or specific AI development interfaces.
 */

export const FOUNDER_CONFIG = {
  fullName: 'John Christiano Rozario',
  role: 'Founder & Developer of FootBuzz',
  secondaryRole: 'AI Power User · Independent Developer · Aspiring Entrepreneur',
  country: 'India',
  foundedYear: 2026,
  organizationName: 'FootBuzz',
  siteUrl: 'https://www.footbuzz.in',
  founderPageUrl: 'https://www.footbuzz.in/founder',
  acknowledgementsPageUrl: 'https://www.footbuzz.in/acknowledgements',
  logoUrl: 'https://www.footbuzz.in/favicon.png',
  contactPath: '/contact',
  /**
   * LinkedIn profile configuration.
   * Keep `enabled: false` until the founder meets LinkedIn's eligibility requirements.
   * When `false`, the public button and Schema.org `sameAs` entry remain disabled.
   */
  linkedin: {
    url: 'https://www.linkedin.com/in/johnchristianorozario/',
    enabled: false,
  },
} as const;

export const FOUNDER_HERO = {
  eyebrow: 'John Christiano Rozario',
  subtitle: 'Founder. Developer. AI Power User.',
  supportingHeadline: 'Turning midnight ideas into real digital experiences.',
  supportingDescription:
    'John Christiano Rozario is the independent founder and developer behind FootBuzz.in, combining a passion for football, technology, entrepreneurship and artificial intelligence to transform ideas into functional digital products.',
  primaryCta: 'Explore FootBuzz',
  secondaryCta: 'Read My Story',
  linkedinCta: 'Connect on LinkedIn',
} as const;

export const FOUNDER_ORIGIN = {
  heading: 'It All Started at 3 AM.',
  paragraphs: [
    "FootBuzz didn't begin in a corporate office, a startup accelerator or a boardroom.",
    'It began in a bedroom.',
    'At approximately 3 AM in 2026, John Christiano Rozario started experimenting with a simple idea: combining his enthusiasm for football with his growing interest in artificial intelligence and website development.',
    'What began as a personal experiment gradually evolved into a functioning digital football platform.',
    'The journey involved countless design decisions, technical problems, experiments, revisions and moments of learning.',
    'By combining human creativity with modern AI-assisted development tools, John transformed an idea into FootBuzz.in — an independent website built around football information and digital experiences.',
    'The project represents more than a website. It represents curiosity, initiative and the process of turning an ambition into something tangible.',
  ],
} as const;

export const ABOUT_JOHN = {
  heading: 'Building at the intersection of technology, business and sport.',
  lead:
    'John Christiano Rozario is an ambitious student developer from India drawn to how artificial intelligence, web technology, commerce and entrepreneurship come together to turn ideas into working digital products.',
  paragraphs: [
    'His interests go well beyond writing code. Alongside building interfaces and experimenting with modern software tools, he actively studies how digital products are planned, positioned, refined and improved for real people.',
    'As an AI Power User, John treats artificial intelligence as part of a broader creative and technical workflow — pairing research, clear product direction and hands-on testing with steady curiosity.',
    'Looking ahead, his long-term ambition is to keep exploring opportunities in technology, business and entrepreneurship. Every project today is a step toward learning how durable products are built from first principles.',
  ],
  approaches: [
    {
      number: '01',
      title: 'Creative thinking',
      note: 'Framing ordinary problems from fresh angles before reaching for tools.',
    },
    {
      number: '02',
      title: 'Product design',
      note: 'Balancing visual calm, clear hierarchy and everyday usefulness.',
    },
    {
      number: '03',
      title: 'AI-assisted workflows',
      note: 'Using modern AI tools to research, prototype and iterate thoughtfully.',
    },
    {
      number: '04',
      title: 'Problem-solving',
      note: 'Breaking technical bugs and layout puzzles down until they make sense.',
    },
    {
      number: '05',
      title: 'Business strategy',
      note: 'Thinking about audience value, sustainability and product positioning.',
    },
    {
      number: '06',
      title: 'Iterative experimentation',
      note: 'Shipping small changes, observing what breaks and sharpening the next draft.',
    },
    {
      number: '07',
      title: 'Continuous learning',
      note: 'Treating every late-night build as a chance to understand something new.',
    },
  ],
} as const;

export interface LifecycleStage {
  step: string;
  label: string;
  note: string;
}

export const AI_PHILOSOPHY = {
  heading: 'Artificial Intelligence Is a Tool. Creativity Is the Direction.',
  paragraphs: [
    'As an AI Power User, John uses artificial intelligence as one instrument inside a wider creative and technical process — never as a substitute for judgment, taste or responsibility.',
    'AI-assisted development helps accelerate exploration, scaffolding and iteration, while product direction, testing decisions, honest scope and continuous improvement remain human choices. That balance lets an independent student developer turn concepts into functioning web experiences transparently.',
  ],
  lifecycle: [
    { step: '01', label: 'Idea generation', note: 'Spotting a football experience worth building.' },
    { step: '02', label: 'Research', note: 'Understanding fans, data sources and constraints.' },
    { step: '03', label: 'Product planning', note: 'Defining pages, flows and realistic scope.' },
    { step: '04', label: 'Creative direction', note: 'Setting typography, contrast and brand character.' },
    { step: '05', label: 'AI-assisted development', note: 'Accelerating prototypes and implementation.' },
    { step: '06', label: 'Debugging and testing', note: 'Checking real layouts, auth states and API feeds.' },
    { step: '07', label: 'Deployment', note: 'Publishing updates to the live web.' },
    { step: '08', label: 'Continuous improvement', note: 'Refining clarity, reliability and features over time.' },
  ] as readonly LifecycleStage[],
} as const;

export interface SkillInterestItem {
  id: string;
  title: string;
  description: string;
  focus: string;
}

export const SKILLS_AND_INTERESTS: readonly SkillInterestItem[] = [
  {
    id: 'ai',
    title: 'Artificial Intelligence',
    description:
      'Exploring modern AI tools, workflows and applications for research, creativity and digital product development.',
    focus: 'Applied AI Power User workflows',
  },
  {
    id: 'web',
    title: 'Web Development',
    description:
      'Developing and continuously improving functional web experiences.',
    focus: 'Responsive interfaces & full-stack experimentation',
  },
  {
    id: 'entrepreneurship',
    title: 'Entrepreneurship',
    description:
      'Exploring business models, customer value, digital services and commercial opportunities.',
    focus: 'Long-term product & venture curiosity',
  },
  {
    id: 'design',
    title: 'Product Design',
    description:
      'Creating interfaces that balance visual quality, usefulness and accessibility.',
    focus: 'Editorial clarity & practical usability',
  },
  {
    id: 'football',
    title: 'Football',
    description:
      'A longstanding interest that inspired the creation of FootBuzz.',
    focus: 'Matches, competitions, history & storytelling',
  },
  {
    id: 'commerce',
    title: 'Commerce & Finance',
    description:
      'Developing an understanding of business fundamentals, economics and financial concepts.',
    focus: 'Foundational business & economic thinking',
  },
] as const;

export interface TimelineEntry {
  year: string;
  title: string;
  description: string;
  isFuture: boolean;
  statusLabel: string;
}

export const PROJECT_TIMELINE: readonly TimelineEntry[] = [
  {
    year: '2026',
    title: 'The Beginning',
    description: 'FootBuzz begins as a personal, late-night development project.',
    isFuture: false,
    statusLabel: 'Milestone',
  },
  {
    year: '2026',
    title: 'Building the Product',
    description:
      'Design experiments, technical development and football-data integrations shape the website.',
    isFuture: false,
    statusLabel: 'Milestone',
  },
  {
    year: '2026',
    title: 'Going Live',
    description: 'FootBuzz becomes a publicly accessible football platform.',
    isFuture: false,
    statusLabel: 'Milestone',
  },
  {
    year: '2026',
    title: 'Continuous Improvement',
    description:
      'The platform evolves through new features, user-interface improvements and ongoing experimentation.',
    isFuture: false,
    statusLabel: 'Ongoing',
  },
  {
    year: '2027',
    title: 'The Next Chapter',
    description:
      'Future plans may include improved football statistics, personalization, accessibility and stronger technical infrastructure.',
    isFuture: true,
    statusLabel: 'Future ambition',
  },
] as const;

export const FEATURED_PROJECT = {
  name: 'FootBuzz.in',
  subtitle: 'Independent Football Information Platform',
  overview:
    'FootBuzz brings live football scores, fixture schedules, league hubs, match centres, search, editorial news and account-synced preferences into a single responsive web platform.',
  developmentApproach:
    'Built iteratively through creative direction, structured product planning, AI-assisted development workflows, real API integrations and repeated UI/UX refinements across desktop and mobile.',
  workingFeatures: [
    'Live scores, upcoming fixtures and competition hubs across men’s, women’s and youth football',
    'Match centres with real-time summaries, lineups and goalscorer details where provided by feeds',
    'Authenticated user accounts with synced favourite teams, saved matches and timezone settings',
    'Football history archive, global search, news feed and Progressive Web App install support',
  ],
  technicalChallenges: [
    'Accurately classifying competitions without guessing when provider metadata is ambiguous',
    'Maintaining resilient live-score loading, graceful fallbacks and fast mobile navigation',
    'Aligning authentication session persistence with strict Firestore security rules',
    'Balancing editorial storytelling pages with crawlable HTML and structured data',
  ],
  futurePlans: [
    'Deeper verified football statistics and competition coverage',
    'Improved accessibility, keyboard navigation and performance tuning',
    'Stronger cloud infrastructure and expanded personalization options',
  ],
} as const;

export interface FounderFaq {
  question: string;
  answer: string;
}

export const FOUNDER_FAQS: readonly FounderFaq[] = [
  {
    question: 'Who is John Christiano Rozario?',
    answer:
      'John Christiano Rozario is the founder and independent developer of FootBuzz.in, based in India. As an AI Power User and aspiring entrepreneur, he explores artificial intelligence, web development, product design, football, and commerce.',
  },
  {
    question: 'When and how did FootBuzz begin?',
    answer:
      'FootBuzz started in 2026 as a personal bedroom project at approximately 3 AM, combining an interest in football with curiosity about web development and AI-assisted workflows.',
  },
  {
    question: 'What does AI Power User mean in this project?',
    answer:
      'It reflects an approach that integrates artificial intelligence thoughtfully into research, planning, prototyping, development and iteration — while keeping creative direction, testing and responsibility with the founder.',
  },
  {
    question: 'Is FootBuzz backed by a company or official sponsors?',
    answer:
      'No. FootBuzz is an independently developed project. Any technologies or providers referenced on the acknowledgements page remain independent third parties.',
  },
] as const;

export interface AcknowledgementEntry {
  id: string;
  name: string;
  category: string;
  description: string;
  url: string;
  verifiedNote: string;
}

export const ACKNOWLEDGEMENTS_META = {
  heading: 'The Technology Behind FootBuzz',
  opening:
    'FootBuzz is an independently developed project made possible through modern technology, developer resources, public documentation and the broader software development ecosystem.',
  subOpening:
    'This page recognizes the organizations, services and communities whose technologies have genuinely contributed to its development.',
  disclaimer:
    'FootBuzz is an independent project. Acknowledged organizations remain independent third parties, and their inclusion does not imply sponsorship, endorsement or affiliation.',
} as const;

export const ACKNOWLEDGEMENTS_LIST: readonly AcknowledgementEntry[] = [
  {
    id: 'vercel',
    name: 'Vercel',
    category: 'Deployment & Hosting',
    description:
      'Recognized for contributions to modern web deployment, serverless routing configuration, development infrastructure and application hosting workflows used by FootBuzz.',
    url: 'https://vercel.com',
    verifiedNote: 'Verified via vercel.json routing and @vercel/node configuration.',
  },
  {
    id: 'google',
    name: 'Google',
    category: 'Web Platform, Fonts & Ecosystem',
    description:
      'Recognized for web platform standards, Google Fonts typography, YouTube Data API developer tooling, documentation and contributions to the wider artificial intelligence ecosystem.',
    url: 'https://developers.google.com',
    verifiedNote: 'Verified via Google Fonts loading and YouTube Data API v3 service integration.',
  },
  {
    id: 'firebase',
    name: 'Firebase',
    category: 'Authentication & Database',
    description:
      'Provides client authentication and Cloud Firestore persistence so signed-in FootBuzz users can sync favourite teams, saved matches and viewing preferences across sessions.',
    url: 'https://firebase.google.com',
    verifiedNote: 'Verified via Firebase SDK initialization, Auth session handling and Firestore rules.',
  },
  {
    id: 'openai',
    name: 'OpenAI',
    category: 'Artificial Intelligence Ecosystem',
    description:
      'Recognized for contributions to artificial intelligence research, developer productivity and broader AI-assisted innovation shaping modern software workflows.',
    url: 'https://openai.com',
    verifiedNote: 'Acknowledged for wider AI research and ecosystem contributions.',
  },
  {
    id: 'football-data',
    name: 'Football-Data.org',
    category: 'Football Data Provider',
    description:
      'Recognized for providing structured football fixture data via the optional v4 matches API integration when configured in the FootBuzz environment.',
    url: 'https://www.football-data.org',
    verifiedNote: 'Verified optional integration in server fixture handling (FOOTBALL_DATA_API_KEY).',
  },
  {
    id: 'espn',
    name: 'ESPN',
    category: 'Live Football & News Feeds',
    description:
      'Recognized for publicly accessible soccer scoreboard, match summary, schedule, search and news endpoints used to display live football data inside FootBuzz.',
    url: 'https://www.espn.com/soccer/',
    verifiedNote: 'Verified active endpoints in FootBuzz server scoreboard and news services.',
  },
  {
    id: 'google-search',
    name: 'Google Search',
    category: 'Discoverability & Indexing',
    description:
      'Recognized for search infrastructure, structured data specifications and webmaster resources that support accurate site discoverability and indexing.',
    url: 'https://developers.google.com/search',
    verifiedNote: 'Supported via sitemap.xml, robots.txt, canonical URLs and Schema.org JSON-LD.',
  },
  {
    id: 'google-adsense',
    name: 'Google AdSense',
    category: 'Publisher Advertising Ecosystem',
    description:
      'Recognized for its publisher advertising ecosystem and standards. Live advertising remains disabled by default; FootBuzz does not claim Google AdSense approval.',
    url: 'https://adsense.google.com',
    verifiedNote: 'Configurable ad slots remain disabled until any future publisher approval.',
  },
  {
    id: 'open-source',
    name: 'Open-Source Community',
    category: 'Frameworks & Libraries',
    description:
      'Recognized for the open-source libraries, frameworks, icons, documentation and global developer community powering FootBuzz — including React, TypeScript, Vite, Tailwind CSS, Express, Motion, Lucide, vite-plugin-pwa and canvas-confetti.',
    url: 'https://opensource.org',
    verifiedNote: 'Verified directly in package.json dependencies.',
  },
] as const;

export const EASTER_EGGS = {
  clockTime: '03:00',
  clockMessage: 'Apparently, 3 AM is when ideas become websites.',
  secretMessageLabel: 'Note from draft one',
  secretMessage: 'Every great project begins with an unfinished first version.',
  consoleLine1: 'FootBuzz — Founded & developed by John Christiano Rozario (2026).',
  consoleLine2: 'Apparently, 3 AM is when ideas become websites.',
  terminalRows: [
    { key: 'founder', value: 'john_christiano_rozario' },
    { key: 'project', value: 'footbuzz' },
    { key: 'started', value: '2026' },
    { key: 'origin', value: 'bedroom_project' },
    { key: 'interests', value: 'football + technology + business' },
    { key: 'status', value: 'still_building' },
  ] as readonly { key: string; value: string }[],
} as const;
