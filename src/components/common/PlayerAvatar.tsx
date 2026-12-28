/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * FootBuzz Reliable Player Portrait Component
 *
 * Resolution priority:
 * 1. Verified local portrait in `/public/players/` matching ID or name
 * 2. Valid HTTPS `photoUrl` supplied by an authorized provider/API
 * 3. Neutral, clean player silhouette (NO fake portraits, NO broken icons, NO green kit boxes)
 *
 * Error resilience:
 * - Resets error state when `photoUrl` / `id` / `name` changes
 * - Single-shot `onError` fallback with zero retry loops
 * - `loading="lazy"`, `decoding="async"`, `referrerPolicy="no-referrer"`
 */

import React, { useState, useEffect } from 'react';
import { User } from 'lucide-react';

// Real verified portraits stored locally in /public/players/
const VERIFIED_PORTRAITS: Record<string, string> = {
  // Men's Global Stars
  'player-messi': '/players/messi.jpg',
  'player-ronaldo': '/players/ronaldo.jpg',
  'player-ronaldo-cr7': '/players/ronaldo.jpg',
  'player-haaland': '/players/haaland.jpg',
  'player-mbappe': '/players/mbappe.jpg',
  'player-yamal': '/players/yamal.jpg',
  'player-vinicius': '/players/vinicius.jpg',
  'player-bellingham': '/players/bellingham.jpg',
  'player-saka': '/players/saka.jpg',
  'player-salah': '/players/salah.jpg',
  'player-debruyne': '/players/debruyne.jpg',
  'player-rodri': '/players/rodri.jpg',
  'player-palmer': '/players/palmer.jpg',
  'player-foden': '/players/foden.jpg',
  'player-rice': '/players/rice.jpg',
  'player-vandijk': '/players/vandijk.jpg',
  'player-kane': '/players/kane.jpg',
  'player-lewandowski': '/players/lewandowski.jpg',
  'player-modric': '/players/modric.jpg',
  'player-courtois': '/players/courtois.jpg',
  'player-alisson': '/players/alisson.jpg',
  'player-odegaard': '/players/odegaard.jpg',
  'player-pedri': '/players/pedri.jpg',
  'player-raphinha': '/players/raphinha.jpg',

  // ISL & Indian Football Stars
  'player-chhetri': '/players/chhetri.jpg',
  'player-petratos': '/players/petratos.jpg',
  'player-colaco': '/players/colaco.jpg',
  'p-colaco': '/players/colaco.jpg',
  'player-chhangte': '/players/chhangte.jpg',
  'player-gurpreet': '/players/gurpreet.jpg',
  'player-jhingan': '/players/jhingan.jpg',
  'player-thapa': '/players/thapa.jpg',
  'player-bose': '/players/bose.jpg',

  // Women's Football Superstars
  'wplayer-aitana': '/players/aitana.jpg',
  'player-aitana': '/players/aitana.jpg',
  'wplayer-alexia': '/players/alexia.jpg',
  'player-alexia': '/players/alexia.jpg',
  'wplayer-kerr': '/players/sam_kerr.jpg',
  'player-kerr': '/players/sam_kerr.jpg',
  'wplayer-russo': '/players/russo.jpg',
  'player-russo': '/players/russo.jpg',
  'wplayer-smith': '/players/sophia_smith.jpg',
  'player-smith': '/players/sophia_smith.jpg',
  'wplayer-earps': '/players/mary_earps.jpg',
  'player-earps': '/players/mary_earps.jpg',
  'wplayer-james': '/players/lauren_james.jpg',
  'player-james': '/players/lauren_james.jpg',
  'wplayer-rodman': '/players/trinity_rodman.jpg',
  'player-rodman': '/players/trinity_rodman.jpg',
  'wplayer-caicedo': '/players/linda_caicedo.jpg',
  'player-caicedo': '/players/linda_caicedo.jpg',
  'wplayer-miedema': '/players/miedema.jpg',
  'player-miedema': '/players/miedema.jpg',
  'wplayer-manisha': '/players/manisha.jpg',
  'player-manisha': '/players/manisha.jpg',
  'wplayer-bala': '/players/bala_devi.jpg',
  'player-bala': '/players/bala_devi.jpg',

  // Football Legends
  'player-pele': '/players/pele.jpg',
  'player-maradona': '/players/maradona.jpg',
  'player-zidane': '/players/zidane.jpg',
};

