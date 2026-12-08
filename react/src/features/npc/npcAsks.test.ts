import { describe, expect, it } from 'vitest';
import { ApiError } from '../../api/errors';
import { isNpcAsk, NPC_ASKS, parseAskAnswer, parseAskOptions } from './npcAsks';

describe('npc asks contract', () => {
  it('is the closed set the server accepts', () => {
    expect(NPC_ASKS).toEqual(['HINT', 'NEXT_STEP', 'ABOUT_HERE']);
    expect(isNpcAsk('NEXT_STEP')).toBe(true);
    expect(isNpcAsk('TELL_ME_ANYTHING')).toBe(false);
    expect(isNpcAsk(undefined)).toBe(false);
  });

  it('keeps known asks once, skips unknown ones and blank labels', () => {
    const options = parseAskOptions({
      contractVersion: 1,
      asks: [
        { ask: 'HINT', label: 'Can I have a hint?' },
        { ask: 'CHAT', label: 'Talk about anything' },
        { ask: 'NEXT_STEP', label: '   ' },
        { ask: 'ABOUT_HERE', label: 'Where am I?' },
        { ask: 'HINT', label: 'Again?' },
      ],
    });
    expect(options).toEqual([
      { ask: 'HINT', label: 'Can I have a hint?' },
      { ask: 'ABOUT_HERE', label: 'Where am I?' },
    ]);
  });

  it('rejects a malformed list', () => {
    expect(() => parseAskOptions({ asks: 'HINT' })).toThrow(ApiError);
    expect(() => parseAskOptions({ asks: [{ ask: 'HINT' }] })).toThrow(ApiError);
  });

  it('reads an answer, and an older server without the echoed ask', () => {
    const hint = {
      text: 'Next on your quest: Find the map pieces.',
      source: 'FALLBACK',
      speech: null,
    };
    expect(parseAskAnswer({ contractVersion: 1, hint, ask: 'NEXT_STEP' }, 'NEXT_STEP')).toEqual({
      ask: 'NEXT_STEP',
      text: hint.text,
      source: 'FALLBACK',
    });
    expect(parseAskAnswer({ contractVersion: 1, hint }, 'HINT').ask).toBe('HINT');
    expect(() => parseAskAnswer({ hint: { ...hint, source: 'MODEL' } }, 'HINT')).toThrow(ApiError);
  });
});
