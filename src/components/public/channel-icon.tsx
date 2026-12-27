import React from 'react';
import { ChannelType } from '@/lib/contact-channels';
import { Phone, Instagram, Youtube } from 'lucide-react';

interface ChannelIconProps {
  type: ChannelType;
  className?: string;
}

const SVG_BASE_PROPS = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true as const,
};

export function ChannelIcon({ type, className = 'w-4 h-4' }: ChannelIconProps) {
  switch (type) {
    case 'PHONE':
      return <Phone className={className} strokeWidth={1.8} />;
    case 'WHATSAPP':
      return (
        <svg {...SVG_BASE_PROPS} className={className}>
          <path d="M3 21l1.65-3.8a9 9 0 1 1 3.4 2.9L3 21" />
          <path d="M9.2 8.8c.2-.4.5-.5.8-.3l1.1.7c.3.2.4.5.3.8l-.4 1a.6.6 0 0 0 .1.6c.5.7 1.2 1.4 1.9 1.9.2.1.4.2.6.1l1-.4c.3-.1.6 0 .8.3l.7 1.1c.2.3.1.6-.3.8-.8.5-1.9.5-3.1-.1-1.6-.8-3.2-2.4-4-4-.6-1.2-.6-2.3-.1-3.1z" />
        </svg>
      );
    case 'TELEGRAM':
      return (
        <svg {...SVG_BASE_PROPS} className={className}>
          <path d="M21.5 4.5L2.8 11.7c-.8.3-.8 1.4 0 1.7l4.6 1.6 1.8 5.2c.2.6 1 .8 1.5.3l2.6-2.5 4.5 3.3c.6.4 1.4.1 1.6-.6L22.5 5.8c.2-.9-.3-1.6-1-1.3z" />
          <path d="M7.4 15l10.2-6.8-6.4 8.2" />
        </svg>
      );
    case 'INSTAGRAM':
      return <Instagram className={className} strokeWidth={1.8} />;
    case 'YOUTUBE':
      return <Youtube className={className} strokeWidth={1.8} />;
    case 'EITAA':
      return (
        <svg {...SVG_BASE_PROPS} className={className}>
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <path d="M8 15.5c2.2-1.2 5.2-3.3 8-7.2-.6 3.5-2.3 6.3-5.2 7.8-1.1.5-2 .6-2.8.4z" />
          <path d="M9.5 11.5c1.3-.9 3-1.9 5-2.6" />
        </svg>
      );
    case 'BALE':
      return (
        <svg {...SVG_BASE_PROPS} className={className}>
          <path d="M12 3a9 9 0 0 0-7.7 13.6L3 21l4.6-1.2A9 9 0 1 0 12 3z" />
          <path d="M8.5 12.2l2.3 2.3 4.8-5" />
        </svg>
      );
    case 'RUBIKA':
      return (
        <svg {...SVG_BASE_PROPS} className={className}>
          <path d="M12 2.5L4 7v10l8 4.5 8-4.5V7l-8-4.5z" />
          <path d="M4 7l8 4.5L20 7" />
          <path d="M12 11.5v10" />
        </svg>
      );
    default:
      return <Phone className={className} strokeWidth={1.8} />;
  }
}
