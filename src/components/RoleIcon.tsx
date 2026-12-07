import type { Role } from '../types/esports';

interface RoleIconProps {
  role: Role;
  className?: string;
}

/**
 * Custom architectural League of Legends lane icons (zero emojis).
 */
export function RoleIcon({ role, className = 'w-4 h-4' }: RoleIconProps) {
  switch (role) {
    case 'TOP':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M4 4h14l-3 3H7v8l-3 3V4z" fill="currentColor" />
          <path d="M20 20H9l3-3h5v-5l3-3v11z" fill="currentColor" opacity="0.28" />
          <rect x="10.5" y="10.5" width="3" height="3" fill="currentColor" opacity="0.35" />
        </svg>
      );
    case 'JGL':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 3c1.6 3.1 2.2 6.2 1.8 9.2 1.5-2.2 3.3-3.9 5.2-5.1-0.6 4.4-2.4 7.7-5.1 10.1l-1.9 3.8-1.9-3.8C7.4 14.8 5.6 11.5 5 7.1c1.9 1.2 3.7 2.9 5.2 5.1C9.8 9.2 10.4 6.1 12 3z"
            fill="currentColor"
          />
        </svg>
      );
    case 'MID':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M4 4h8l-3 3H7v2L4 12V4z" fill="currentColor" opacity="0.28" />
          <path d="M20 20h-8l3-3h2v-2l3-3v8z" fill="currentColor" opacity="0.28" />
          <path d="M17.8 4L4 17.8V20h2.2L20 6.2V4h-2.2z" fill="currentColor" />
        </svg>
      );
    case 'BOT':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M4 4h11l-3 3H7v5l-3 3V4z" fill="currentColor" opacity="0.28" />
          <path d="M20 20H6l3-3h8V9l3-3v14z" fill="currentColor" />
          <rect x="10.5" y="10.5" width="3" height="3" fill="currentColor" opacity="0.35" />
        </svg>
      );
    case 'SUP':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 3l2.2 4.6 5.8-.6-3.7 4.4 1.2 2.4-3.3-.6L12 20l-2.2-6.8-3.3.6 1.2-2.4L4 7l5.8.6L12 3z"
            fill="currentColor"
          />
        </svg>
      );
  }
}

export const ROLE_LABELS: Record<Role, string> = {
  TOP: 'Top',
  JGL: 'Jungle',
  MID: 'Mid',
  BOT: 'Bot',
  SUP: 'Support',
};
