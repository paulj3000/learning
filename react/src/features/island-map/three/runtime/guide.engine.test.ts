// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { GUIDE_MARKER_NAME } from './visual/guideMarker';
import { mount } from './testing/engineHarness';

/**
 * GitHub #221: `engine.guide`. The host names the entity; the engine marks it, pulses it, and
 * reports its bearing. Nothing is added to the scene until a host guides.
 */
describe('engine.guide', () => {
  it('adds nothing until a host guides, then marks a known entity and hides on null', () => {
    const h = mount();
    h.runFrames(1);
    expect(h.scene().getObjectByName(GUIDE_MARKER_NAME)).toBeUndefined();
    expect(h.engine.guide.bearing()).toBeNull();
    const pip = h.engine.guide.setTarget('dock-sign');
    expect(pip).toBe(true);
    h.runFrames(2);
    const marker = h.scene().getObjectByName(GUIDE_MARKER_NAME)!;
    expect(marker.visible).toBe(true);
    expect(h.engine.guide.bearing()).toMatchObject({ onScreen: expect.any(Boolean) });
    h.engine.guide.pulse(1);
    h.runFrames(2);
    expect(h.engine.guide.setTarget(null)).toBe(true);
    expect(marker.visible).toBe(false);
    h.engine.dispose();
    expect(h.engine.guide.setTarget('dock-sign')).toBe(false);
  });

  it('refuses an unknown entity and hides the marker', () => {
    const h = mount();
    h.runFrames(1);
    h.engine.guide.setTarget('dock-sign');
    expect(h.engine.guide.setTarget('nobody-here')).toBe(false);
    expect(h.scene().getObjectByName(GUIDE_MARKER_NAME)!.visible).toBe(false);
    h.engine.dispose();
  });
});
