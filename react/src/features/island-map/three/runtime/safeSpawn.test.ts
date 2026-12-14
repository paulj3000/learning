import { describe, expect, it } from 'vitest';
import { chooseStartCheckpoint } from './safeSpawn';

/** LAI-ADV-LIFECYCLE-01c: the one spawn precedence for the entry gate's decisions (with LAI-12). */

const all = {
  attemptCheckpointId: 'bay:attempt',
  visitCheckpointId: 'bay:visit',
  portalArrivalId: 'bay:portal',
  savedCheckpointId: 'bay:saved',
};

describe('chooseStartCheckpoint', () => {
  it('Start Over and Play Again start at the entry, whatever was saved', () => {
    expect(chooseStartCheckpoint({ ...all, decision: 'start-over' })).toBeUndefined();
    expect(chooseStartCheckpoint({ ...all, decision: 'play-again' })).toBeUndefined();
  });

  it("Continue prefers the attempt's own checkpoint", () => {
    expect(chooseStartCheckpoint({ ...all, decision: 'continue' })).toBe('bay:attempt');
  });

  it('Continue with no attempt checkpoint falls through the ordinary order', () => {
    expect(chooseStartCheckpoint({ ...all, decision: 'continue', attemptCheckpointId: null })).toBe(
      'bay:visit',
    );
  });

  it('an ordinary visit: this visit, then the portal arrival, then the saved place (as before)', () => {
    expect(chooseStartCheckpoint(all)).toBe('bay:visit');
    expect(chooseStartCheckpoint({ ...all, decision: 'start', visitCheckpointId: undefined })).toBe(
      'bay:portal',
    );
    expect(chooseStartCheckpoint({ savedCheckpointId: 'bay:saved' })).toBe('bay:saved');
    expect(chooseStartCheckpoint({})).toBeUndefined();
  });

  it('an ordinary visit never uses an attempt checkpoint', () => {
    expect(chooseStartCheckpoint({ attemptCheckpointId: 'bay:attempt' })).toBeUndefined();
  });
});
