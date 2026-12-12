import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { UNSAFE_DataRouterContext, useBlocker, useNavigate } from 'react-router-dom';
import { createExitCoordinator, type ExitParticipant } from './exitCoordinator';
import { portalPath, realmExplorerPath, type LeftIslandState } from './adventureRoutes';
import { isAuthPath, isSafeInAppPath } from '../destinations/safePath';
import { LeaveIslandConfirm } from './LeaveIslandConfirm';
import { UnsavedWorkConfirm } from './UnsavedWorkConfirm';
import { leaveFullscreenForDialog, returnToFullscreen } from './dialogFullscreen';
import {
  UNSAVED_WORK_DEFAULTS,
  createUnsavedWorkRegistry,
  guardedLinkPath,
  shouldBlockHistoryPop,
  unsavedWorkBypassed,
  type UnsavedWork,
} from './unsavedWork';

/**
 * Where an exit goes: the child's Realm Explorer ("Leave island", AP-03), or the
 * parent space (the adult exit, which has no check since the owner's
 * 2026-11-10 decision).
 */
export type IslandExitDestination =
  | 'island-explorer'
  | 'parent-space'
  /**
   * D-NAV-16: one of the standard exits (`standardExits`): a Realm page, the harbor, or a step
   * back. The href comes from `portalPath` or `safeReturnPath`, never from the referrer.
   */
  | { href: string };

/** An overlay's own step back (D-NAV-16): closing it, never a navigation and never a save. */
export interface OverlayPreviousExit {
  label: string;
  onSelect(): void;
}

export interface IslandExit {
  /**
   * Start leaving: confirm if something is mid-way, then save and go to the
   * destination (the Realm Explorer unless told otherwise).
   */
  requestLeave(destination?: IslandExitDestination): void;
  /** True between the tap and the navigation, while saves flush. */
  isLeaving: boolean;
  /** For participants: register with `useExitParticipant` instead of calling this. */
  register(participant: ExitParticipant): () => void;
  /** The child whose island this is, for the standard exits' hrefs. */
  childId: string;
  /** The open overlay's step back, if one registered (`useRegisterPreviousExit`). */
  overlayPrevious: OverlayPreviousExit | null;
  /** For overlays: register with `useRegisterPreviousExit` instead of calling this. */
  registerPrevious(previous: OverlayPreviousExit): () => void;
  /** For activities: register with `useRegisterUnsavedWork` instead of calling this. */
  registerUnsavedWork(read: () => UnsavedWork): () => void;
  /**
   * Navigate from code (an adventure start, a walk-in door) through the unsaved-work warning.
   * Prefer `useGuardedNavigate`, which also works outside child mode.
   */
  requestNavigate(path: string): void;
}

const IslandExitContext = createContext<IslandExit | null>(null);

interface IslandExitProviderProps {
  childId: string;
  children: ReactNode;
  /** Test seam: how long a slow save may hold the exit. */
  saveTimeoutMs?: number;
}

/**
 * One exit per child-mode screen (AP-04), provided by `IslandLayout` so every
 * island, place, 3D area and adventure shares it, and the 3D stage can offer
 * the same button inside full screen.
 *
 * Leaving is navigation, never a learning check: there is no arithmetic,
 * quiz or other challenge anywhere on this path. The adult exit to the
 * parent space uses the same path (save, confirm only mid-encounter) and,
 * by the owner's decision of 2026-11-10, has no check either.
 */
