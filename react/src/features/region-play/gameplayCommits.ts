import type { PuzzleState } from '../../api/play/types';
import type { JsonObject } from '../../api/parse';
import { addToOrder, selectOption, type ChoiceState } from './areaPuzzleUi';
import type { ChoiceKindParams, PuzzleParams } from './areaPuzzles';

/**
 * Answering a choice puzzle by playing (TR2 ER-01, GitHub #128): a landing on a target the
 * engine reports (`PlayerLandedOn`) makes the same choice as the action button on the target's
 * answer entity. The scene's `gameplay.targets` names that entity (`entityId`, the answer alias),
 * so the puzzle's own `itemEntities` / `optionEntities` decide what it means. Nothing here grades:
 * a full answer goes to the server like any other.
 */

/** Which choice puzzle an answer entity belongs to, and the option or item it stands for. */
export interface ChoiceTarget {
  puzzle: PuzzleState;
  params: ChoiceKindParams;
  optionId: string;
}

function isChoiceKind(params: PuzzleParams): params is ChoiceKindParams {
  return params.kind === 'CHOOSE_ANSWER' || params.kind === 'ORDER_SEQUENCE';
}

/**
 * The open (not locked) choice puzzle whose answer `entityId` is, or `null`. An entity this band
 * does not use (a fifth stone for a Sprout) is `null`: landing on it is only movement.
 */
export function choiceTargetOf(
  puzzles: Iterable<{ puzzle: PuzzleState; params: PuzzleParams }>,
  entityId: string,
): ChoiceTarget | null {
  for (const { puzzle, params } of puzzles) {
    if (!isChoiceKind(params) || puzzle.locked) continue;
    const entities = params.kind === 'CHOOSE_ANSWER' ? params.optionEntities : params.itemEntities;
    const optionId = Object.keys(entities).find((id) => entities[id] === entityId);
    if (optionId) return { puzzle, params, optionId };
  }
  return null;
}

/**
 * The state after a committed landing, bounce or bump, and whether the answer is now complete and
 * should be sent: a choose-answer pick is complete at once; an order is complete when it holds
 * every item of the current variant. Landing again on a stone already in the order changes
 * nothing, and neither does bouncing again on the pad just answered (a child bouncing on the
 * same drum is playing, not answering again): the state is returned unchanged.
 */
export function landOn(
  state: ChoiceState,
  params: ChoiceKindParams,
  optionId: string,
): { state: ChoiceState; complete: boolean } {
  if (params.kind === 'CHOOSE_ANSWER' && state.result !== 'none' && state.selected === optionId) {
    return { state, complete: false };
  }
  // A finished question (right, or wrong and not yet cleared) starts again from this landing.
  const base: ChoiceState =
    state.result === 'none' ? state : { ...state, order: [], selected: null, result: 'none' };
  if (params.kind === 'CHOOSE_ANSWER') {
    return { state: selectOption(base, optionId), complete: true };
  }
  const next = addToOrder(base, optionId);
  const variant = params.variants[next.variantIndex] ?? params.variants[0];
  return {
    state: next,
    complete: next !== base && next.order.length === variant.items.length,
  };
}

/**
 * `scene.answerMarks`: for an answer entity, the scene objects that show its label and glow too
 * (the Creek's number marks on the stones the child lands on). Anything malformed is ignored.
 */
export function answerMarksOf(scene: JsonObject | undefined): Readonly<Record<string, string[]>> {
  const raw = scene?.answerMarks;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, string[]> = {};
  for (const [entityId, marks] of Object.entries(raw)) {
    if (!Array.isArray(marks)) continue;
    const ids = marks.filter((m): m is string => typeof m === 'string' && m !== '');
    if (ids.length > 0) out[entityId] = ids;
  }
  return out;
}

/** A choice puzzle's scene view with every answer entity's marks labelled and lit the same way. */
export function withAnswerMarks<
  View extends {
    labels: Readonly<Record<string, string>>;
    highlighted: readonly string[];
    correct: readonly string[];
  },
>(view: View, marks: Readonly<Record<string, string[]>>): View {
  if (Object.keys(marks).length === 0) return view;
  const labels = { ...view.labels };
  for (const [entityId, text] of Object.entries(view.labels)) {
    for (const mark of marks[entityId] ?? []) labels[mark] = text;
  }
  const spread = (ids: readonly string[]) => ids.flatMap((id) => [id, ...(marks[id] ?? [])]);
  return { ...view, labels, highlighted: spread(view.highlighted), correct: spread(view.correct) };
}
