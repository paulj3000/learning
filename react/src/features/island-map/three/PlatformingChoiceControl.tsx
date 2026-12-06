import styles from './PlatformingChoiceControl.module.css';
import {
  PLATFORMING_CHOICE_GROUP_LABEL,
  PLATFORMING_CHOICE_LABELS,
} from './platforms/platformCopy';
import type { PlatformingSettingValue } from './runtime/manifestForSetting';

export interface PlatformingChoiceControlProps {
  /** The settings the child may pick this visit, easiest first (`visitPlatformingChoices`). */
  choices: readonly PlatformingSettingValue[];
  /** The setting being played. */
  current: PlatformingSettingValue;
  onChoose: (choice: PlatformingSettingValue) => void;
}

/**
 * ADR-077 decision 5 (GitHub #187): the child's in-world way to make a place easier (or back to
 * how the parent set it) for this visit. One large button per allowed setting, the one being
 * played pressed. Nothing here is saved or graded; the host only rebuilds the scene. Renders
 * nothing when there is no real choice.
 */
export function PlatformingChoiceControl({
  choices,
  current,
  onChoose,
}: PlatformingChoiceControlProps) {
  if (choices.length < 2) return null;
  return (
    <div
      className={styles.group}
      role="group"
      aria-label={PLATFORMING_CHOICE_GROUP_LABEL}
      data-hud="platforming-choice"
    >
      <span className={styles.caption} aria-hidden="true">
        {PLATFORMING_CHOICE_GROUP_LABEL}
      </span>
      {choices.map((choice) => (
        <button
          key={choice}
          type="button"
          className={styles.choice}
          aria-pressed={choice === current}
          onClick={() => {
            if (choice !== current) onChoose(choice);
          }}
          onContextMenu={(event) => event.preventDefault()}
        >
          {PLATFORMING_CHOICE_LABELS[choice]}
        </button>
      ))}
    </div>
  );
}