export function IslandExitProvider({ childId, children, saveTimeoutMs }: IslandExitProviderProps) {
  const navigate = useNavigate();
  const coordinator = useMemo(() => createExitCoordinator(), []);
  const [confirming, setConfirming] = useState(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const leavingRef = useRef(false);
  const destinationRef = useRef<IslandExitDestination>('island-explorer');
  // A stack, so a panel that opens over another and closes again restores the one below it.
  const [previousStack, setPreviousStack] = useState<
    readonly { id: number; exit: OverlayPreviousExit }[]
  >([]);
  const previousId = useRef(0);
  // LAI-NAV-16g: unsaved work, in memory only; cleared when the child changes or the island goes.
  const unsaved = useMemo(() => createUnsavedWorkRegistry(), []);
  /**
   * The open warning. `go` continues to the place the child chose; `stay` cancels it (16h: it
   * also releases a held Back or Forward). Exactly one of them runs, once (LAI 12 B2).
   */
  const [warning, setWarning] = useState<{ work: UnsavedWork; go(): void; stay(): void } | null>(
    null,
  );
  const warningRef = useRef(warning);
  warningRef.current = warning;
  /**
   * Bumped whenever a pending move must not happen any more: the warning closes, the child
   * changes, or the island unmounts (sign-out, expiry). Every async continuation checks it
   * (LAI 12 B5, M1), so nothing navigates late.
   */
  const epoch = useRef(0);
  const closeWarning = useCallback((then: 'go' | 'stay') => {
    const open = warningRef.current;
    epoch.current += 1;
    setWarning(null);
    if (open) open[then]();
  }, []);
  useEffect(() => {
    epoch.current += 1;
    return () => {
      // A child switch or unmount: release anything held, forget every registration.
      epoch.current += 1;
      warningRef.current?.stay();
      warningRef.current = null;
      setWarning(null);
      unsaved.clear();
      leavingRef.current = false;
    };
  }, [unsaved, childId]);
  const openWarning = useCallback(
    (work: UnsavedWork, go: () => void, stay: () => void = () => {}) => {
      let settled = false;
      const once = (action: () => void) => () => {
        if (settled) return;
        settled = true;
        action();
      };
      epoch.current += 1;
      setWarning({ work, go: once(go), stay: once(stay) });
    },
    [],
  );

  const leaveNow = useCallback(async () => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    setConfirming(false);
    setIsLeaving(true);
    const started = epoch.current;
    const bypassedAtStart = unsavedWorkBypassed();
    // Never rejects and never hangs (see exitCoordinator.ts).
    await coordinator.saveAll({ timeoutMs: saveTimeoutMs });
    // LAI 12 B5: the island went (sign-out, expiry) or the child changed while saving: stay put.
    // B3 (a): a sign-out or expiry that began during the save (the guards became bypassed) counts
    // the same, even before the island unmounts, so its redirect is never followed by a late move.
    if (started !== epoch.current || (!bypassedAtStart && unsavedWorkBypassed())) {
      leavingRef.current = false;
      setIsLeaving(false);
      return;
    }
    const destination = destinationRef.current;
    if (destination === 'parent-space') {
      navigate('/home');
      return;
    }
    if (typeof destination === 'object') {
      // LAI 08: the context guards itself: only this child's own in-app pages, else the Explorer.
      const root = portalPath(childId, { kind: 'island-explorer' });
      const href = destination.href;
      const ownPage = isSafeInAppPath(href) && (href === root || href.startsWith(`${root}/`));
      leavingRef.current = false;
      setIsLeaving(false);
      navigate(ownPage ? href : realmExplorerPath(childId));
      return;
    }
    const state: LeftIslandState = { leftIsland: true };
    navigate(realmExplorerPath(childId), { state });
  }, [childId, coordinator, navigate, saveTimeoutMs]);

  const requestLeave = useCallback(
    (destination: IslandExitDestination = 'island-explorer') => {
      if (leavingRef.current) return;
      destinationRef.current = destination;
      // LAI-NAV-16g: unsaved work first, in the activity's words; "leave" then goes to the place
      // the child chose (one warning, never two).
      const work = unsaved.dirty();
      if (work) {
        openWarning(work, () => void leaveNow());
        return;
      }
      if (coordinator.needsConfirm()) {
        setConfirming(true);
        return;
      }
      void leaveNow();
    },
    [coordinator, leaveNow, openWarning, unsaved],
  );

  // LAI-NAV-16h: browser Back and Forward, held only under the app's data router (below).
  const dataRouter = useContext(UNSAFE_DataRouterContext) !== null;
  const isDirty = useCallback(() => unsaved.dirty() !== null, [unsaved]);
  /**
   * The held Back or Forward the open warning answers, or null when the warning came from a link,
   * an exit or code (REV-02 a, b). Cleared before it is acted on, so it acts once.
   */
  const heldRef = useRef<HeldMove | null>(null);
  const onHistoryHeld = useCallback(
    (held: HeldMove) => {
      const work = unsaved.dirty();
      if (!work) {
        held.proceed();
        return;
      }
      if (warningRef.current) {
        if (heldRef.current) {
          // REV-02 b and P3-6: another Back or Forward while the same warning is open (even while
          // "finish first" runs). One dialog, kept as it is, and its answer still applies to the
          // move the child was first asked about: Leave replays that move's own target, so a
          // Back then a Forward never turns Leave into the Forward. The router holds the newer
          // move meanwhile; Keep releases whatever it holds.
          return;
        } else {
          // The child is answering another warning: this move is not held behind it.
          held.reset();
        }
        return;
      }
      heldRef.current = held;
      const take = () => {
        const move = heldRef.current;
        heldRef.current = null;
        return move;
      };
      openWarning(
        work,
        () => take()?.proceed(),
        () => take()?.reset(),
      );
    },
    [openWarning, unsaved],
  );
  /**
   * REV-02 a: the router let go of the held move without us (another navigation, a redirect). The
   * warning that answered it closes with neither choice run, so a later Leave can never replay a
   * stale move.
   */
  const onHistoryReleased = useCallback(() => {
    if (!heldRef.current) return;
    heldRef.current = null;
    epoch.current += 1;
    warningRef.current = null;
    setWarning(null);
  }, []);

  /**
   * LAI 12 N1: a move an activity or the 3D view makes in code (an adventure start, a walk-in
   * door), guarded like a link: the warning first while work is unsaved, else straight there.
   */
  const requestNavigate = useCallback(
    (path: string) => {
      if (leavingRef.current) return;
      // LAI 08: the same check as a link click; anything else is not followed (stay put).
      if (!isSafeInAppPath(path)) return;
      const work = unsaved.dirty();
      if (!work || isAuthPath(path)) {
        navigate(path);
        return;
      }
      openWarning(work, () => navigate(path));
    },
    [navigate, openWarning, unsaved],
  );

  // LAI-NAV-16g: ordinary in-app links (a Place card, an anchor portal, a menu link) while work
  // is unsaved. A router redirect (sign-out, session expiry) is not a click and always passes.
  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (leavingRef.current) return;
      const work = unsaved.dirty();
      if (!work) return;
      const { pathname, search, hash } = window.location;
      const path = guardedLinkPath(event, `${pathname}${search}${hash}`);
      if (!path || !isSafeInAppPath(path)) return;
      event.preventDefault();
      event.stopPropagation();
      openWarning(work, () => navigate(path));
    }
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [navigate, openWarning, unsaved]);

  // LAI-NAV-16g: a reload or tab close asks the browser's own question, only while work is unsaved.
  useEffect(() => {
    function onBeforeUnload(event: BeforeUnloadEvent) {
      if (!unsaved.dirty()) return;
      event.preventDefault();
      event.returnValue = '';
    }
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [unsaved]);

  const registerPrevious = useCallback((exit: OverlayPreviousExit) => {
    previousId.current += 1;
    const id = previousId.current;
    setPreviousStack((stack) => [...stack, { id, exit }]);
    return () => setPreviousStack((stack) => stack.filter((entry) => entry.id !== id));
  }, []);
  const overlayPrevious = previousStack.at(-1)?.exit ?? null;

  /**
   * LAI 12 M3: a dialog renders beside the island, outside any full-screen element, and the island
   * is inert behind it. A full-screen 3D stage would otherwise show a frozen game and no dialog, so
   * full screen ends before any of this provider's dialogs is painted (the leave confirm and the
   * unsaved-work warning alike). `inert` follows `dialogOpen`, so every close path clears it.
   */
  const dialogOpen = warning !== null || confirming;
  /**
   * Owner decision P3-2, option A: the element this provider took out of full screen for the open
   * dialog, if it did. Only Keep uses it; every other close (Leave, a save, navigation, a failed
   * save, a bypass, a child switch, unmount) drops it, so nothing else re-enters full screen.
   */
  const fullscreenToRestore = useRef<Element | null>(null);
  useLayoutEffect(() => {
    if (!dialogOpen) {
      fullscreenToRestore.current = null;
      return;
    }
    const left = leaveFullscreenForDialog();
    if (left) fullscreenToRestore.current = left;
  }, [dialogOpen]);
  useEffect(
    () => () => {
      fullscreenToRestore.current = null;
    },
    [childId],
  );
  /** Keep's half of P3-2: runs inside the Keep tap, before the dialog closes. */
  const keepFullscreen = useCallback(() => {
    const element = fullscreenToRestore.current;
    fullscreenToRestore.current = null;
    if (element && !unsavedWorkBypassed()) returnToFullscreen(element);
  }, []);

  const value = useMemo<IslandExit>(
    () => ({
      requestLeave,
      isLeaving,
      register: coordinator.register,
      childId,
      overlayPrevious,
      registerPrevious,
      registerUnsavedWork: unsaved.register,
      requestNavigate,
    }),
    [
      childId,
      coordinator,
      isLeaving,
      overlayPrevious,
      registerPrevious,
      requestLeave,
      requestNavigate,
      unsaved,
    ],
  );

  return (
    <IslandExitContext.Provider value={value}>
      {/*
        Keyed to the child: on a child switch everything below starts fresh, so no activity's state
        (a draft included) can show to another child (LAI 08; LAI 12 N3). Inert behind a dialog
        (LAI 12 M1); `display: contents` keeps the layout as it was.
      */}
      {dataRouter ? (
        <HistoryBlocker isDirty={isDirty} onHeld={onHistoryHeld} onReleased={onHistoryReleased} />
      ) : null}
      <div key={childId} style={{ display: 'contents' }} inert={dialogOpen ? true : undefined}>
        {children}
      </div>
      {confirming ? (
        <LeaveIslandConfirm
          leavingIsland={typeof destinationRef.current !== 'object'}
          onLeave={() => void leaveNow()}
          onStay={() => {
            keepFullscreen();
            setConfirming(false);
          }}
        />
      ) : null}
      {warning ? (
        <UnsavedWorkConfirm
          prompt={warning.work}
          onKeep={() => {
            keepFullscreen();
            closeWarning('stay');
          }}
          onLeave={() => closeWarning('go')}
          onSave={
            warning.work.save
              ? () => {
                  const run = warning.work.save?.run;
                  // M1: if the child keeps the work (Keep, Escape) or the island goes while this
                  // runs, the epoch moves on and the result is ignored: no late navigation.
                  const started = epoch.current;
                  void Promise.resolve()
                    .then(() => run?.())
                    .then(
                      () => {
                        // B3 (a): not after a sign-out or expiry has begun either (the warning
                        // only opens while the guards are on, so a bypass now began during the save).
                        if (started === epoch.current && !unsavedWorkBypassed()) {
                          closeWarning('go');
                        } else if (started === epoch.current) {
                          closeWarning('stay');
                        }
                      },
                      // The activity shows its own message; the child stays with the work.
                      () => {
                        if (started === epoch.current) closeWarning('stay');
                      },
                    );
                }
              : undefined
          }
        />
      ) : null}
    </IslandExitContext.Provider>
  );
}

