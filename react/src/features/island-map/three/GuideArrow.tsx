import { useEffect, useState } from 'react';
import styles from './GuideArrow.module.css';
import type { GuideBearing } from './runtime/visual/guideMarker';

export interface GuideArrowProps {
  /** The engine's bearing to the marked activity (`engine.guide.bearing`). */
  bearing: () => GuideBearing | null;
  /** How often to read it, in milliseconds. A few times a second is plenty for a hint. */
  intervalMs?: number;
}

/** How far from the centre the arrow sits, as a share of the stage's half-size. */
const EDGE = 0.86;

/**
 * GitHub #221: a small arrow on the edge of the stage pointing toward the child's next activity
 * while it is off screen. Compact, never covers the middle of the play area, never takes a tap
 * (`pointer-events: none`), and has no motion of its own. It is a visual cue only: the Hint
 * button says the same thing in words, for screen readers too, so the arrow is hidden from them.
 */
export function GuideArrow({ bearing, intervalMs = 150 }: GuideArrowProps) {
  const [current, setCurrent] = useState<GuideBearing | null>(null);
  useEffect(() => {
    const read = () => {
      const next = bearing();
      setCurrent((previous) =>
        previous?.onScreen === next?.onScreen &&
        Math.abs((previous?.angle ?? 0) - (next?.angle ?? 0)) < 0.05 &&
        Boolean(previous) === Boolean(next)
          ? previous
          : next,
      );
    };
    read();
    const timer = window.setInterval(read, intervalMs);
    return () => window.clearInterval(timer);
  }, [bearing, intervalMs]);
  if (!current || current.onScreen) return null;
  // 0 is up, clockwise: x right, y down on screen.
  const left = 50 + Math.sin(current.angle) * EDGE * 50;
  const top = 50 - Math.cos(current.angle) * EDGE * 50;
  return (
    <div
      className={styles.arrow}
      data-hud="guide-arrow"
      aria-hidden="true"
      style={{
        left: `${left}%`,
        top: `${top}%`,
        transform: `translate(-50%, -50%) rotate(${current.angle}rad)`,
      }}
    >
      ▲
    </div>
  );
}
