/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Verified Club & National Team Secondary Accent Colors for FootBuzz Social Graphics.
 * FootBuzz emerald (#009270 / #10b981) remains the core brand identity across all templates.
 * These colors are strictly used as restrained atmospheric accents — official crests are never recolored.
 */

export interface TeamColorPair {
  primary: string;
  secondary: string;
}

const VERIFIED_CLUB_COLORS: Array<{ pattern: RegExp; colors: TeamColorPair }> = [
  // Spain
  { pattern: /\breal madrid\b/i, colors: { primary: '#E5E7EB', secondary: '#C9A84C' } },
  { pattern: /\b(fc )?barcelona\b/i, colors: { primary: '#004D98', secondary: '#A50044' } },
  { pattern: /\batl[eé]tico( de)? madrid\b/i, colors: { primary: '#CB3524', secondary: '#1B3E78' } },
  { pattern: /\bsevilla\b/i, colors: { primary: '#D4001F', secondary: '#E5E7EB' } },
  { pattern: /\breal sociedad\b/i, colors: { primary: '#0067B1', secondary: '#E5E7EB' } },
  { pattern: /\bathletic club|athletic bilbao\b/i, colors: { primary: '#EE2523', secondary: '#E5E7EB' } },
  { pattern: /\bvillarreal\b/i, colors: { primary: '#F5E100', secondary: '#005187' } },
  { pattern: /\breal betis\b/i, colors: { primary: '#0BB363', secondary: '#E5E7EB' } },

  // England
  { pattern: /\bmanchester city\b/i, colors: { primary: '#6CABDD', secondary: '#1C2C5B' } },
  { pattern: /\bmanchester united\b/i, colors: { primary: '#DA291C', secondary: '#FBE122' } },
  { pattern: /\bliverpool\b/i, colors: { primary: '#C8102E', secondary: '#00B2A9' } },
  { pattern: /\barsenal\b/i, colors: { primary: '#EF0107', secondary: '#DB0007' } },
  { pattern: /\bchelsea\b/i, colors: { primary: '#034694', secondary: '#6A7AB5' } },
  { pattern: /\btottenham( hotspur)?\b/i, colors: { primary: '#E5E7EB', secondary: '#132257' } },
  { pattern: /\baston villa\b/i, colors: { primary: '#95BFE5', secondary: '#670E36' } },
  { pattern: /\bnewcastle( united)?\b/i, colors: { primary: '#E5E7EB', secondary: '#41B6E6' } },
  { pattern: /\bbrighton\b/i, colors: { primary: '#0057B8', secondary: '#FFCD00' } },
  { pattern: /\beverton\b/i, colors: { primary: '#003399', secondary: '#E5E7EB' } },
  { pattern: /\bwolverhampton|wolves\b/i, colors: { primary: '#FDB913', secondary: '#231F20' } },
  { pattern: /\bwest ham\b/i, colors: { primary: '#7A263A', secondary: '#1BB1E7' } },

  // Italy
  { pattern: /\bjuventus\b/i, colors: { primary: '#E5E7EB', secondary: '#94A3B8' } },
  { pattern: /\b(inter milan|internazionale|\binter\b)/i, colors: { primary: '#010E80', secondary: '#0073E6' } },
  { pattern: /\bac milan\b/i, colors: { primary: '#FB090B', secondary: '#1E293B' } },
  { pattern: /\bnapoli\b/i, colors: { primary: '#008FD5', secondary: '#E5E7EB' } },
  { pattern: /\bas roma|\broma\b/i, colors: { primary: '#8E1F2F', secondary: '#F0BC42' } },
  { pattern: /\blazio\b/i, colors: { primary: '#87D8F7', secondary: '#E5E7EB' } },
  { pattern: /\batalanta\b/i, colors: { primary: '#1E71B8', secondary: '#1E293B' } },

  // Germany
  { pattern: /\bbayern m[uü]n(ich|chen)\b/i, colors: { primary: '#DC052D', secondary: '#0066B2' } },
  { pattern: /\bborussia dortmund\b/i, colors: { primary: '#FDE100', secondary: '#1E293B' } },
  { pattern: /\bbayer (04 )?leverkusen\b/i, colors: { primary: '#E32221', secondary: '#1E293B' } },
  { pattern: /\brb leipzig\b/i, colors: { primary: '#DD0741', secondary: '#001F47' } },

  // France & Europe
  { pattern: /\b(paris saint[- ]germain|psg)\b/i, colors: { primary: '#004170', secondary: '#DA291C' } },
  { pattern: /\bmarseille\b/i, colors: { primary: '#2FAEE0', secondary: '#E5E7EB' } },
  { pattern: /\blyon\b/i, colors: { primary: '#DA001A', secondary: '#14387F' } },
  { pattern: /\bceltic\b/i, colors: { primary: '#018749', secondary: '#E5E7EB' } },
  { pattern: /\brangers\b/i, colors: { primary: '#1B458F', secondary: '#E5E7EB' } },
  { pattern: /\bajax\b/i, colors: { primary: '#D2122E', secondary: '#E5E7EB' } },
  { pattern: /\bbenfica\b/i, colors: { primary: '#E10600', secondary: '#E5E7EB' } },
  { pattern: /\bporto\b/i, colors: { primary: '#003893', secondary: '#E5E7EB' } },
  { pattern: /\bal[- ]?nassr\b/i, colors: { primary: '#FECC00', secondary: '#003DA5' } },
  { pattern: /\bal[- ]?hilal\b/i, colors: { primary: '#0054A6', secondary: '#E5E7EB' } },

  // India (ISL & Heritage)
  { pattern: /\bmohun bagan\b/i, colors: { primary: '#800020', secondary: '#008751' } },
  { pattern: /\beast bengal\b/i, colors: { primary: '#C8102E', secondary: '#FDB913' } },
  { pattern: /\bmumbai city\b/i, colors: { primary: '#00A3E0', secondary: '#0B2E59' } },
  { pattern: /\bbengaluru fc\b/i, colors: { primary: '#004B8D', secondary: '#E31837' } },
  { pattern: /\bkerala blasters\b/i, colors: { primary: '#FDE100', secondary: '#00468B' } },
  { pattern: /\bfc goa\b/i, colors: { primary: '#F36F21', secondary: '#004B8D' } },
  { pattern: /\bchennaiyin\b/i, colors: { primary: '#003DA5', secondary: '#E5E7EB' } },

  // National Teams
  { pattern: /\bbrazil\b/i, colors: { primary: '#FFDF00', secondary: '#009C3B' } },
  { pattern: /\bargentina\b/i, colors: { primary: '#74ACDF', secondary: '#E5E7EB' } },
  { pattern: /\bfrance\b/i, colors: { primary: '#002395', secondary: '#ED2939' } },
  { pattern: /\bspain\b/i, colors: { primary: '#AA151B', secondary: '#F1BF00' } },
  { pattern: /\bitaly\b/i, colors: { primary: '#0066CC', secondary: '#E5E7EB' } },
  { pattern: /\bgermany\b/i, colors: { primary: '#E5E7EB', secondary: '#DD0000' } },
  { pattern: /\bengland\b/i, colors: { primary: '#E5E7EB', secondary: '#CE1124' } },
  { pattern: /\bportugal\b/i, colors: { primary: '#DA291C', secondary: '#046A38' } },
  { pattern: /\bcroatia\b/i, colors: { primary: '#FF0000', secondary: '#E5E7EB' } },
  { pattern: /\bnetherlands\b/i, colors: { primary: '#F36C21', secondary: '#E5E7EB' } },
  { pattern: /\bindia\b/i, colors: { primary: '#0066B3', secondary: '#FF9933' } },
  { pattern: /\bpakistan\b/i, colors: { primary: '#01411C', secondary: '#E5E7EB' } },
  { pattern: /\bjapan\b/i, colors: { primary: '#000555', secondary: '#0066CC' } },
  { pattern: /\busa|united states\b/i, colors: { primary: '#002868', secondary: '#BF0A30' } },
];

const DEFAULT_HOME: TeamColorPair = { primary: '#10B981', secondary: '#009270' };
const DEFAULT_AWAY: TeamColorPair = { primary: '#38BDF8', secondary: '#0EA5E9' };

function sanitizeHex(hex?: string): string | null {
  if (!hex) return null;
  const trimmed = hex.trim();
  if (/^#[0-9a-f]{6}$/i.test(trimmed)) return trimmed;
  if (/^#[0-9a-f]{3}$/i.test(trimmed)) {
    return `#${trimmed[1]}${trimmed[1]}${trimmed[2]}${trimmed[2]}${trimmed[3]}${trimmed[3]}`;
  }
  return null;
}

/**
 * Computes relative luminance (0 = black, 1 = white) so dark team colors stay readable on obsidian backgrounds.
 */
export function getLuminance(hex: string): number {
  const clean = sanitizeHex(hex) || '#10B981';
  const r = parseInt(clean.slice(1, 3), 16) / 255;
  const g = parseInt(clean.slice(3, 5), 16) / 255;
  const b = parseInt(clean.slice(5, 7), 16) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

/**
 * Lightens a hex color if it's too dark to glow cleanly against obsidian (#050C14).
 */
export function ensureReadableAccent(hex: string, fallback = '#10B981'): string {
  const clean = sanitizeHex(hex) || fallback;
  const lum = getLuminance(clean);
  if (lum >= 0.08) return clean;
  // Lift RGB values gently toward slate-blue so deep navy/black clubs remain visible
  const r = Math.min(255, Math.round(parseInt(clean.slice(1, 3), 16) + 90));
  const g = Math.min(255, Math.round(parseInt(clean.slice(3, 5), 16) + 100));
  const b = Math.min(255, Math.round(parseInt(clean.slice(5, 7), 16) + 120));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export function getTeamAccentColors(
  teamName?: string,
  providerPrimary?: string,
  providerSecondary?: string,
  side: 'home' | 'away' = 'home'
): TeamColorPair {
  if (teamName) {
    const clean = teamName.trim();
    for (const entry of VERIFIED_CLUB_COLORS) {
      if (entry.pattern.test(clean)) {
        return {
          primary: ensureReadableAccent(entry.colors.primary, side === 'home' ? DEFAULT_HOME.primary : DEFAULT_AWAY.primary),
          secondary: ensureReadableAccent(entry.colors.secondary, side === 'home' ? DEFAULT_HOME.secondary : DEFAULT_AWAY.secondary),
        };
      }
    }
  }
  const p = sanitizeHex(providerPrimary);
  const s = sanitizeHex(providerSecondary);
  if (p) {
    return {
      primary: ensureReadableAccent(p, side === 'home' ? DEFAULT_HOME.primary : DEFAULT_AWAY.primary),
      secondary: ensureReadableAccent(s || p, side === 'home' ? DEFAULT_HOME.secondary : DEFAULT_AWAY.secondary),
    };
  }
  return side === 'home' ? DEFAULT_HOME : DEFAULT_AWAY;
}