/**
 * LAI-NAV-16h (owner decision 16h; LAI 12 B1): the island's one `useBlocker`. It holds a browser
 * Back or Forward only when `shouldBlockHistoryPop` says so (a POP, while dirty, not bypassed,
 * not to an account page, not within the page). Pushes and replaces are never held, so sign-out,
 * expiry and every other redirect pass. It adds no history entries of its own: the router undoes
 * the held move and `proceed` replays it, so there are no loops or duplicates. A move held when
 * the island unmounts (sign-out, expiry, child switch) is reset, so history is never stuck.
 */
interface HeldMove {
  proceed(): void;
  reset(): void;
}

function HistoryBlocker({
  isDirty,
  onHeld,
  onReleased,
}: {
  isDirty(): boolean;
  onHeld(held: HeldMove): void;
  /** The router let go of a reported move without `proceed` or `reset` from us. */
  onReleased(): void;
}) {
  const blocker = useBlocker(({ historyAction, currentLocation, nextLocation }) =>
    shouldBlockHistoryPop(
      { historyAction, currentLocation, nextLocation },
      { bypassed: unsavedWorkBypassed(), dirty: isDirty() },
    ),
  );
  const latest = useRef(blocker);
  useEffect(() => {
    latest.current = blocker;
  });
  // Report each held move once; another Back while one is held updates the same warning. Acting
  // on a move checks the router still holds one, so nothing stale is replayed (REV-02 a).
  const reported = useRef<typeof blocker | null>(null);
  useEffect(() => {
    if (blocker.state !== 'blocked') {
      if (reported.current !== null && blocker.state === 'unblocked') onReleased();
      reported.current = null;
      return;
    }
    if (reported.current === blocker) return;
    reported.current = blocker;
    // `proceed` is this move's own (React Router keeps its target and distance with it), so a
    // later held move cannot redirect it (P3-6); it acts only while the router still holds a move.
    // `reset` releases whatever the router holds now.
    const own = blocker;
    onHeld({
      proceed: () => {
        if (latest.current.state === 'blocked') own.proceed();
      },
      reset: () => {
        if (latest.current.state === 'blocked') latest.current.reset();
      },
    });
  }, [blocker, onHeld, onReleased]);
  useEffect(
    () => () => {
      if (latest.current.state === 'blocked') latest.current.reset();
    },
    [],
  );
  return null;
}

