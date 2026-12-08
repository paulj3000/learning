import { useInRouterContext, useLocation, useSearchParams } from 'react-router-dom';
import { PortalButton } from '../ui';
import { standardExits, type StandardExit } from '../destinations/standardExits';
import { ExitIcon } from './ExitIcons';
import { LEAVE_ISLAND_COPY } from './copy';
import { useIslandExit } from './IslandExitContext';

const TONES = {
  previous: 'quiet',
  realm: 'quiet',
  harbor: 'ocean',
  leave: 'coral',
} as const;

/**
 * D-NAV-16: the standard exits, the same controls in the same order on every child-mode page
 * (the top bar) and inside the 3D stage in full screen. Built from `standardExits`, so a new
 * realm or destination gets them with no code of its own.
 *
 * Every exit is a button, reachable by keyboard and at least 48px tall for a tablet finger. Each
 * goes through the island's one exit (`IslandExitProvider`): pending saves are flushed (bounded,
 * never trapping the child), a plain confirm appears only mid-encounter, and nothing is ended,
 * completed or abandoned. An overlay's step back only closes the overlay. No exit waits for an
 * activity to be finished. Renders nothing outside child mode.
 */
export function StandardExitControls() {
  const exit = useIslandExit();
  const inRouter = useInRouterContext();
  // Outside child mode (an admin preview, a bare render) there is nothing to leave.
  if (!exit || !inRouter) return null;
  return <ExitRow />;
}

function ExitRow() {
  const exit = useIslandExit();
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  if (!exit) return null;
  const exits = standardExits({
    childId: exit.childId,
    pathname,
    carriedReturn: searchParams.get('returnTo'),
    overlay: exit.overlayPrevious ? { label: exit.overlayPrevious.label } : null,
  });

  function choose(choice: StandardExit) {
    if (!exit) return;
    if (choice.href === null) {
      exit.overlayPrevious?.onSelect();
      return;
    }
    exit.requestLeave(choice.kind === 'leave' ? 'island-explorer' : { href: choice.href });
  }

  return (
    <ul
      aria-label="Ways back"
      className="m-0 flex list-none flex-wrap items-center gap-2 p-0"
      data-standard-exits=""
    >
      {exits.map((choice) => (
        <li key={choice.kind}>
          <PortalButton
            tone={TONES[choice.kind]}
            data-exit-kind={choice.kind}
            {...(choice.kind === 'leave' ? { 'data-leave-island': '' } : {})}
            disabled={exit.isLeaving}
            aria-busy={exit.isLeaving || undefined}
            onClick={() => choose(choice)}
          >
            <span className="inline-flex items-center gap-2">
              <ExitIcon kind={choice.kind} />
              <span>
                {choice.kind === 'leave' && exit.isLeaving
                  ? LEAVE_ISLAND_COPY.leaving
                  : choice.label}
              </span>
            </span>
          </PortalButton>
        </li>
      ))}
    </ul>
  );
}
