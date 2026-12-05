import { useState } from 'react';
import type { InventoryEntry } from '../../../../../../api/play/types';
import {
  AREA_COPY,
  journalEntries,
  observeFinishLabel,
  observeLayout,
  optionSpoken,
  readableDate,
  successLines,
  symbolGlyph,
  type ChoiceState,
} from '../../../../../region-play/areaPuzzleUi';
import {
  dueHint,
  type ChooseAnswerParams,
  type ChoiceOption,
  type CollectParams,
  type OrderSequenceParams,
  type ObserveParams,
  type PlatformParams,
  type ValveParams,
} from '../../../../../region-play/areaPuzzles';
import { GameDialog } from './GameDialog';
import styles from './RegionPlayPanels.module.css';
import area from './AreaPuzzlePanels.module.css';

/**
 * The React panels for 3D Area puzzles (ADR-047 F, Firepeak FP-5 to FP-10). Every one is a plain
 * set of large buttons, so a child can do the whole puzzle by keyboard, touch or switch access as
 * well as in the 3D scene. Text comes from Django content (the puzzle's band parameters); these
 * components add only interface words. Nothing here grades: `onSubmit` sends the child's answer
 * to the server, and what comes back decides what is shown.
 */

function Hint({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <p className={styles.hints} role="note">
      <strong>{AREA_COPY.hint}: </strong>
      {text}
    </p>
  );
}

/**
 * Feedback and an optional hint: hints are always offered, and after a few tries shown. `onAsk`
 * tells the puzzle layer the child asked, so the next answer can report `hintsUsed` (issue #102).
 */
function Feedback({
  wrong,
  wrongText,
  hints,
  due,
  onAsk,
}: {
  wrong: boolean;
  wrongText: string;
  hints: readonly string[];
  due: string | null;
  onAsk?: () => void;
}) {
  const [asked, setAsked] = useState(false);
  const shown = due ?? (asked ? (hints[0] ?? null) : null);
  return (
    <>
      {wrong ? (
        <p className={styles.feedbackWrong} role="status">
          {wrongText}
        </p>
      ) : null}
      <Hint text={shown} />
      {!shown && hints.length > 0 ? (
        <button
          type="button"
          className={styles.button}
          onClick={() => {
            setAsked(true);
            onAsk?.();
          }}
        >
          {AREA_COPY.needHint}
        </button>
      ) : null}
    </>
  );
}

// --- Telescope and explorer's map (OBSERVE_FEATURES) ----------------------------------------

/** Firepeak Volcano from Base Camp: the crater, a lava flow and a steam vent. */
function TelescopeArt() {
  return (
    <svg viewBox="0 0 100 70" className={area.telescopeArt} aria-hidden="true">
      <rect width="100" height="70" fill="#2a1f2e" />
      <polygon points="10,70 46,12 54,12 90,70" fill="#5b4a4a" />
      <ellipse cx="50" cy="12" rx="7" ry="2.5" fill="#ff6a1a" />
      <path d="M48 14 C44 30 38 44 34 70" stroke="#ff7b2a" strokeWidth="3" fill="none" />
      <path d="M70 34 q2 -6 0 -12 q-2 -6 1 -10" stroke="#e8e8e8" strokeWidth="1.5" fill="none" />
    </svg>
  );
}

/** A paper trail map: the path climbs from the landing at the bottom to the summit at the top. */
function TrailMapArt() {
  return (
    <svg
      viewBox="0 0 100 70"
      preserveAspectRatio="none"
      className={area.telescopeArt}
      aria-hidden="true"
    >
      <rect width="100" height="70" fill="#f3e2b8" />
      <polygon points="30,16 50,2 70,16" fill="#a1806a" />
      <rect x="0" y="34" width="100" height="6" fill="#ff8a3d" opacity="0.55" />
      <path
        d="M50 68 C20 60 20 50 50 44 C80 38 80 28 50 22 C25 17 30 10 50 6"
        stroke="#7a4b2a"
        strokeWidth="1.6"
        strokeDasharray="3 2"
        fill="none"
      />
      <circle cx="12" cy="58" r="4" fill="#4f8a4b" />
      <circle cx="88" cy="54" r="4" fill="#4f8a4b" />
    </svg>
  );
}