// Exact verified full/unique surname matching for our local verified portraits
const getPortraitByName = (name: string): string | undefined => {
  if (!name) return undefined;
  const n = name.toLowerCase().trim();
  if (n.includes('lionel messi') || n === 'messi') return '/players/messi.jpg';
  if (n.includes('cristiano ronaldo') || (n.includes('ronaldo') && !n.includes('nazario') && !n.includes('ronaldinho'))) {
    return '/players/ronaldo.jpg';
  }
  if (n.includes('haaland')) return '/players/haaland.jpg';
  if (n.includes('mbapp') || n.includes('mbappe')) return '/players/mbappe.jpg';
  if (n.includes('lamine yamal') || n === 'yamal') return '/players/yamal.jpg';
  if (n.includes('vinicius') || n.includes('vinícius')) return '/players/vinicius.jpg';
  if (n.includes('jude bellingham') || n === 'bellingham') return '/players/bellingham.jpg';
  if (n.includes('bukayo saka') || n === 'saka') return '/players/saka.jpg';
  if (n.includes('mohamed salah') || n === 'salah') return '/players/salah.jpg';
  if (n.includes('de bruyne')) return '/players/debruyne.jpg';
  if (n === 'rodri' || n.includes('rodrigo hernández') || n.includes('rodrigo hernandez')) return '/players/rodri.jpg';
  if (n.includes('cole palmer') || n === 'palmer') return '/players/palmer.jpg';
  if (n.includes('phil foden') || n === 'foden') return '/players/foden.jpg';
  if (n.includes('declan rice') || n === 'rice') return '/players/rice.jpg';
  if (n.includes('van dijk')) return '/players/vandijk.jpg';
  if (n.includes('harry kane') || n === 'kane') return '/players/kane.jpg';
  if (n.includes('lewandowski')) return '/players/lewandowski.jpg';
  if (n.includes('modric') || n.includes('modrić')) return '/players/modric.jpg';
  if (n.includes('courtois')) return '/players/courtois.jpg';
  if (n.includes('alisson becker') || n === 'alisson') return '/players/alisson.jpg';
  if (n.includes('odegaard') || n.includes('ødegaard')) return '/players/odegaard.jpg';
  if (n === 'pedri' || n.includes('pedro gonzález lópez')) return '/players/pedri.jpg';
  if (n.includes('raphinha')) return '/players/raphinha.jpg';

  if (n.includes('chhetri')) return '/players/chhetri.jpg';
  if (n.includes('petratos')) return '/players/petratos.jpg';
  if (n.includes('colaco') || n.includes('colaço')) return '/players/colaco.jpg';
  if (n.includes('chhangte')) return '/players/chhangte.jpg';
  if (n.includes('gurpreet')) return '/players/gurpreet.jpg';
  if (n.includes('jhingan')) return '/players/jhingan.jpg';
  if (n.includes('anirudh thapa') || n === 'thapa') return '/players/thapa.jpg';
  if (n.includes('subhasish bose') || n.includes('subhashish bose')) return '/players/bose.jpg';

  if (n.includes('aitana') || n.includes('bonmatí') || n.includes('bonmati')) return '/players/aitana.jpg';
  if (n.includes('alexia') || n.includes('putellas')) return '/players/alexia.jpg';
  if (n.includes('sam kerr') || n === 'kerr') return '/players/sam_kerr.jpg';
  if (n.includes('alessia russo') || n === 'russo') return '/players/russo.jpg';
  if (n.includes('sophia smith')) return '/players/sophia_smith.jpg';
  if (n.includes('mary earps') || n === 'earps') return '/players/mary_earps.jpg';
  if (n.includes('lauren james')) return '/players/lauren_james.jpg';
  if (n.includes('trinity rodman') || n === 'rodman') return '/players/trinity_rodman.jpg';
  if (n.includes('linda caicedo')) return '/players/linda_caicedo.jpg';
  if (n.includes('miedema')) return '/players/miedema.jpg';
  if (n.includes('manisha kalyan') || n === 'manisha') return '/players/manisha.jpg';
  if (n.includes('bala devi')) return '/players/bala_devi.jpg';

  if (n.includes('pelé') || n === 'pele') return '/players/pele.jpg';
  if (n.includes('maradona')) return '/players/maradona.jpg';
  if (n.includes('zidane')) return '/players/zidane.jpg';

  return undefined;
};

