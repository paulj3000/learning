import type { PlatformingSpec } from './platformSpec';

/**
 * Child-facing platforming copy (ages 3 to 8): short, warm, readable aloud, never a "fail".
 * A missed jump is never a loss: the child goes back to a safe spot and tries again.
 */

export function checkpointReachedText(label: string): string {
  return `Safe spot: ${label}. If you slip, you will come back here.`;
}

export function recoveredText(
  spec: PlatformingSpec | undefined,
  checkpointId: string | null | undefined,
  /** Labels of checkpoints kept elsewhere (the engine bridge's list, GE-065), by id. */
  labels?: ReadonlyMap<string, string>,
  /** The hazard that sent the child back, when one did (its own lead wins, GE-073F). */
  hazardId?: string | null,
): string {
  const label = checkpointId
    ? (spec?.checkpoints?.find((point) => point.id === checkpointId)?.label ??
      labels?.get(checkpointId))
    : undefined;
  const leads = spec?.recoveryLeads;
  const own = hazardId && leads && Object.hasOwn(leads, hazardId) ? leads[hazardId] : undefined;
  const lead = (own ?? spec?.recoveryLead)?.trim();
  if (label) return `${lead || 'Splash!'} Back to ${label}. Have another go!`;
  return lead
    ? `${lead} Back on solid ground. Have another go!`
    : 'Whoops! Back on solid ground. Have another go!';
}

/**
 * ADR-077 decision 5 (GitHub #187): the child's per-visit "how tricky" control. Every choice is a
 * fine way to play, so none of these names sounds like giving up or like a reward.
 */
export const PLATFORMING_CHOICE_GROUP_LABEL = 'How tricky?';

export const PLATFORMING_CHOICE_LABELS: Readonly<
  Record<'RELAXED' | 'STANDARD' | 'CHALLENGE', string>
> = {
  RELAXED: 'Gentle',
  STANDARD: 'Usual',
  CHALLENGE: 'Tricky',
};