export interface TelescopePanelProps {
  title: string;
  params: ObserveParams;
  observed: readonly string[];
  failedAttempts: number;
  wrong: boolean;
  busy: boolean;
  onObserve(featureId: string): void;
  /** The child asked for a hint (counted for the next answer's `hintsUsed`). */
  onHintAsked?(): void;
  onSubmit(): void;
  onClose(): void;
}

/**
 * Find every place in a picture (Firepeak Volcano's telescope, the Heart of Firepeak's explorer's
 * map). Each place is a large glowing button; the count under the picture says how many are found,
 * and the finish button names the NPC who asked (Django's `guideName`), so it never sends the
 * child to look for a character who is not in this Area (Firepeak P0 #100).
 */
export function TelescopePanel(props: TelescopePanelProps) {
  const { params, observed } = props;
  const [focused, setFocused] = useState<string | null>(null);
  const seen = new Set(observed);
  const found = params.features.filter((feature) => seen.has(feature.id)).length;
  const total = params.features.length;
  const allSeen = found === total;
  const current = params.features.find((feature) => feature.id === focused);
  const layout = observeLayout(params.features.map((feature) => feature.id));
  return (
    <GameDialog titleId="area-telescope-title" title={props.title} onClose={props.onClose}>
      <p className={styles.speech}>{params.intro}</p>
      <div
        className={[area.telescopeView, layout.art === 'map' ? area.trailMap : '']
          .filter(Boolean)
          .join(' ')}
        role="group"
        aria-label={props.title}
        data-art={layout.art}
      >
        {layout.art === 'map' ? <TrailMapArt /> : <TelescopeArt />}
        {params.features.map((feature) => {
          const isSeen = seen.has(feature.id);
          const place =
            layout.art === 'map'
              ? {
                  gridRow: layout.cells[feature.id]!.row,
                  gridColumn: layout.cells[feature.id]!.column,
                }
              : {
                  left: `${layout.spots[feature.id]!.left}%`,
                  top: `${layout.spots[feature.id]!.top}%`,
                };
          return (
            <button
              key={feature.id}
              type="button"
              className={[
                area.hotspot,
                layout.art === 'map' ? area.mapPlace : '',
                isSeen ? area.hotspotSeen : '',
              ]
                .filter(Boolean)
                .join(' ')}
              style={place}
              aria-pressed={isSeen}
              data-feature={feature.id}
              onClick={() => {
                setFocused(feature.id);
                props.onObserve(feature.id);
              }}
            >
              {isSeen ? <span aria-hidden="true">{'✓ '}</span> : null}
              <span>{feature.label}</span>
              {isSeen ? (
                <span className={styles.visuallyHidden}>{`: ${AREA_COPY.seen}`}</span>
              ) : null}
            </button>
          );
        })}
      </div>
      <p className={area.observeProgress} aria-live="polite" data-testid="observe-progress">
        {found === 0 ? AREA_COPY.tapEachPlace : AREA_COPY.foundOf(found, total)}
      </p>
      <p className={styles.speech} aria-live="polite">
        {current ? `${current.label}. ${current.explanation}` : null}
      </p>
      <Feedback
        wrong={props.wrong}
        wrongText={AREA_COPY.notYet}
        hints={params.hints}
        due={dueHint(params, props.failedAttempts)}
        onAsk={props.onHintAsked}
      />
      <div className={styles.actions}>
        {allSeen ? (
          <button
            type="button"
            className={styles.primary}
            disabled={props.busy}
            aria-busy={props.busy}
            onClick={props.onSubmit}
          >
            {props.busy ? AREA_COPY.checking : observeFinishLabel(params.guideName)}
          </button>
        ) : null}
        <button type="button" className={styles.button} onClick={props.onClose}>
          {AREA_COPY.later}
        </button>
      </div>
    </GameDialog>
  );
}

// --- Lava crossing (PLACE_PLATFORMS) ----------------------------------------------------------

/** A size as squares to see and words to hear. */
function Size({ n }: { n: number }) {
  return (
    <>
      {' '}
      <span aria-hidden="true">{'■'.repeat(n)}</span>
      <span className={styles.visuallyHidden}>{`size ${n}`}</span>
    </>
  );
}

