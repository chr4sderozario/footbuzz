/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Verified Team Identity & Crest Renderer
 * Distinctly separates National Team Flags from Real Club Crests.
 */

import React, { useEffect, useState } from 'react';
import { Shield, Trophy, Globe } from 'lucide-react';
import { isNationalTeam, getCountryFlag } from '../../utils/flagUtils';
import { getOfficialClubLogo } from '../../utils/officialClubLogos';

interface ClubCrestProps {
  code?: string;
  name: string;
  teamId?: string;
  country?: string;
  isNational?: boolean;
  primaryColor?: string;
  secondaryColor?: string;
  crestUrl?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const LOGGED_MISSING_LOGOS = new Set<string>();

function logMissingLogoDev(name: string, teamId?: string, reason: string = 'missing') {
  if (typeof import.meta === 'undefined' || !import.meta.env?.DEV) return;
  const key = `${teamId || name}:${reason}`;
  if (LOGGED_MISSING_LOGOS.has(key)) return;
  LOGGED_MISSING_LOGOS.add(key);
  console.warn(`[FootBuzz logo] ${reason} logo for "${name}"${teamId ? ` (id: ${teamId})` : ''}`);
}

export const ClubCrest: React.FC<ClubCrestProps> = ({
  code,
  name,
  teamId,
  country,
  isNational,
  crestUrl,
  size = 'md',
  className = '',
}) => {
  const [imgError, setImgError] = useState(false);
  const resolvedCrestUrl = crestUrl || getOfficialClubLogo(teamId, name);

  useEffect(() => {
    setImgError(false);
  }, [resolvedCrestUrl, name]);

  const sizeMap = {
    xs: 'w-5 h-5 text-[9px]',
    sm: 'w-8 h-8 text-[11px]',
    md: 'w-10 h-10 text-xs',
    lg: 'w-14 h-14 text-sm',
    xl: 'w-20 h-20 text-lg',
  };

  const isNationalEntity = isNationalTeam(name, country, isNational);
  const countryFlag = isNationalEntity ? getCountryFlag(name) || getCountryFlag(country || '') : null;

  const getInitials = (): string => {
    if (code && code.trim()) return code.trim().toUpperCase().slice(0, 3);
    const words = (name || '')
      .trim()
      .split(/\s+/)
      .filter((w) => w && !/^(fc|afc|sc|cf|ac|fk|sk|cd|ud|sd)$/i.test(w));
    if (words.length >= 2) {
      return `${words[0][0]}${words[1][0]}`.toUpperCase();
    }
    return (words[0] || name || 'FB').toUpperCase().slice(0, 3);
  };

  // 1. NATIONAL TEAM: Display official country flag
  if (isNationalEntity && countryFlag && !imgError) {
    return (
      <div
        className={`relative inline-flex items-center justify-center shrink-0 rounded-full overflow-hidden border border-slate-200 bg-slate-50 ${sizeMap[size]} ${className}`}
        title={name}
      >
        <img
          src={countryFlag.flagUrl}
          alt={`${name} flag`}
          referrerPolicy="no-referrer"
          onError={() => {
            setImgError(true);
            logMissingLogoDev(name, teamId, 'broken-flag');
          }}
          className="w-full h-full object-cover"
          loading="lazy"
        />
      </div>
    );
  }

  // 2. CLUB: Real club crest from verified provider URL or official registry only
  if (resolvedCrestUrl && !imgError) {
    return (
      <div
        className={`relative inline-flex items-center justify-center shrink-0 overflow-hidden ${sizeMap[size]} ${className}`}
        title={name}
      >
        <img
          src={resolvedCrestUrl}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => {
            setImgError(true);
            logMissingLogoDev(name, teamId, 'broken');
          }}
          className="w-full h-full object-contain"
          loading="lazy"
        />
      </div>
    );
  }

  if (!resolvedCrestUrl && !isNationalEntity) {
    logMissingLogoDev(name, teamId, 'missing');
  }

  // 3. Fallback: Neutral circular placeholder with initials (no random colors/gradients)
  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 rounded-full bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold select-none ${sizeMap[size]} ${className}`}
      title={name}
      aria-label={name}
    >
      <span className="tracking-tight leading-none">{getInitials()}</span>
    </div>
  );
};

export const CompetitionBadge: React.FC<{
  code?: string;
  name: string;
  country?: string;
  category?: 'league' | 'cup' | 'international' | string;
  primaryColor?: string;
  emblemUrl?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}> = ({ code, name, country, category = 'league', primaryColor = '#009270', emblemUrl, size = 'md', className = '' }) => {
  const [imgError, setImgError] = useState(false);

  const sizeMap = {
    sm: 'w-6 h-6 text-[9px]',
    md: 'w-8 h-8 text-[11px]',
    lg: 'w-12 h-12 text-sm',
  };

  if (emblemUrl && !imgError) {
    return (
      <div className={`relative inline-flex items-center justify-center shrink-0 overflow-hidden ${sizeMap[size]} ${className}`}>
        <img
          src={emblemUrl}
          alt={name}
          onError={() => setImgError(true)}
          className="w-full h-full object-contain"
          loading="lazy"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative inline-flex items-center justify-center rounded-lg shadow-xs font-bold shrink-0 ${sizeMap[size]} ${className}`}
      style={{
        backgroundColor: primaryColor,
        border: '1px solid rgba(255,255,255,0.2)',
        color: '#ffffff',
      }}
      title={name}
    >
      {category === 'cup' ? (
        <Trophy className="w-3.5 h-3.5 text-amber-300" />
      ) : category === 'international' ? (
        <Globe className="w-3.5 h-3.5 text-sky-300" />
      ) : (
        <Shield className="w-3.5 h-3.5 text-white/90" />
      )}
    </div>
  );
};
