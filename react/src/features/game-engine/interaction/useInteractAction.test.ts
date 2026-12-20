// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useInteractAction } from './useInteractAction';
import type { EngineRuntime } from '@lai/game-engine/core';
import { InteractableRegistryService } from '@lai/game-engine/interaction';
import { ChestsService, DoorsService, TriggersService } from '@lai/game-engine';

function makeMockRuntime(): EngineRuntime & { services: { registry: Map<string, unknown> } } {
  const registry = new Map<string, unknown>();
  return {
    services: {
      registry,
      get: (token: { id: string }) => registry.get(token.id),
      require: (token: { id: string }) => {
        const v = registry.get(token.id);
        if (!v) throw new Error(`Service ${token.id} not found`);
        return v;
      },
      has: (token: { id: string }) => registry.has(token.id),
      provide: vi.fn(),
      ids: () => [...registry.keys()],
      clear: () => registry.clear(),
    },
  } as unknown as EngineRuntime & { services: { registry: Map<string, unknown> } };
}

describe('useInteractAction', () => {
  let runtime: ReturnType<typeof makeMockRuntime>;

  beforeEach(() => {
    runtime = makeMockRuntime();
  });

  it('dispatches open to ChestsService for CHEST type', () => {
    const requestOpen = vi.fn().mockReturnValue('OPENING');
    runtime.services.registry.set(ChestsService.id, { requestOpen });

    const { result } = renderHook(() => useInteractAction({ runtime, bindKeyboard: false }));
    act(() => {
      result.current.handleInteract('chest.a', 'CHEST');
    });

    expect(requestOpen).toHaveBeenCalledWith('chest.a');
  });

  it('dispatches open to DoorsService for DOOR type', () => {
    const requestOpen = vi.fn().mockReturnValue('OPENING');
    runtime.services.registry.set(DoorsService.id, { requestOpen });

    const { result } = renderHook(() => useInteractAction({ runtime, bindKeyboard: false }));
    act(() => {
      result.current.handleInteract('door.b', 'DOOR');
    });

    expect(requestOpen).toHaveBeenCalledWith('door.b');
  });

  it('dispatches toggle to TriggersService for SWITCH type', () => {
    const toggle = vi.fn().mockReturnValue('TOGGLED');
    runtime.services.registry.set(TriggersService.id, { toggle });

    const { result } = renderHook(() => useInteractAction({ runtime, bindKeyboard: false }));
    act(() => {
      result.current.handleInteract('switch.a', 'SWITCH');
    });

    expect(toggle).toHaveBeenCalledWith('switch.a');
  });

  it('calls onActionResult with id, type, result', () => {
    const onActionResult = vi.fn();
    const requestOpen = vi.fn().mockReturnValue('OPENING');
    runtime.services.registry.set(ChestsService.id, { requestOpen });

    const { result } = renderHook(() =>
      useInteractAction({ runtime, onActionResult, bindKeyboard: false }),
    );
    act(() => {
      result.current.handleInteract('chest.a', 'CHEST');
    });

    expect(onActionResult).toHaveBeenCalledWith('chest.a', 'CHEST', 'OPENING');
  });

  it('reports result to InteractableRegistryService', () => {
    const reportResult = vi.fn();
    const focusedId = vi.fn().mockReturnValue('chest.a');
    const snapshot = vi.fn().mockReturnValue([]);
    runtime.services.registry.set(InteractableRegistryService.id, {
      reportResult,
      focusedId,
      snapshot,
    });
    const requestOpen = vi.fn().mockReturnValue('OPENING');
    runtime.services.registry.set(ChestsService.id, { requestOpen });

    const { result } = renderHook(() => useInteractAction({ runtime, bindKeyboard: false }));
    act(() => {
      result.current.handleInteract('chest.a', 'CHEST');
    });

    expect(reportResult).toHaveBeenCalledWith('chest.a', 'OPENING', 'INTERACTING');
  });

  it('returns SERVICE_UNAVAILABLE when service is missing', () => {
    const onActionResult = vi.fn();
    const { result } = renderHook(() =>
      useInteractAction({ runtime, onActionResult, bindKeyboard: false }),
    );
    act(() => {
      result.current.handleInteract('chest.x', 'CHEST');
    });
    expect(onActionResult).toHaveBeenCalledWith('chest.x', 'CHEST', 'SERVICE_UNAVAILABLE');
  });

  it('returns ACTION_REQUESTED for GENERIC types', () => {
    const onActionResult = vi.fn();
    const { result } = renderHook(() =>
      useInteractAction({ runtime, onActionResult, bindKeyboard: false }),
    );
    act(() => {
      result.current.handleInteract('sign.a', 'SIGN');
    });
    expect(onActionResult).toHaveBeenCalledWith('sign.a', 'SIGN', 'ACTION_REQUESTED');
  });

  it('does nothing when runtime is null', () => {
    const onActionResult = vi.fn();
    const { result } = renderHook(() =>
      useInteractAction({ runtime: null, onActionResult, bindKeyboard: false }),
    );
    act(() => {
      result.current.handleInteract('chest.a', 'CHEST');
    });
    expect(onActionResult).not.toHaveBeenCalled();
  });
});