export interface CrossingPanelProps {
  title: string;
  params: PlatformParams;
  placements: Readonly<Record<string, string>>;
  carried: string | null;
  fits: readonly string[];
  failedAttempts: number;
  wrong: boolean;
  busy: boolean;
  onCarry(stoneId: string | null): void;
  onPlace(stoneId: string, slotId: string): void;
  onRemove(stoneId: string): void;
  /** The child asked for a hint (counted for the next answer's `hintsUsed`). */
  onHintAsked?(): void;
  onSubmit(): void;
  onClose(): void;
}

export function CrossingPanel(props: CrossingPanelProps) {
  const { params, placements, carried } = props;
  const stoneLabel = (id: string) => params.stones.find((stone) => stone.id === id)?.label ?? id;
  const filled = params.slots.every((slot) => placements[slot.id]);
  const placedStones = new Set(Object.values(placements));
  return (
    <GameDialog titleId="area-crossing-title" title={props.title} onClose={props.onClose}>
      <p className={styles.speech}>{params.intro}</p>
      <p className={styles.speech} aria-live="polite">
        {carried ? `${AREA_COPY.carrying}: ${stoneLabel(carried)}` : null}
      </p>
      <ul className={styles.list} aria-label={props.title}>
        {params.slots.map((slot) => {
          const stone = placements[slot.id];
          const fits = props.fits.includes(slot.id);
          return (
            <li key={slot.id} className={styles.listItem}>
              <span>
                {slot.label}
                <Size n={slot.gap} />: {stone ? stoneLabel(stone) : AREA_COPY.emptyGap}
                {stone && fits ? ` ${AREA_COPY.fitsGlow}` : ''}
              </span>
              {carried ? (
                <button
                  type="button"
                  className={styles.choice}
                  onClick={() => props.onPlace(carried, slot.id)}
                >
                  {AREA_COPY.putIn}
                </button>
              ) : stone ? (
                <button
                  type="button"
                  className={styles.button}
                  onClick={() => props.onRemove(stone)}
                >
                  {AREA_COPY.takeOut}
                </button>
              ) : null}
            </li>
          );
        })}
      </ul>
      <div className={styles.choices} role="group" aria-label={AREA_COPY.pickUp}>
        {params.stones
          .filter((stone) => !placedStones.has(stone.id))
          .map((stone) => (
            <button
              key={stone.id}
              type="button"
              className={styles.choice}
              aria-pressed={carried === stone.id}
              onClick={() => props.onCarry(carried === stone.id ? null : stone.id)}
            >
              {`${AREA_COPY.pickUp}: ${stone.label}`}
              <Size n={stone.size} />
            </button>
          ))}
      </div>
      <Feedback
        wrong={props.wrong}
        wrongText={AREA_COPY.crossingWrong}
        hints={params.hints}
        due={dueHint(params, props.failedAttempts)}
        onAsk={props.onHintAsked}
      />
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.primary}
          disabled={!filled || props.busy}
          aria-busy={props.busy}
          onClick={props.onSubmit}
        >
          {props.busy ? AREA_COPY.checking : AREA_COPY.checkCrossing}
        </button>
        <button type="button" className={styles.button} onClick={props.onClose}>
          {AREA_COPY.later}
        </button>
      </div>
    </GameDialog>
  );
}

// --- Steam valves (VALVE_SEQUENCE) ------------------------------------------------------------

export interface ValvePanelProps {
  title: string;
  params: ValveParams;
  sequence: readonly string[];
  steamAt: string;
  lastTurnMoved: boolean | null;
  failedAttempts: number;
  wrong: boolean;
  busy: boolean;
  onTurn(valveId: string): void;
  onReset(): void;
  /** The child asked for a hint (counted for the next answer's `hintsUsed`). */
  onHintAsked?(): void;
  onClose(): void;
}

