import type { AgeBandValue } from '../../child-profile/constants';
import type { LearningDomain, SkillLevel } from '../../learning-profile/types';

/** The 10 MVP step types from docs/ADVENTURE_ENGINE.md. */
export type AdventureStepType =
  | 'NARRATIVE'
  | 'CHOICE'
  | 'NUMBER_INPUT'
  | 'ORDERING'
  | 'MATCHING'
  | 'SHORT_RESPONSE'
  | 'CREATIVE_CHOICE'
  | 'REFLECTION'
  | 'WORLD_CHANGE'
  | 'COMPLETE';

export type Correctness = 'correct' | 'incorrect' | 'partial' | 'not_applicable';

export interface TransitionRule {
  when: 'correct' | 'incorrect' | 'partial' | 'always';
  nextStepId: string;
}

/** An ordered ladder of up to 5 hint strings (docs/ADVENTURE_ENGINE.md "Hint ladder"). */
export interface HintPolicy {
  ladder: string[];
}

export interface ChoiceOption {
  id: string;
  label: string;
  /**
   * Optional counts of visually-grouped items (e.g. a "2 planks + 2
   * planks" bundle is `[2, 2]`) rendered as icons alongside `label` so a
   * child can count them directly rather than only reading the sum.
   * Decorative only — `label` remains the button's accessible name.
   */
  groups?: number[];
}

export interface WorldChangePayload {
  changeType: string;
  changeKey: string;
  locationSlug: string;
}

/**
 * A picture of what a step asks about, drawn beside its prompt (LAI-NAV-01, owner QA finding 6:
 * "look at the bridge" showed no bridge). Display only: it never decides correctness, and the
 * prompt text still carries the question, so a step reads the same without it. Counting what the
 * picture shows is the point, so it is served to the child as authored (it holds no answer key).
 */
export interface BridgeStepScene {
  kind: 'bridge';
  /** Deck slots, left to right. */
  planks: number;
  /** Slots with no plank yet (0-based), drawn as dashed outlines with a marker. */
  missing: number[];
  /** Slots whose plank was just put back (0-based), drawn in the repaired wood. */
  repaired?: number[];
  /** A future approved 2D asset for this picture (LAI 07); the drawn bridge is used until then. */
  assetId?: string;
}

export type StepScene = BridgeStepScene;

/** Content each step needs to render; kept concrete rather than a generic blob. */
export type PresentationSpec =
  | {
      kind: 'narrative';
      speaker: string;
      text: string;
      /**
       * When true, useAdventureSession also fires an AI NARRATE turn
       * grounded on `text` (docs/ROADMAP.md Phase 6 "bounded
       * curiosity-to-adventure generation") — Chatty may rephrase the
       * scene in a fresh way, but `text` itself is always shown too and
       * remains the deterministic, authored source of truth.
       */
      aiNarrated?: boolean;
      scene?: StepScene;
    }
  | { kind: 'number-input'; prompt: string; correctValue: number; scene?: StepScene }
  | {
      kind: 'choice';
      prompt: string;
      options: ChoiceOption[];
      correctOptionId: string;
      scene?: StepScene;
    }
  | { kind: 'ordering'; prompt: string; items: ChoiceOption[]; correctOrder: string[] }
  | { kind: 'matching'; prompt: string; pairs: Array<{ leftId: string; rightId: string }> }
  | { kind: 'short-response'; prompt: string; options: ChoiceOption[]; acceptedOptionIds: string[] }
  | { kind: 'creative-choice'; prompt: string; options: ChoiceOption[] }
  | { kind: 'reflection'; prompt: string }
  | { kind: 'world-change'; text: string; payload: WorldChangePayload }
  | { kind: 'complete'; text: string };

/** Authored, non-AI copy shown if a step's normal presentation cannot be shown. */
export interface FallbackPresentation {
  text: string;
}

export interface AdventureStep {
  id: string;
  type: AdventureStepType;
  objectiveIds: string[];
  presentation: PresentationSpec;
  transitions: TransitionRule[];
  hintPolicy?: HintPolicy;
  fallback: FallbackPresentation;
}

export interface AdventureDefinition {
  slug: string;
  version: number;
  title: string;
  locationSlug: string;
  ageBands: AgeBandValue[];
  entryStepId: string;
  steps: AdventureStep[];
  /**
   * Which reasoning domain this variant practices, and how hard it is
   * (`docs/regions/clockwork.md` section 7's 1-6 scale).
   *
   * Optional, and absent on every adventure authored before Clockwork
   * Harbor. `ageBands` remains the primary selector and nothing about
   * `resolveAdventureForAgeBand` changes; these two fields let a *second*
   * selector, `resolveAdventureForSkillLevel` in `src/features/adaptive/`,
   * choose among several same-age variants by what the child has actually
   * demonstrated rather than by how old they are - which is the whole point
   * of that roadmap's section 2.2, "One World, Multiple Skill Levels".
   *
   * They live on `AdventureDefinition` rather than in a lookup beside it so
   * that a variant cannot be authored without its difficulty being visible in
   * the same object, and so any region can opt in.
   */
  skillDomain?: LearningDomain;
  skillLevel?: SkillLevel;
}

export function getStep(definition: AdventureDefinition, stepId: string): AdventureStep {
  const step = definition.steps.find((candidate) => candidate.id === stepId);
  if (!step) {
    throw new Error(`Adventure "${definition.slug}" has no step "${stepId}".`);
  }
  return step;
}