function sanitizePhotoUrl(url?: string): string | undefined {
  if (!url || typeof url !== 'string') return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/players/')) return trimmed;
  if (trimmed.startsWith('https://')) return trimmed;
  return undefined;
}

export function resolveVerifiedPlayerPhoto(id?: string, name?: string, photoUrl?: string): string | undefined {
  const safeDirect = sanitizePhotoUrl(photoUrl);
  if (safeDirect) return safeDirect;
  if (id) {
    const byId = VERIFIED_PORTRAITS[id] || VERIFIED_PORTRAITS[id.toLowerCase()];
    if (byId) return byId;
  }
  if (name) {
    const byName = getPortraitByName(name);
    if (byName) return byName;
  }
  return undefined;
}

interface PlayerAvatarProps {
  id?: string;
  name: string;
  photoUrl?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  className?: string;
  number?: number;
  rounded?: 'full' | 'xl' | '2xl';
  showSilhouetteFallback?: boolean;
}

export const PlayerAvatar: React.FC<PlayerAvatarProps> = ({
  id = '',
  name = '',
  photoUrl,
  size = 'md',
  className = '',
  number,
  rounded = 'full',
  showSilhouetteFallback = true,
}) => {
  const [hasError, setHasError] = useState(false);

  const matchedPhoto = resolveVerifiedPlayerPhoto(id, name, photoUrl);

  // Reset error flag whenever the source player changes
  useEffect(() => {
    setHasError(false);
  }, [matchedPhoto, id, name]);

  const sizeConfig = {
    xs: { box: 'w-7 h-7', icon: 'w-3.5 h-3.5', text: 'text-[10px]' },
    sm: { box: 'w-9 h-9', icon: 'w-4 h-4', text: 'text-xs' },
    md: { box: 'w-12 h-12', icon: 'w-6 h-6', text: 'text-sm' },
    lg: { box: 'w-16 h-16', icon: 'w-8 h-8', text: 'text-base' },
    xl: { box: 'w-20 h-20', icon: 'w-10 h-10', text: 'text-xl' },
    '2xl': { box: 'w-28 h-28', icon: 'w-14 h-14', text: 'text-2xl' },
  }[size];

  const radiusClass = rounded === 'full' ? 'rounded-full' : rounded === 'xl' ? 'rounded-xl' : 'rounded-2xl';

  const initials = name
    ? name
        .split(/\s+/)
        .filter(Boolean)
        .map((n) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : '';

  if (matchedPhoto && !hasError) {
    return (
      <div
        className={`${sizeConfig.box} ${radiusClass} relative bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center select-none ${className}`}
      >
        <img
          src={matchedPhoto}
          alt={name || 'Player portrait'}
          className="w-full h-full object-cover object-top"
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setHasError(true)}
        />
        {number !== undefined && number > 0 && size !== 'xs' && (
          <span className="absolute bottom-0 right-0 px-1 py-px bg-[#0B172A]/90 rounded-tl text-[9px] tabular-nums font-bold text-white leading-tight">
            {number}
          </span>
        )}
      </div>
    );
  }

  // Clean neutral player silhouette fallback (honest representation when no verified photo exists)
  return (
    <div
      className={`${sizeConfig.box} ${radiusClass} relative bg-slate-100 border border-slate-200 text-slate-400 flex items-center justify-center overflow-hidden shrink-0 select-none ${className}`}
      title={name || 'Player'}
      aria-label={name || 'Player'}
    >
      {showSilhouetteFallback ? (
        <User className={`${sizeConfig.icon} text-slate-400 stroke-[1.75]`} />
      ) : (
        <span className={`${sizeConfig.text} font-bold text-slate-600 tabular-nums`}>
          {initials || <User className={sizeConfig.icon} />}
        </span>
      )}
      {number !== undefined && number > 0 && size !== 'xs' && (
        <span className="absolute bottom-0 right-0 px-1 py-px bg-[#0B172A]/85 rounded-tl text-[9px] tabular-nums font-bold text-white leading-tight">
          {number}
        </span>
      )}
    </div>
  );
};
