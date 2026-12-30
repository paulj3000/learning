import { useEffect, useRef, useState } from 'react';
import styles from './AvatarCustomizer.module.css';
import { pendingLook } from './previewLook';
import type { AvatarOptions, AvatarSelection } from './avatarOptions';
import type { ServedAppearance, LoadAsset } from '../npc-manager/engine/servedAppearance';

/** The slice of LAI-10's preview handle this component uses. */
export interface PreviewHandleLike {
  setAppearance(served: ServedAppearance | null): Promise<unknown>;
  resize(width: number, height: number): void;
  dispose(): void;
}

export type MountPreview = (
  canvas: HTMLCanvasElement,
  source: { baseRef: string; load: LoadAsset },
  options?: { reducedMotion?: boolean; releaseContext?: boolean },
) => Promise<PreviewHandleLike>;

interface AvatarPreviewProps {
  /** The child's served appearance (rig and base model); without one there is nothing to draw. */
  base: ServedAppearance | null;
  options: AvatarOptions;
  selection: AvatarSelection;
  load: LoadAsset;
  mount: MountPreview;
  reducedMotion?: boolean;
}

const SIZE = 220;

/**
 * A live preview of the pending look, drawn by the shared character runtime (CAE-02). The mount
 * is injected, so the picker's tests use a fake and a real renderer is never needed here. If the
 * model cannot be loaded the preview says so in plain words and the choices still work. It owns
 * one canvas and always disposes it.
 */
export function AvatarPreview({
  base,
  options,
  selection,
  load,
  mount,
  reducedMotion,
}: AvatarPreviewProps) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const handleRef = useRef<PreviewHandleLike | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [ready, setReady] = useState(false);
  const baseRef = base?.baseRef ?? null;

  useEffect(() => {
    const box = boxRef.current;
    if (!box || !baseRef) return;
    // A new canvas for every mount: a WebGL context cannot be reused once released, and React's
    // StrictMode mounts twice, so the canvas is never shared between mounts.
    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'A preview of your avatar with the choices you picked');
    box.prepend(canvas);
    let cancelled = false;
    setUnavailable(false);
    setReady(false);
    mount(canvas, { baseRef, load }, { reducedMotion, releaseContext: true })
      .then((handle) => {
        if (cancelled) {
          handle.dispose();
          return;
        }
        handle.resize(SIZE, SIZE);
        handleRef.current = handle;
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) setUnavailable(true);
      });
    return () => {
      cancelled = true;
      handleRef.current?.dispose();
      handleRef.current = null;
      canvas.remove();
    };
  }, [baseRef, load, mount, reducedMotion]);

  useEffect(() => {
    if (!ready || !base || !handleRef.current) return;
    void handleRef.current.setAppearance(pendingLook(base, options, selection));
  }, [ready, base, options, selection]);

  if (!baseRef) return null;
  return (
    <div className={styles.previewBox} ref={boxRef} data-unavailable={unavailable || undefined}>
      {unavailable ? (
        <p role="status">The preview is not ready, but you can still choose.</p>
      ) : null}
    </div>
  );
}
