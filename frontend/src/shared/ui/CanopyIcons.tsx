import React from 'react';

export type CanopyIconName =
  | 'home'
  | 'camp'
  | 'search'
  | 'pay'
  | 'msg'
  | 'gear'
  | 'spark'
  | 'bag'
  | 'film'
  | 'grid'
  | 'euro'
  | 'user'
  | 'users'
  | 'shield'
  | 'flag'
  | 'chart'
  | 'up'
  | 'check'
  | 'play'
  | 'copy'
  | 'redo'
  | 'box'
  | 'inbox'
  | 'cal'
  | 'bell'
  | 'star'
  | 'bookmark'
  | 'compass'
  | 'wallet'
  | 'more'
  | 'clip'
  | 'x'
  | 'logout'
  | 'mic'
  | 'eye'
  | 'eyeOff'
  | 'info'
  | 'globe'
  | 'link'
  | 'lock'
  | 'building'
  | 'plant'
  | 'book';

/** Exact 24x24 custom SVG icon set ported from `frontend_mock/index.html` (`D-26`). */
export function CanopyIcon({
  name,
  size = 16,
  className = 'ico',
}: {
  name: CanopyIconName;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {renderPaths(name)}
    </svg>
  );
}

function renderPaths(name: CanopyIconName): React.ReactNode {
  switch (name) {
    case 'home':
      return <path d="M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z" />;
    case 'camp':
      return (
        <>
          <rect x="3" y="4" width="18" height="16" rx="3" />
          <path d="M3 9h18M8 4v5" />
        </>
      );
    case 'search':
      return (
        <>
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-4-4" />
        </>
      );
    case 'pay':
      return (
        <>
          <rect x="2.5" y="5" width="19" height="14" rx="3" />
          <path d="M2.5 10h19M7 15h3" />
        </>
      );
    case 'msg':
      return <path d="M4 5h16v11H9l-5 4z" />;
    case 'gear':
      return (
        <>
          <circle cx="12" cy="12" r="3" />
          <path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" />
        </>
      );
    case 'spark':
      return (
        <>
          <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />
          <path d="M19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z" />
        </>
      );
    case 'bag':
      return (
        <>
          <path d="M5 8h14l-1 12H6z" />
          <path d="M9 8V6a3 3 0 016 0v2" />
        </>
      );
    case 'film':
      return (
        <>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4" />
        </>
      );
    case 'grid':
      return (
        <>
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </>
      );
    case 'euro':
      return <path d="M17 6a7 7 0 100 12M4 10h9M4 14h9" />;
    case 'user':
      return (
        <>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21a8 8 0 0116 0" />
        </>
      );
    case 'users':
      return (
        <>
          <circle cx="9" cy="8" r="3.5" />
          <path d="M2.5 20a6.5 6.5 0 0113 0" />
          <path d="M16 4.5a3.5 3.5 0 010 7M18 14a6 6 0 013.5 6" />
        </>
      );
    case 'shield':
      return (
        <>
          <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />
          <path d="M9 12l2 2 4-4" />
        </>
      );
    case 'flag':
      return <path d="M5 21V4M5 4h11l-2 4 2 4H5" />;
    case 'chart':
      return <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />;
    case 'up':
      return <path d="M12 16V4M6 10l6-6 6 6M4 20h16" />;
    case 'check':
      return <path d="M5 12l5 5 9-10" />;
    case 'play':
      return <path d="M8 5l11 7-11 7z" fill="currentColor" stroke="none" />;
    case 'copy':
      return (
        <>
          <rect x="8" y="8" width="12" height="12" rx="2" />
          <path d="M16 8V5a1 1 0 00-1-1H5a1 1 0 00-1 1v10a1 1 0 001 1h3" />
        </>
      );
    case 'redo':
      return <path d="M20 11a8 8 0 10-2.3 5.7M20 4v7h-7" />;
    case 'box':
      return (
        <>
          <path d="M3 7l9-4 9 4v10l-9 4-9-4z" />
          <path d="M3 7l9 4 9-4M12 11v10" />
        </>
      );
    case 'inbox':
      return (
        <>
          <path d="M3 13l3-8h12l3 8v6H3z" />
          <path d="M3 13h5l1 2h6l1-2h5" />
        </>
      );
    case 'cal':
      return (
        <>
          <rect x="3" y="5" width="18" height="16" rx="3" />
          <path d="M3 10h18M8 3v4M16 3v4" />
        </>
      );
    case 'bell':
      return (
        <>
          <path d="M6 16V11a6 6 0 0112 0v5l1.5 2h-15z" />
          <path d="M10 20a2 2 0 004 0" />
        </>
      );
    case 'star':
      return <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z" />;
    case 'bookmark':
      return <path d="M6 3h12v18l-6-4-6 4z" />;
    case 'compass':
      return (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M15.5 8.5l-2 5-5 2 2-5z" />
        </>
      );
    case 'wallet':
      return (
        <>
          <rect x="3" y="6" width="18" height="14" rx="3" />
          <path d="M3 10h18M16 15h2M6 6l9-3 1 3" />
        </>
      );
    case 'more':
      return (
        <>
          <circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none" />
          <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
          <circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none" />
        </>
      );
    case 'clip':
      return <path d="M20 11l-8.5 8.5a5 5 0 01-7-7L13 4a3.5 3.5 0 015 5l-8.5 8.5a2 2 0 01-3-3L14 7" />;
    case 'x':
      return <path d="M6 6l12 12M18 6L6 18" />;
    case 'logout':
      return <path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" />;
    case 'mic':
      return (
        <>
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M5 11a7 7 0 0014 0M12 18v3M9 21h6" />
        </>
      );
    case 'eye':
      return (
        <>
          <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z" />
          <circle cx="12" cy="12" r="3" />
        </>
      );
    case 'eyeOff':
      return (
        <>
          <path d="M3 3l18 18M10.6 10.6A2.5 2.5 0 0013.4 13.4" />
          <path d="M9.9 5.2A10.6 10.6 0 0112 5c6.5 0 10 7 10 7a16.8 16.8 0 01-3.1 4.1M6.5 6.6C3.9 8.5 2 12 2 12s3.5 7 10 7c1.6 0 3.1-.4 4.4-1" />
        </>
      );
    case 'info':
      return (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 16v-4M12 8h.01" />
        </>
      );
    case 'globe':
      return (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18" />
        </>
      );
    case 'link':
      return <path d="M10 13a5 5 0 007.1 0l2.1-2.1a5 5 0 00-7.1-7.1L10.7 5M14 11a5 5 0 00-7.1 0L4.8 13a5 5 0 007.1 7.1l1.4-1.4" />;
    case 'lock':
      return (
        <>
          <rect x="5" y="11" width="14" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 018 0v4" />
        </>
      );
    case 'building':
      return (
        <>
          <rect x="4" y="3" width="16" height="18" rx="2" />
          <path d="M9 7h1M14 7h1M9 11h1M14 11h1M9 15h1M14 15h1M10 21v-3h4v3" />
        </>
      );
    case 'plant':
      return (
        <>
          <path d="M12 21V11" />
          <path d="M12 13C12 9 8.5 6 4 6c0 4.5 3 7 8 7z" />
          <path d="M12 11c0-4 3.5-7 8-7 0 4.5-3 7-8 7z" />
          <path d="M8 21h8" />
        </>
      );
    case 'book':
      return (
        <>
          <path d="M4 5.5A2.5 2.5 0 016.5 3H12v17H6.5A2.5 2.5 0 004 22V5.5z" />
          <path d="M20 5.5A2.5 2.5 0 0017.5 3H12v17h5.5a2.5 2.5 0 012.5 2V5.5z" />
        </>
      );
  }
}
