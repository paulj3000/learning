import { describe, expect, it } from 'vitest';
import { WorldEngineEventBus } from '../../island-map/three/worldEngineEvents';
import { listenPresentationCues } from './presentationCues';
import {
  CC_SOUND,
  CROCODILE_CREEK_REGION_ID,
  CROCODILE_CREEK_STONES_PUZZLE_ID,
  FIREPEAK_REGION_ID,
  TREASURE_RUSH_REGION_ID,
  momentSoundsFor,
  regionAudioFor,
} from './regionAudio';

function emitAll(bus: WorldEngineEventBus) {
  const lane = { rollerId: 'cc-log-1', laneId: 'cc-log-lane' };
  bus.emit('RollerTelegraphed', { ...lane, kind: 'LOG', secondsToRoll: 1.5, steadyWarning: false });
  bus.emit('RollerStarted', lane);
  bus.emit('RollerEnded', lane);
  bus.emit('BreakableBroken', { breakableId: 'cc-crate-c1', by: 'STOMP' });
  bus.emit('AbilityGained', { abilityId: 'bouncing-coconut', pickupId: 'cc-coconut' });
  bus.emit('AbilityEnded', { abilityId: 'bouncing-coconut', reason: 'RECOVERED' });
  bus.emit('AbilityEnded', { abilityId: 'bouncing-coconut', reason: 'LEFT_ZONES' });
}

describe('Creek presentation cues (TR2-07)', () => {
  it('sounds the log warning and roll, a crate, and the coconut, from existing events', () => {
    const bus = new WorldEngineEventBus();
    const played: string[] = [];
    const cues = regionAudioFor(CROCODILE_CREEK_REGION_ID).presentationCues ?? {};
    const off = listenPresentationCues(bus, (cue) => played.push(cue), cues);
    emitAll(bus);
    // The log's end is silent, and the coconut wearing off after a fall (RECOVERED) is never
    // sounded: only leaving its zones is.
    expect(played).toEqual([
      CC_SOUND.logWarn,
      CC_SOUND.logRoll,
      CC_SOUND.crateBreak,
      CC_SOUND.powerupGain,
      CC_SOUND.powerupEnd,
    ]);
    off();
    emitAll(bus);
    expect(played).toHaveLength(5);
  });

  it('keeps every other region silent for these events', () => {
    for (const region of [TREASURE_RUSH_REGION_ID, FIREPEAK_REGION_ID]) {
      const bus = new WorldEngineEventBus();
      const played: string[] = [];
      listenPresentationCues(
        bus,
        (cue) => played.push(cue),
        regionAudioFor(region).presentationCues ?? {},
      );
      emitAll(bus);
      expect(played).toEqual([]);
    }
  });

  it('adds Snappy’s splash to the number stones’ solve, and to no other puzzle', () => {
    const base = momentSoundsFor(CROCODILE_CREEK_REGION_ID, 'puzzleComplete');
    expect(
      momentSoundsFor(
        CROCODILE_CREEK_REGION_ID,
        'puzzleComplete',
        undefined,
        CROCODILE_CREEK_STONES_PUZZLE_ID,
      ),
    ).toEqual([...base, CC_SOUND.snappySplash]);
    expect(
      momentSoundsFor(CROCODILE_CREEK_REGION_ID, 'puzzleComplete', undefined, 'cc-pattern-pads'),
    ).toEqual(base);
    expect(
      momentSoundsFor(
        TREASURE_RUSH_REGION_ID,
        'puzzleComplete',
        undefined,
        CROCODILE_CREEK_STONES_PUZZLE_ID,
      ),
    ).toEqual(momentSoundsFor(TREASURE_RUSH_REGION_ID, 'puzzleComplete'));
  });
});
