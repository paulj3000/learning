/**
 * React hook: provides access to the World Clock API and LWE context from within a GameHost.
 *
 * Returns null until the engine runtime is ready.  The runtime is provided via
 * the EngineRuntimeContext (see GameHost).
 */

import { useCallback, useEffect, useState } from 'react';
import type { WorldClockApi, LweNpcContext } from '@lai/game-engine';
import { WorldClockService, LweNpcContextService } from '@lai/game-engine';
import type { EngineRuntime } from '@lai/game-engine/core';

export interface LivingWorldState {
  clock: WorldClockApi | null;
  npcContext: LweNpcContext | null;
}

/** Returns LWE services from an engine runtime.  Pass null until runtime is ready. */
export function useLivingWorld(runtime: EngineRuntime | null): LivingWorldState {
  const [state, setState] = useState<LivingWorldState>({
    clock: null,
    npcContext: null,
  });

  useEffect(() => {
    if (!runtime) {
      setState({ clock: null, npcContext: null });
      return;
    }

    const clock = runtime.services.get(WorldClockService) ?? null;
    const npcContextPort = runtime.services.get(LweNpcContextService) ?? null;

    setState({
      clock,
      npcContext: npcContextPort?.getContext() ?? null,
    });

    if (!npcContextPort) return;

    const unsub = npcContextPort.subscribe((ctx) => {
      setState((prev) => ({ ...prev, npcContext: ctx }));
    });

    return unsub;
  }, [runtime]);

  return state;
}
