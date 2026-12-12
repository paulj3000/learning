import { useState } from 'react';
import { Link } from 'react-router-dom';
import styles from './AdventureRunner.module.css';
import stepStyles from './steps/StepShell.module.css';
import { HintPanel } from './HintPanel';
import { NarrativeStep } from './steps/NarrativeStep';
import { ChoiceStep } from './steps/ChoiceStep';
import { NumberInputStep } from './steps/NumberInputStep';
import { OrderingStep } from './steps/OrderingStep';
import { ReflectionStep } from './steps/ReflectionStep';
import { StepScenePicture } from './steps/StepScenePicture';
import { CompanionBubble } from '../companion/CompanionBubble';
import { RepresentationAid } from '../tutor/RepresentationAid';
import type { AdventureStep, StepScene } from './engine/types';
import type { StepAnswer } from './engine/validators';
import type { StoryScene } from './api';
import type { CompanionTurnState } from '../companion/useCompanionTurn';
import type { RepresentationAid as RepresentationAidDefinition } from '../tutor/content/representationAids';

export interface AdventureStepCardProps {
  currentStep: AdventureStep;
  submitting: boolean;
  error: string | null;
  /**
   * `Promise<unknown>` rather than `Promise<void>` because
   * `useAdventureSession.submitAnswer` resolves with the server's verdict
   * for callers that need it. This card never reads it: every decision it
   * could make on a verdict is one the engine has already made, and the new
   * step arrives as a prop.
   */
  submitAnswer: (answer: StepAnswer) => void | Promise<unknown>;
  hintLevel: number;
  hintText: string | undefined;
  requestHint: () => void;
  companionTurn: CompanionTurnState;
  representationAid: RepresentationAidDefinition | undefined;
  storyScenes: readonly StoryScene[];
  backToMapHref: string;
  /** The finish link's words; "Back to the map" unless the child came from a 3D Area. */
  backToMapLabel?: string;
  /**
   * LAI-NAV-02: when the card is hosted inside a 3D place (the castle's story panels), finishing
   * closes the panel instead of navigating, so the child stays where they are. Omitted, the
   * finish link navigates to `backToMapHref` as before.
   */
  onBackToMap?: () => void;
  /** Rendered only for a Phase 17 coop session; `null` outside one. */
  coopPresenceLine?: string | null;
}

/**
 * Renders one adventure step and its surrounding furniture (Chatty's
 * bubble, the hint ladder, the completion card), given a session state
 * someone else owns.
 *
 * Extracted from `AdventureRunner.tsx` unchanged, so that a caller which
 * already holds a session can render the very same card. The Storykeeper
 * Castle first-person region is the first such caller
 * (`docs/STORYKEEPER_CASTLE_3D_ROADMAP.md` SC-4): its Character Gallery and
 * Setting Tower answer two steps by *being places*, and this card is the
 * always-available equivalent for those same steps - which only counts as
 * equivalent if it is literally the same component submitting through the
 * same `submitAnswer`, rather than a second implementation that could drift.
 *
 * Purely presentational. Every decision - correctness, transitions, hint
 * escalation - stays in `useAdventureSession`.
 */
