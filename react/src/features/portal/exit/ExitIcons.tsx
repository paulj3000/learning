import type { ReactNode } from 'react';
import type { StandardExitKind } from '../destinations/standardExits';

/**
 * D-NAV-16: one picture per standard exit kind, drawn in code (paths by LAI 07; no asset, no
 * dependency). Decorative: the visible text label is the accessible name. Each has its own
 * outline, so the kinds never rely on colour alone.
 */
const PATHS: Record<StandardExitKind, ReactNode> = {
  // A curved return arrow: a step back within the adventure.
  previous: (
    <>
      <path d="M9 14L4 9l5-5" />
      <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
    </>
  ),
  // A straight left arrow: back to the Realm.
  realm: (
    <>
      <path d="M20 12H4" />
      <path d="M10 6l-6 6 6 6" />
    </>
  ),
  // An anchor: Welcome Harbor.
  harbor: (
    <>
      <circle cx="12" cy="4.5" r="2" />
      <path d="M12 6.5V21" />
      <path d="M8 10h8" />
      <path d="M5 14a7 7 0 0 0 14 0" />
      <path d="M3 15.5L5 13.5l2 2" />
      <path d="M17 15.5l2-2 2 2" />
    </>
  ),
  // A boat sailing away: leaving the island.
  leave: (
    <>
      <path d="M6 16h15l-2.5 4h-10z" />
      <path d="M13 16V4" />
      <path d="M13 5.5l6 8.5h-6" />
      <path d="M2 9h4" />
      <path d="M3 12.5h3" />
    </>
  ),
};

export function ExitIcon({ kind }: { kind: StandardExitKind }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="1.5em"
      height="1.5em"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      data-exit-icon={kind}
    >
      {PATHS[kind]}
    </svg>
  );
}