/** The exit, or `null` outside child mode (an admin preview, a bare test render). */
export function useIslandExit(): IslandExit | null {
  return useContext(IslandExitContext);
}

/**
 * Registers something that must be saved, or confirmed, before leaving. The
 * latest `save`/`needsConfirm` are always used, so callers can pass inline
 * functions without re-registering on every render.
 */
export function useExitParticipant(participant: ExitParticipant): void {
  const exit = useIslandExit();
  const latest = useRef(participant);
  useEffect(() => {
    latest.current = participant;
  });
  const register = exit?.register;
  useEffect(() => {
    if (!register) return undefined;
    return register({
      save: () => latest.current.save(),
      needsConfirm: () => latest.current.needsConfirm?.() ?? false,
    });
  }, [register]);
}

/**
 * D-NAV-16: an overlay (a story panel inside a 3D scene) offers its own step back while it is
 * open: "Back to <scene>" closes it, with no save and no navigation. Unregistered on unmount, and
 * re-registered when the label or callback changes, so a closed panel leaves nothing behind.
 */
export function useRegisterPreviousExit(previous: OverlayPreviousExit | null): void {
  const exit = useIslandExit();
  const latest = useRef(previous);
  useEffect(() => {
    latest.current = previous;
  });
  const registerPrevious = exit?.registerPrevious;
  const label = previous?.label ?? null;
  useEffect(() => {
    if (!registerPrevious || label === null) return undefined;
    return registerPrevious({ label, onSelect: () => latest.current?.onSelect() });
  }, [registerPrevious, label]);
}