export function AdventureStepCard({
  currentStep,
  submitting,
  error,
  submitAnswer,
  hintLevel,
  hintText,
  requestHint,
  companionTurn,
  representationAid,
  storyScenes,
  backToMapHref,
  backToMapLabel = 'Back to the map',
  onBackToMap,
  coopPresenceLine = null,
}: AdventureStepCardProps) {
  const { presentation } = currentStep;
  const showHints = hintLevel > 0 || currentStep.hintPolicy;
  const scene: StepScene | undefined =
    presentation.kind === 'narrative' ||
    presentation.kind === 'number-input' ||
    presentation.kind === 'choice'
      ? presentation.scene
      : undefined;
  /*
    LAI-NAV-01 (owner QA finding 6): a wrong answer used to change nothing on the card, so a child
    could not tell whether the tap had counted. The verdict is the engine's or the server's; this
    only says it back, calmly, until the child answers again or the step changes.
  */
  const [notYet, setNotYet] = useState<string | null>(null);
  const answer = (value: StepAnswer) => {
    setNotYet(null);
    void Promise.resolve(submitAnswer(value)).then((verdict) => {
      if (verdict === 'incorrect') setNotYet(currentStep.id);
    });
  };

  return (
    <div className={styles.page}>
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}

      {coopPresenceLine ? (
        <p className={styles.coopPresence} role="status">
          {coopPresenceLine}
        </p>
      ) : null}

      <CompanionBubble state={companionTurn} />

      <StepScenePicture key={`scene-${currentStep.id}`} scene={scene} />

      {presentation.kind === 'narrative' ? (
        <NarrativeStep
          key={currentStep.id}
          speaker={presentation.speaker}
          text={presentation.text}
          disabled={submitting}
          onContinue={() => void submitAnswer({ kind: 'narrative' })}
        />
      ) : null}

      {presentation.kind === 'number-input' ? (
        <NumberInputStep
          key={currentStep.id}
          prompt={presentation.prompt}
          disabled={submitting}
          onSubmit={(value) => answer({ kind: 'number-input', value })}
        />
      ) : null}

      {presentation.kind === 'choice' ? (
        <ChoiceStep
          key={currentStep.id}
          prompt={presentation.prompt}
          options={presentation.options}
          disabled={submitting}
          onSelect={(optionId) => answer({ kind: 'choice', optionId })}
        />
      ) : null}

      {presentation.kind === 'ordering' ? (
        <OrderingStep
          key={currentStep.id}
          prompt={presentation.prompt}
          items={presentation.items}
          disabled={submitting}
          onSubmit={(order) => answer({ kind: 'ordering', order })}
        />
      ) : null}

      {presentation.kind === 'creative-choice' ? (
        <ChoiceStep
          key={currentStep.id}
          prompt={presentation.prompt}
          options={presentation.options}
          disabled={submitting}
          onSelect={(optionId) => void submitAnswer({ kind: 'creative-choice', optionId })}
        />
      ) : null}

      {presentation.kind === 'reflection' ? (
        <ReflectionStep
          key={currentStep.id}
          prompt={presentation.prompt}
          disabled={submitting}
          onContinue={() => void submitAnswer({ kind: 'reflection' })}
        />
      ) : null}

      {presentation.kind === 'world-change' ? (
        <>
          <p>{presentation.text}</p>
          {/* LAI-NAV-01: a world-change step continues on its own; if that send failed, the
              child gets a way on instead of a card with nothing to press (LAI 06). */}
          {error ? (
            <button
              type="button"
              className={stepStyles.primaryButton}
              disabled={submitting}
              onClick={() => void submitAnswer({ kind: 'world-change' })}
            >
              Try again
            </button>
          ) : null}
        </>
      ) : null}

      {presentation.kind === 'complete' ? (
        <div className={styles.completeCard}>
          <h1 className={styles.completeHeading}>Adventure complete!</h1>
          <p className={styles.completeText}>{presentation.text}</p>
          {storyScenes.length > 0 ? (
            <div className={styles.storyRecap}>
              <h2 className={styles.storyRecapHeading}>Your story</h2>
              {storyScenes.map((scene) => (
                <p key={scene.stepId} className={styles.storyRecapText}>
                  {scene.text}
                </p>
              ))}
            </div>
          ) : null}
          {onBackToMap ? (
            <button type="button" onClick={onBackToMap}>
              {backToMapLabel}
            </button>
          ) : (
            <Link to={backToMapHref}>{backToMapLabel}</Link>
          )}
        </div>
      ) : null}

      {notYet === currentStep.id && !submitting ? (
        <p className={styles.notYet} role="status">
          Not quite yet. Have another look and try again. You can ask for a hint any time.
        </p>
      ) : null}

      {showHints ? (
        <HintPanel
          hintLevel={hintLevel}
          hintText={hintText}
          disabled={submitting}
          onRequestHint={requestHint}
        />
      ) : null}

      {representationAid ? <RepresentationAid aid={representationAid} /> : null}
    </div>
  );
}
