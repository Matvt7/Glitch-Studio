import type { ReactNode } from 'react';

const paths: Record<string, ReactNode> = {
  upload: (
    <>
      <path d="M7 10V3m0 0L4 6m3-3l3 3" />
      <path d="M3 11v2a1 1 0 001 1h6a1 1 0 001-1v-2" />
    </>
  ),
  download: (
    <>
      <path d="M7 3v7m0 0l3-3m-3 3L4 7" />
      <path d="M3 11v2a1 1 0 001 1h6a1 1 0 001-1v-2" />
    </>
  ),
  undo: (
    <>
      <path d="M4 6H2V4" />
      <path d="M2.5 6A5.5 5.5 0 1112 10.5" />
    </>
  ),
  redo: (
    <>
      <path d="M10 6h2V4" />
      <path d="M11.5 6A5.5 5.5 0 102 10.5" />
    </>
  ),
  dice: (
    <>
      <rect x="2" y="2" width="10" height="10" />
      <path d="M5 5h.01M9 5h.01M5 9h.01M9 9h.01M7 7h.01" strokeWidth="2.4" />
    </>
  ),
  shuffle: (
    <>
      <path d="M2 4h2l6 6h2" />
      <path d="M2 10h2l2-2" />
      <path d="M8 6l2-2h2" />
      <path d="M11 2l2 2-2 2M11 8l2 2-2 2" />
    </>
  ),
  gear: (
    <>
      <circle cx="7" cy="7" r="2" />
      <path d="M7 1.5v1.6M7 10.9v1.6M1.5 7h1.6M10.9 7h1.6M3.1 3.1l1.1 1.1M9.8 9.8l1.1 1.1M10.9 3.1L9.8 4.2M4.2 9.8l-1.1 1.1" />
    </>
  ),
  eye: (
    <>
      <path d="M1 7s2.2-4 6-4 6 4 6 4-2.2 4-6 4-6-4-6-4z" />
      <circle cx="7" cy="7" r="1.6" />
    </>
  ),
  eyeOff: (
    <>
      <path d="M1 7s2.2-4 6-4c1.2 0 2.3.4 3.2 1M13 7s-2.2 4-6 4c-1.2 0-2.3-.4-3.2-1" />
      <path d="M2 2l10 10" />
    </>
  ),
  lock: (
    <>
      <rect x="3" y="6" width="8" height="6" />
      <path d="M5 6V4.5a2 2 0 014 0V6" />
    </>
  ),
  unlock: (
    <>
      <rect x="3" y="6" width="8" height="6" />
      <path d="M5 6V4.5a2 2 0 013.8-.8" />
    </>
  ),
  plus: <path d="M7 2v10M2 7h10" />,
  trash: (
    <>
      <path d="M2 4h10M5.5 4V2.5h3V4M3.5 4l.6 8h5.8l.6-8" />
      <path d="M5.8 6.5v3.5M8.2 6.5v3.5" />
    </>
  ),
  copy: (
    <>
      <rect x="2" y="2" width="7" height="7" />
      <path d="M5 12h7V5" />
    </>
  ),
  reset: (
    <>
      <path d="M2.8 4.2A5 5 0 111.8 8" />
      <path d="M1.5 3v3h3" />
    </>
  ),
  chevronDown: <path d="M3 5l4 4 4-4" />,
  chevronUp: <path d="M3 9l4-4 4 4" />,
  arrowUp: <path d="M7 12V2M3 6l4-4 4 4" />,
  arrowDown: <path d="M7 2v10M3 8l4 4 4-4" />,
  close: <path d="M2 2l10 10M12 2L2 12" />,
  zoomIn: (
    <>
      <circle cx="6" cy="6" r="4" />
      <path d="M9 9l4 4M6 4v4M4 6h4" />
    </>
  ),
  zoomOut: (
    <>
      <circle cx="6" cy="6" r="4" />
      <path d="M9 9l4 4M4 6h4" />
    </>
  ),
  compare: (
    <>
      <rect x="2" y="2" width="10" height="10" />
      <path d="M7 2v10M2 7h10" />
    </>
  ),
  sliders: (
    <>
      <path d="M2 4h4M8 4h4M2 10h2M6 10h6" />
      <rect x="5" y="2.5" width="2" height="3" />
      <rect x="7" y="8.5" width="2" height="3" />
    </>
  ),
  layers: (
    <>
      <path d="M7 2l5 3-5 3-5-3 5-3z" />
      <path d="M2 8l5 3 5-3" />
      <path d="M2 10.5l5 3 5-3" />
    </>
  ),
  preset: (
    <>
      <rect x="2" y="2" width="4" height="4" />
      <rect x="8" y="2" width="4" height="4" />
      <rect x="2" y="8" width="4" height="4" />
      <rect x="8" y="8" width="4" height="4" />
    </>
  ),
  save: (
    <>
      <path d="M2 2h8l2 2v8H2V2z" />
      <path d="M4 2v4h5V2M4 12V8h6v4" />
    </>
  ),
  search: (
    <>
      <circle cx="6" cy="6" r="4" />
      <path d="M9 9l4 4" />
    </>
  ),
  warning: (
    <>
      <path d="M7 2L1.5 12h11L7 2z" />
      <path d="M7 6v3M7 10.5v.3" />
    </>
  ),
};

export type IconName = keyof typeof paths;

export function Icon({
  name,
  size = 14,
  className,
}: {
  name: IconName;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 14 14"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="square"
      strokeLinejoin="miter"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {paths[name]}
    </svg>
  );
}
