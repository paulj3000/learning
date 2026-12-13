import { describe, expect, it } from 'vitest';
import { read } from '../../../api/parse';
import { destinationAccess } from './accessApi';

const ANSWER = {
  version: 1,
  places: [
    { slug: 'pirate-builder-bay', island: 'learning-adventure-island', open: true },
    {
      slug: 'north-pole-village',
      island: 'north-pole',
      open: false,
      reason: 'ISLAND_LOCKED',
      hint: 'Sail north.',
    },
  ],
  areas: [
    { regionId: 'treasure-rush-cove', place: 'pirate-builder-bay', open: true },
    {
      regionId: 'firepeak-heart',
      place: 'firepeak-heart',
      open: false,
      reason: 'PREREQUISITE',
      missing: ['FIREPEAK_VOLCANO_AWAKENED'],
    },
  ],
};

describe("Django's destination access answer (NAV-ENGINE-02c reads 02a)", () => {
  it('reads every decision, with its reason, hint and missing keys', () => {
    expect(read(ANSWER, destinationAccess)).toEqual({
      version: 1,
      places: [
        { slug: 'pirate-builder-bay', open: true },
        { slug: 'north-pole-village', open: false, reason: 'ISLAND_LOCKED', hint: 'Sail north.' },
      ],
      areas: [
        { regionId: 'treasure-rush-cove', open: true },
        {
          regionId: 'firepeak-heart',
          open: false,
          reason: 'PREREQUISITE',
          missing: ['FIREPEAK_VOLCANO_AWAKENED'],
        },
      ],
    });
  });

  it('refuses another contract version, so callers fail closed', () => {
    expect(() => read({ ...ANSWER, version: 2 }, destinationAccess)).toThrow(/version 2/);
  });

  it('refuses a malformed answer rather than guessing', () => {
    expect(() =>
      read({ ...ANSWER, places: [{ slug: 'x', open: 'yes' }] }, destinationAccess),
    ).toThrow();
    expect(() => read({ version: 1, places: [] }, destinationAccess)).toThrow();
    expect(() => read(null, destinationAccess)).toThrow();
  });
});