export function ValvePanel(props: ValvePanelProps) {
  const { params, steamAt } = props;
  const channel = (id: string) => params.channels.find((c) => c.id === id)?.label ?? id;
  const turned = new Set(props.sequence);
  return (
    <GameDialog titleId="area-valves-title" title={props.title} onClose={props.onClose}>
      <p className={styles.speech}>{params.intro}</p>
      <ol className={area.channels} aria-label={`${AREA_COPY.steamIsIn} ${channel(steamAt)}`}>
        {params.channels.map((c) => (
          <li
            key={c.id}
            className={[
              area.channel,
              c.id === steamAt ? area.channelSteam : '',
              c.id === params.goal ? area.channelGoal : '',
            ].join(' ')}
          >
            {c.label}
            {c.id === steamAt ? ' ☁' : ''}
          </li>
        ))}
      </ol>
      <p className={styles.speech} aria-live="polite">
        {`${AREA_COPY.steamIsIn} ${channel(steamAt)}.`}
        {props.lastTurnMoved === false ? ` ${AREA_COPY.nothingHappened}` : ''}
      </p>
      <div className={styles.choices} role="group" aria-label={props.title}>
        {params.valves.map((valve) => (
          <button
            key={valve.id}
            type="button"
            className={styles.choice}
            disabled={props.busy}
            aria-pressed={turned.has(valve.id)}
            onClick={() => props.onTurn(valve.id)}
          >
            {`${turned.has(valve.id) ? AREA_COPY.turned : AREA_COPY.turn}: ${valve.label}`}
            {params.showSteamPath ? ` (${channel(valve.from)} to ${channel(valve.to)})` : ''}
          </button>
        ))}
      </div>
      <Feedback
        wrong={props.wrong}
        wrongText={AREA_COPY.notYet}
        hints={params.hints}
        due={dueHint(params, props.failedAttempts)}
        onAsk={props.onHintAsked}
      />
      <div className={styles.actions}>
        <button type="button" className={styles.button} onClick={props.onReset}>
          {AREA_COPY.resetValves}
        </button>
        <button type="button" className={styles.button} onClick={props.onClose}>
          {AREA_COPY.later}
        </button>
      </div>
    </GameDialog>
  );
}

// --- Discovery (COLLECT_OBJECT) ---------------------------------------------------------------

export interface DiscoveryPanelProps {
  title: string;
  params: CollectParams;
  phase: 'ready' | 'discovering' | 'found';
  busy: boolean;
  /** The touched object's label, for the button ("Pick up the torn map piece 1"). */
  objectLabel?: string | null;
  onCollect(): void;
  onClose(): void;
}

/** "Pick up the torn map piece 1" for a labelled object, else the crystal's own words. */
/**
 * "Pick up the torn map piece", from the object's label. A label with its own article keeps it
 * and its capitals ("the Heart of Firepeak"); a possessive takes no article ("Santa's sleigh
 * bell"). Labels stay as they are: other screens use them as accessible names.
 */