/**
 * LAI-NAV-16g: an activity with work that leaving would lose. Pass `dirty` and, optionally, the
 * warning's words and a "finish first" action; the engine decides when to warn (every standard
 * exit, ordinary in-app links and in-world portals, reloads and tab closes) and where the child
 * goes after. Nothing is stored or sent: the latest values are read from memory when needed.
 */
export function useRegisterUnsavedWork(work: { dirty: boolean } & Partial<UnsavedWork>): void {
  const exit = useIslandExit();
  const latest = useRef(work);
  useEffect(() => {
    latest.current = work;
  });
  const registerUnsavedWork = exit?.registerUnsavedWork;
  // Re-registers after a child switch, which clears the registry (LAI 08).
  const childId = exit?.childId;
  useEffect(() => {
    if (!registerUnsavedWork) return undefined;
    return registerUnsavedWork(() => ({ ...UNSAVED_WORK_DEFAULTS, ...latest.current }));
  }, [registerUnsavedWork, childId]);
}

/**
 * LAI 12 N1: `navigate` for in-world and activity code. Inside an island it asks the unsaved-work
 * warning first (and goes straight there when nothing is unsaved); elsewhere it is plain
 * `navigate`. Pushes only: redirects (sign-out, expiry) keep using `<Navigate>`.
 */
export function useGuardedNavigate(): (path: string) => void {
  const exit = useIslandExit();
  const navigate = useNavigate();
  const requestNavigate = exit?.requestNavigate;
  return useCallback(
    (path: string) => (requestNavigate ? requestNavigate(path) : navigate(path)),
    [navigate, requestNavigate],
  );
}
