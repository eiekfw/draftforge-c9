import { useState } from 'react';
import type { Champion } from '../types/esports';
import { getChampionPortraitUrl } from '../data/champions';

interface ChampionAvatarProps {
  champion: Champion;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  dimmed?: boolean;
  lockedGame?: number;
  banned?: boolean;
  className?: string;
}

const SIZE_MAP = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-xs',
  lg: 'w-14 h-14 text-sm',
};

const DMG_BG: Record<Champion['damageType'], string> = {
  AD: 'bg-[#2B1D0E] text-[#E8B956] border-[#785A28]',
  AP: 'bg-[#08242C] text-[#0AC8B9] border-[#0397AB]/60',
  HYBRID: 'bg-[#112627] text-[#C8AA6E] border-[#785A28]',
  TANK: 'bg-[#121D2E] text-[#F0E6D2] border-[#5B5A56]',
};

export function ChampionAvatar({
  champion,
  size = 'md',
  dimmed = false,
  lockedGame,
  banned = false,
  className = '',
}: ChampionAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const initials = champion.name
    .replace(/[^A-Za-z ]/g, '')
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-[2px] border border-[#785A28]/80 bg-[#010A13] ${SIZE_MAP[size]} ${className}`}
    >
      {!imgFailed ? (
        <img
          src={getChampionPortraitUrl(champion.ddragonKey)}
          alt={champion.name}
          width={48}
          height={48}
          decoding="async"
          onError={() => setImgFailed(true)}
          className={`h-full w-full object-cover transition-opacity duration-150 ${
            dimmed || banned || lockedGame ? 'grayscale opacity-35' : 'opacity-100'
          }`}
        />
      ) : (
        <div
          className={`flex h-full w-full items-center justify-center font-display font-bold tracking-tight ${
            DMG_BG[champion.damageType]
          } ${dimmed || banned || lockedGame ? 'opacity-45' : ''}`}
        >
          {initials}
        </div>
      )}

      {banned && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#D13639]/30">
          <div className="h-[2px] w-[130%] -rotate-45 bg-[#D13639] shadow-[0_0_6px_rgba(209,54,57,0.9)]" />
        </div>
      )}

      {lockedGame !== undefined && !banned && (
        <div
          title={`Fearless Sealed in Game ${lockedGame}`}
          className="pointer-events-none absolute inset-x-0 bottom-0 border-t border-[#F0E6D2]/40 bg-gradient-to-r from-[#8C6422] via-[#C89B3C] to-[#8C6422] py-[1px] text-center font-mono text-[9px] font-bold leading-none text-[#010A13]"
        >
          G{lockedGame}
        </div>
      )}
    </div>
  );
}