function pickUpLabel(objectLabel: string | null | undefined): string {
  const label = objectLabel?.trim();
  if (!label) return AREA_COPY.pickCrystal;
  const withArticle = /^the\s+(.+)$/i.exec(label);
  if (withArticle) return `${AREA_COPY.pickUp} the ${withArticle[1]}`;
  const firstWord = label.split(/\s/, 1)[0];
  if (/['’]s$/i.test(firstWord)) return `${AREA_COPY.pickUp} ${label}`;
  return `${AREA_COPY.pickUp} the ${label.charAt(0).toLowerCase()}${label.slice(1)}`;
}

export function DiscoveryPanel(props: DiscoveryPanelProps) {
  const { params, phase } = props;
  return (
    <GameDialog titleId="area-discovery-title" title={props.title} onClose={props.onClose}>
      {phase === 'found' ? (
        <div className={styles.reward} role="status">
          <p className={styles.questDone}>{params.discoveryMessage}</p>
          {params.scienceNote ? <p className={styles.speech}>{params.scienceNote}</p> : null}
          {params.completeMessage ? (
            <p className={styles.speech}>{params.completeMessage}</p>
          ) : null}
        </div>
      ) : (
        <p className={styles.speech}>{params.intro}</p>
      )}
      <div className={styles.actions}>
        {phase === 'ready' ? (
          <button
            type="button"
            className={styles.primary}
            disabled={props.busy}
            aria-busy={props.busy}
            onClick={props.onCollect}
          >
            {pickUpLabel(props.objectLabel)}
          </button>
        ) : null}
        <button type="button" className={styles.button} onClick={props.onClose}>
          {AREA_COPY.close}
        </button>
      </div>
    </GameDialog>
  );
}

// --- Choose an answer and put in order (CHOOSE_ANSWER, ORDER_SEQUENCE) -----------------------------

/** A symbol glyph and its label: shape and words, never colour alone. */
function OptionFace({ option }: { option: ChoiceOption }) {
  return (
    <>
      {option.symbol ? (
        <span className={area.glyph} aria-hidden="true">
          {symbolGlyph(option.symbol)}
        </span>
      ) : null}
      <span>{option.label}</span>
      {option.symbol ? <span className={styles.visuallyHidden}>{`(${option.symbol})`}</span> : null}
    </>
  );
}

interface ChoicePanelBase {
  title: string;
  state: ChoiceState;
  busy: boolean;
  onDifferent(): void;
  /** The child asked for a hint (counted for the next answer's `hintsUsed`). */
  onHintAsked?(): void;
  onSubmit(): void;
  onClose(): void;
}

/** What the child sees after a check: kind words, the reason, and (when due) a hint. */
function ChoiceResult(props: {
  state: ChoiceState;
  params: ChooseAnswerParams | OrderSequenceParams;
  explanation: string;
  wrongText: string;
  onHintAsked?: () => void;
}) {
  const { state, params, explanation } = props;
  const hint = dueHint(params, state.wrongCount);
  return (
    <>
      {state.result === 'correct' ? (
        <div className={styles.reward} role="status">
          <p className={styles.questDone}>
            {state.practice ? AREA_COPY.practiceRight : AREA_COPY.gotIt}
          </p>
          {successLines(explanation, params).map((line) => (
            <p key={line} className={styles.speech}>
              {line}
            </p>
          ))}
        </div>
      ) : null}
      {state.result === 'wrong' ? (
        <>
          <p className={styles.feedbackWrong} role="status">
            {props.wrongText}
          </p>
          {state.practice ? <p className={styles.speech}>{explanation}</p> : null}
        </>
      ) : null}
      <Feedback
        key={state.variantIndex}
        wrong={false}
        wrongText=""
        hints={state.result === 'correct' ? [] : params.hints}
        due={state.result === 'correct' ? null : hint}
        onAsk={props.onHintAsked}
      />
    </>
  );
}

function PracticeNote({ practice }: { practice: boolean }) {
  if (!practice) return null;
  return (
    <p className={area.practiceBadge} role="note">
      <strong>{AREA_COPY.practiceBadge}. </strong>
      {AREA_COPY.practiceNote}
    </p>
  );
}

export interface ChooseAnswerPanelProps extends ChoicePanelBase {
  params: ChooseAnswerParams;
  onSelect(optionId: string): void;
}

export function ChooseAnswerPanel(props: ChooseAnswerPanelProps) {
  const { params, state } = props;
  const variant = params.variants[state.variantIndex] ?? params.variants[0];
  const done = state.result === 'correct';
  return (
    <GameDialog titleId="area-choose-title" title={props.title} onClose={props.onClose}>
      <PracticeNote practice={state.practice} />
      <p className={styles.speech}>{variant.prompt}</p>
      <div className={area.optionGrid} role="group" aria-label={AREA_COPY.chooseOne}>
        {variant.options.map((option) => (
          <button
            key={option.id}
            type="button"
            className={styles.choice}
            aria-pressed={state.selected === option.id}
            aria-label={optionSpoken(option)}
            disabled={props.busy || done}
            onClick={() => props.onSelect(option.id)}
          >
            <OptionFace option={option} />
          </button>
        ))}
      </div>
      <ChoiceResult
        state={state}
        params={params}
        explanation={variant.explanation}
        wrongText={AREA_COPY.notQuiteAgain}
        onHintAsked={props.onHintAsked}
      />
      <div className={styles.actions}>
        {done ? (
          state.practice ? (
            <button type="button" className={styles.primary} onClick={props.onDifferent}>
              {AREA_COPY.practiceAgain}
            </button>
          ) : null
        ) : (
          <>
            <button
              type="button"
              className={styles.primary}
              disabled={state.selected === null || props.busy}
              aria-busy={props.busy}
              onClick={props.onSubmit}
            >
              {props.busy ? AREA_COPY.checking : AREA_COPY.checkAnswer}
            </button>
            {params.variants.length > 1 ? (
              <button type="button" className={styles.button} onClick={props.onDifferent}>
                {AREA_COPY.tryDifferent}
              </button>
            ) : null}
          </>
        )}
        <button type="button" className={styles.button} onClick={props.onClose}>
          {done ? AREA_COPY.close : AREA_COPY.later}
        </button>
      </div>
    </GameDialog>
  );
}

export interface OrderSequencePanelProps extends ChoicePanelBase {
  params: OrderSequenceParams;
  onAdd(itemId: string): void;
  onUndo(): void;
  onClear(): void;
}

export function OrderSequencePanel(props: OrderSequencePanelProps) {
  const { params, state } = props;
  const variant = params.variants[state.variantIndex] ?? params.variants[0];
  const done = state.result === 'correct';
  const byId = new Map(variant.items.map((item) => [item.id, item]));
  return (
    <GameDialog titleId="area-order-title" title={props.title} onClose={props.onClose}>
      <PracticeNote practice={state.practice} />
      <p className={styles.speech}>{variant.prompt}</p>
      <p className={styles.speech} id="area-order-label">
        {AREA_COPY.yourOrder}
      </p>
      {state.order.length === 0 ? (
        <p className={styles.speech} aria-live="polite">
          {AREA_COPY.emptyOrder}
        </p>
      ) : (
        <ol className={area.orderList} aria-labelledby="area-order-label" aria-live="polite">
          {state.order.map((id) => {
            const item = byId.get(id);
            return item ? (
              <li key={id} className={area.orderItem}>
                <OptionFace option={item} />
              </li>
            ) : null;
          })}
        </ol>
      )}
      <div className={area.optionGrid} role="group" aria-label={AREA_COPY.addToOrder}>
        {variant.items.map((item) => (
          <button
            key={item.id}
            type="button"
            className={styles.choice}
            aria-label={`${AREA_COPY.addToOrder}: ${optionSpoken(item)}`}
            disabled={props.busy || done || state.order.includes(item.id)}
            onClick={() => props.onAdd(item.id)}
          >
            <OptionFace option={item} />
          </button>
        ))}
      </div>
      {!done ? (
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.button}
            disabled={state.order.length === 0 || props.busy}
            onClick={props.onUndo}
          >
            {AREA_COPY.undoLast}
          </button>
          <button
            type="button"
            className={styles.button}
            disabled={state.order.length === 0 || props.busy}
            onClick={props.onClear}
          >
            {AREA_COPY.clearOrder}
          </button>
        </div>
      ) : null}
      <ChoiceResult
        state={state}
        params={params}
        explanation={variant.explanation}
        wrongText={AREA_COPY.orderNotQuite}
        onHintAsked={props.onHintAsked}
      />
      <div className={styles.actions}>
        {done ? (
          state.practice ? (
            <button type="button" className={styles.primary} onClick={props.onDifferent}>
              {AREA_COPY.practiceAgain}
            </button>
          ) : null
        ) : (
          <>
            <button
              type="button"
              className={styles.primary}
              disabled={state.order.length !== variant.items.length || props.busy}
              aria-busy={props.busy}
              onClick={props.onSubmit}
            >
              {props.busy ? AREA_COPY.checking : AREA_COPY.checkOrder}
            </button>
            {params.variants.length > 1 ? (
              <button type="button" className={styles.button} onClick={props.onDifferent}>
                {AREA_COPY.tryDifferent}
              </button>
            ) : null}
          </>
        )}
        <button type="button" className={styles.button} onClick={props.onClose}>
          {done ? AREA_COPY.close : AREA_COPY.later}
        </button>
      </div>
    </GameDialog>
  );
}

// --- Discovery Journal (FP-10) -----------------------------------------------------------------

export function JournalList({ inventory }: { inventory: readonly InventoryEntry[] }) {
  const entries = journalEntries(inventory);
  return (
    <>
      <h3 className={styles.speech}>{AREA_COPY.journalTitle}</h3>
      {entries.length === 0 ? (
        <p className={styles.speech}>{AREA_COPY.journalEmpty}</p>
      ) : (
        <ul className={styles.list} aria-label={AREA_COPY.journalTitle}>
          {entries.map((entry) => (
            <li key={entry.itemId} className={area.journalEntry}>
              <strong>{entry.title}</strong>
              <span>{entry.description}</span>
              <span className={styles.status}>
                {`${entry.subject}. ${AREA_COPY.discoveredOn} ${readableDate(entry.discoveredAt)}.`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
