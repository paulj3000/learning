import type { StepScene } from '../engine/types';
import styles from './StepShell.module.css';

/*
  LAI-NAV-01 (owner QA finding 6): the bridge steps said "look at the bridge" and showed none.
  A code-drawn picture, no asset: LAI 07 confirmed there is no approved 2D bridge, and gave the
  palette from the 3D bay's `bridge-plank` / `bridge-plank-repaired` models and the colour tokens.
  "Missing" never relies on colour alone: a dashed outline plus a "?" marker carry it.
*/
const OLD_PLANK = '#8a6a45';
const REPAIRED_PLANK = '#caa768';
const WATER = '#6cc3e8';
const DEEP_WATER = '#0b5a85';
const OUTLINE = '#06344f';
const MARKER = '#ffd75e';

const PLANK_W = 26;
const PLANK_GAP = 6;
const DECK_H = 64;
const SIDE = 24;
const TOP = 18;

function BridgePicture({ planks, missing, repaired = [] }: Extract<StepScene, { kind: 'bridge' }>) {
  const missingSet = new Set(missing);
  const repairedSet = new Set(repaired);
  const deckW = planks * PLANK_W + (planks - 1) * PLANK_GAP;
  const width = deckW + SIDE * 2;
  const height = DECK_H + TOP * 2 + 14;
  const label =
    missing.length > 0
      ? 'A wooden bridge over the water. Some planks are missing.'
      : 'A wooden bridge over the water. Every plank is in place.';
  return (
    <svg
      className={styles.scenePicture}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={label}
      data-scene="bridge"
      data-missing={missing.length}
    >
      <rect x={0} y={0} width={width} height={height} rx={14} fill={WATER} />
      <rect x={0} y={height - 22} width={width} height={22} fill={DEEP_WATER} opacity={0.55} />
      {/* Posts at each bank. */}
      <rect x={6} y={TOP - 6} width={12} height={DECK_H + 12} rx={3} fill={OLD_PLANK} />
      <rect x={width - 18} y={TOP - 6} width={12} height={DECK_H + 12} rx={3} fill={OLD_PLANK} />
      {/* Rails, so a missing plank still reads as a gap in the bridge, not the end of it. */}
      <rect x={SIDE - 4} y={TOP - 4} width={deckW + 8} height={5} rx={2} fill={OUTLINE} />
      <rect x={SIDE - 4} y={TOP + DECK_H - 1} width={deckW + 8} height={5} rx={2} fill={OUTLINE} />
      {Array.from({ length: planks }, (_, slot) => {
        const x = SIDE + slot * (PLANK_W + PLANK_GAP);
        if (missingSet.has(slot)) {
          return (
            <g key={slot} data-slot="missing">
              <rect
                x={x}
                y={TOP}
                width={PLANK_W}
                height={DECK_H}
                rx={3}
                fill="none"
                stroke={OUTLINE}
                strokeWidth={2.5}
                strokeDasharray="6 4"
              />
              <circle
                cx={x + PLANK_W / 2}
                cy={TOP + DECK_H / 2}
                r={10}
                fill={MARKER}
                stroke={OUTLINE}
                strokeWidth={2}
              />
              <text
                x={x + PLANK_W / 2}
                y={TOP + DECK_H / 2 + 5}
                textAnchor="middle"
                fontSize={14}
                fontWeight={700}
                fill={OUTLINE}
              >
                ?
              </text>
            </g>
          );
        }
        const isRepaired = repairedSet.has(slot);
        return (
          <g key={slot} data-slot={isRepaired ? 'repaired' : 'plank'}>
            <rect
              x={x}
              y={TOP}
              width={PLANK_W}
              height={DECK_H}
              rx={3}
              fill={isRepaired ? REPAIRED_PLANK : OLD_PLANK}
              stroke={OUTLINE}
              strokeWidth={isRepaired ? 2.5 : 1}
            />
            <line
              x1={x + PLANK_W / 2}
              y1={TOP + 8}
              x2={x + PLANK_W / 2}
              y2={TOP + DECK_H - 8}
              stroke={OUTLINE}
              strokeOpacity={0.35}
            />
          </g>
        );
      })}
    </svg>
  );
}

/** The picture a step asks about, if it has one; nothing otherwise. */
export function StepScenePicture({ scene }: { scene: StepScene | undefined }) {
  if (!scene) return null;
  switch (scene.kind) {
    case 'bridge':
      return <BridgePicture {...scene} />;
    default:
      return null;
  }
}
