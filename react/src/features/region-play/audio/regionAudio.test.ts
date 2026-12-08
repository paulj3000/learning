import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CC_SOUND,
  CROCODILE_CREEK_BELL_SOUNDS,
  CROCODILE_CREEK_REGION_ID,
  CROCODILE_CREEK_ZONE_AMBIENCE,
  FIREPEAK_REGION_ID,
  FIREPEAK_VOLCANO_REGION_ID,
  FIREPEAK_ZONE_AMBIENCE,
  FP_SOUND,
  NORTH_POLE_MOMENT_SOUNDS,
  NORTH_POLE_REGION_ID,
  NORTH_POLE_ZONE_AMBIENCE,
  NORTH_POLE_ZONE_PRIORITY,
  NP_SOUND,
  REGION_AUDIO,
  SILENT_REGION_AUDIO,
  TREASURE_RUSH_REGION_ID,
  momentSoundsFor,
  regionAudioFor,
  zoneAmbienceFor,
} from './regionAudio';
import { puzzleSolveCues } from '../soundCues';
import { builtInZonesFor, mergeZones } from './useTreasureRushAudio';
import {
  CUE_SOUNDS,
  ENTRY_AMBIENCE,
  MUSIC_CUES,
  TR_SOUND,
  ZONE_AMBIENCE,
  ZONE_PRIORITY,
} from './treasureRushSounds';

const FIREPEAK_ZONES = [
  'explorers-landing',
  'emberwood-forest',
  'lava-crossing',
  'crystal-caverns',
  'ancient-forge',
  'firepeak-summit',
  'heart-chamber',
];
const NORTH_POLE_ZONES = [
  'santas-landing',
  'christmas-village',
  'santas-workshop',
  'candy-cane-forest',
  'frozen-lake',
  'reindeer-stables',
  'gingerbread-village',
  'north-road',
  'snowflake-mountain',
  'north-pole-observatory',
];
const CUE_ID = /^(music|ambient|sfx|voice|ui)(\.[a-z0-9_]{1,30}){1,4}$/;

describe('region audio registry', () => {
  it('keeps Treasure Rush exactly as it was', () => {
    const tr = regionAudioFor(TREASURE_RUSH_REGION_ID);
    expect(tr.zoneAmbience).toBe(ZONE_AMBIENCE);
    expect(tr.zonePriority).toBe(ZONE_PRIORITY);
    expect(tr.entryAmbience).toBe(ENTRY_AMBIENCE);
    expect(tr.music).toBe(MUSIC_CUES);
    expect(tr.momentSounds).toBe(CUE_SOUNDS);
    expect(tr.checkpointCue).toBe(TR_SOUND.checkpoint);
    expect(tr.recoverCue).toBe(TR_SOUND.playerRecover);
    expect(zoneAmbienceFor(TREASURE_RUSH_REGION_ID, 'cove-zone-ruins')).toBe(TR_SOUND.ambientCave);
    expect(mergeZones([]).map((z) => z.id)).toEqual(Object.keys(ZONE_AMBIENCE));
  });

  it('resolves every Firepeak zone to its ambience', () => {
    expect(Object.keys(FIREPEAK_ZONE_AMBIENCE)).toEqual(FIREPEAK_ZONES);
    for (const zone of FIREPEAK_ZONES) {
      const cue = zoneAmbienceFor(FIREPEAK_REGION_ID, zone);
      expect(cue).toMatch(/^ambient\.firepeak\./);
    }
    expect(zoneAmbienceFor(FIREPEAK_REGION_ID, 'lava-crossing')).toBe(FP_SOUND.ambientLava);
    expect(zoneAmbienceFor(FIREPEAK_REGION_ID, 'cove-zone-ruins')).toBeNull();
    const zones = builtInZonesFor(REGION_AUDIO[FIREPEAK_REGION_ID]);
    expect(zones).toHaveLength(7);
    expect(new Set(zones.map((z) => z.priority)).size).toBe(7);
  });

  it('only names valid cue ids', () => {
    for (const cue of Object.values(FP_SOUND)) expect(cue).toMatch(CUE_ID);
  });

  it('maps the Firepeak moments and checkpoint cues', () => {
    const fp = regionAudioFor(FIREPEAK_REGION_ID);
    expect(fp.checkpointCue).toBe(FP_SOUND.checkpoint);
    expect(fp.recoverCue).toBe(FP_SOUND.lavaRespawn);
    expect(fp.music.victory).toBe(FP_SOUND.musicFinale);
    expect(momentSoundsFor(FIREPEAK_REGION_ID, 'crystalCollect')).toEqual([
      FP_SOUND.crystalCollect,
    ]);
    expect(momentSoundsFor(FIREPEAK_REGION_ID, 'puzzleComplete')).toEqual([
      FP_SOUND.puzzleComplete,
    ]);
    expect(momentSoundsFor(FIREPEAK_REGION_ID, 'restoration')).toEqual([FP_SOUND.restore]);
    expect(momentSoundsFor(FIREPEAK_REGION_ID, 'questComplete')).toEqual([FP_SOUND.complete]);
    expect(momentSoundsFor(FIREPEAK_REGION_ID, 'chestOpen')).toEqual([]);
    expect(momentSoundsFor(TREASURE_RUSH_REGION_ID, 'crystalCollect')).toEqual([]);
  });

  it('resolves every North Pole zone to its ambience', () => {
    expect(Object.keys(NORTH_POLE_ZONE_AMBIENCE)).toEqual(NORTH_POLE_ZONES);
    for (const zone of NORTH_POLE_ZONES) {
      expect(zoneAmbienceFor(NORTH_POLE_REGION_ID, zone)).toMatch(/^ambient\.north_pole\./);
    }
    expect(zoneAmbienceFor(NORTH_POLE_REGION_ID, 'frozen-lake')).toBe(NP_SOUND.ambientLake);
    expect(zoneAmbienceFor(NORTH_POLE_REGION_ID, 'snowflake-mountain')).toBe(
      NP_SOUND.ambientMountain,
    );
    expect(zoneAmbienceFor(NORTH_POLE_REGION_ID, 'lava-crossing')).toBeNull();
    expect(zoneAmbienceFor(FIREPEAK_REGION_ID, 'frozen-lake')).toBeNull();
    expect(zoneAmbienceFor(TREASURE_RUSH_REGION_ID, 'frozen-lake')).toBeNull();
    const zones = builtInZonesFor(REGION_AUDIO[NORTH_POLE_REGION_ID]);
    expect(zones).toHaveLength(10);
    expect(new Set(zones.map((z) => z.priority)).size).toBe(10);
    expect(Object.keys(NORTH_POLE_ZONE_PRIORITY).sort()).toEqual([...NORTH_POLE_ZONES].sort());
    const road = NORTH_POLE_ZONE_PRIORITY['north-road'];
    for (const zone of NORTH_POLE_ZONES) {
      if (zone !== 'north-road') expect(NORTH_POLE_ZONE_PRIORITY[zone]).toBeGreaterThan(road);
    }
  });

  it('only names valid North Pole cue ids, all on the north_pole prefix', () => {
    for (const cue of Object.values(NP_SOUND)) {
      expect(cue).toMatch(CUE_ID);
      expect(cue).toMatch(/^(music|ambient|sfx|voice)\.north_pole\./);
    }
    expect(Object.values(NP_SOUND)).toHaveLength(25);
    expect(new Set(Object.values(NP_SOUND)).size).toBe(25);
  });

  it('maps the North Pole music, entry ambience, moments and checkpoint cues', () => {
    const np = regionAudioFor(NORTH_POLE_REGION_ID);
    expect(np.entryAmbience).toBe(NP_SOUND.ambientLanding);
    expect(np.music).toEqual({
      explore: NP_SOUND.musicVillage,
      puzzle: NP_SOUND.musicVillage,
      victory: NP_SOUND.musicCelebration,
    });
    expect(np.checkpointCue).toBe(NP_SOUND.checkpoint);
    expect(np.recoverCue).toBe(NP_SOUND.respawn);
    expect(momentSoundsFor(NORTH_POLE_REGION_ID, 'keyPickup')).toEqual([NP_SOUND.collect]);
    expect(momentSoundsFor(NORTH_POLE_REGION_ID, 'crystalCollect')).toEqual([NP_SOUND.fragment]);
    expect(momentSoundsFor(NORTH_POLE_REGION_ID, 'answerRight')).toEqual([NP_SOUND.answerRight]);
    expect(momentSoundsFor(NORTH_POLE_REGION_ID, 'answerRetry')).toEqual([NP_SOUND.answerRetry]);
    expect(momentSoundsFor(NORTH_POLE_REGION_ID, 'questComplete')).toEqual([
      NP_SOUND.questComplete,
    ]);
    expect(momentSoundsFor(NORTH_POLE_REGION_ID, 'restoration')).toEqual([NP_SOUND.starRestored]);
    expect(momentSoundsFor(NORTH_POLE_REGION_ID, 'chestOpen')).toEqual([]);
    // Every moment is present, and every cue it plays belongs to North Pole.
    for (const cues of Object.values(NORTH_POLE_MOMENT_SOUNDS)) {
      for (const cue of cues) expect(cue).toContain('.north_pole.');
    }
  });

  it('leaves Treasure Rush and Firepeak untouched by the North Pole entry', () => {
    expect(momentSoundsFor(TREASURE_RUSH_REGION_ID, 'answerRight')).toEqual(
      regionAudioFor(TREASURE_RUSH_REGION_ID).momentSounds.answerRight,
    );
    expect(momentSoundsFor(FIREPEAK_REGION_ID, 'answerRight')).toEqual([]);
    expect(momentSoundsFor(FIREPEAK_REGION_ID, 'keyPickup')).toEqual([]);
    expect(regionAudioFor(FIREPEAK_REGION_ID).recoverCue).toBe(FP_SOUND.lavaRespawn);
    expect(Object.keys(REGION_AUDIO)).toEqual([
      TREASURE_RUSH_REGION_ID,
      FIREPEAK_REGION_ID,
      FIREPEAK_VOLCANO_REGION_ID,
      NORTH_POLE_REGION_ID,
      CROCODILE_CREEK_REGION_ID,
    ]);
  });

  it('keeps each realm finale to its own realm (GE-070 QA item 18)', () => {
    // Returning to Pip with the treasure completes Pip's quest; the Treasure Rush finale is its
    // own (TR-14, on main since 2026-11-03), never a Firepeak cue.
    const tr = regionAudioFor(TREASURE_RUSH_REGION_ID);
    expect(momentSoundsFor(TREASURE_RUSH_REGION_ID, 'questComplete')).toEqual([
      TR_SOUND.questComplete,
    ]);
    expect(tr.music.victory).toBe(TR_SOUND.musicVictory);
    const firepeakCues = new Set<string>(Object.values(FP_SOUND));
    const trCues = [
      ...Object.values(tr.momentSounds).flat(),
      ...Object.values(tr.music),
      ...Object.values(tr.zoneAmbience),
      tr.entryAmbience,
      tr.checkpointCue,
      tr.recoverCue,
    ];
    expect(trCues.filter((cue) => cue && firepeakCues.has(cue))).toEqual([]);
    // A solve that finishes no quest raises no finale anywhere.
    expect(
      puzzleSolveCues('OBSERVE_FEATURES', {
        correct: true,
        solvedNow: true,
        questUpdates: [{ justCompleted: false }],
      }),
    ).not.toContain('questComplete');
    expect(
      puzzleSolveCues('OBSERVE_FEATURES', {
        correct: true,
        solvedNow: true,
        questUpdates: [{ justCompleted: true }],
      }),
    ).toContain('questComplete');
  });

  it('gives Firepeak Volcano the Heart cues, never the cove (#246 audit)', () => {
    const volcano = regionAudioFor(FIREPEAK_VOLCANO_REGION_ID);
    const heart = regionAudioFor(FIREPEAK_REGION_ID);
    expect(volcano).toBe(REGION_AUDIO[FIREPEAK_VOLCANO_REGION_ID]);
    expect(volcano.music).toEqual(heart.music);
    expect(volcano.momentSounds).toBe(heart.momentSounds);
    expect(volcano.entryAmbience).toBe(FP_SOUND.ambientLanding);
    expect(volcano.checkpointCue).toBe(FP_SOUND.checkpoint);
    expect(volcano.recoverCue).toBe(FP_SOUND.lavaRespawn);
    // The Heart's own entity sounds and summit hazards stay in the Heart.
    expect(volcano.entityMomentSounds).toBeUndefined();
    expect(volcano.hazardWarnings).toBeUndefined();
    expect(momentSoundsFor(FIREPEAK_VOLCANO_REGION_ID, 'keyPickup')).toEqual([]);
    expect(momentSoundsFor(FIREPEAK_VOLCANO_REGION_ID, 'chestOpen')).toEqual([]);
  });

  it('falls back silently for an unknown region', () => {
    expect(() => regionAudioFor('nowhere')).not.toThrow();
    // An unregistered region (a new Place) is silent, never another realm's sounds (#246 audit).
    const none = regionAudioFor('nowhere');
    expect(none).toBe(SILENT_REGION_AUDIO);
    expect(none.entryAmbience).toBeNull();
    expect(Object.values(none.music).filter(Boolean)).toEqual([]);
    expect(Object.values(none.momentSounds).flat()).toEqual([]);
    expect(Object.keys(none.momentSounds).sort()).toEqual(Object.keys(CUE_SOUNDS).sort());
    expect(momentSoundsFor('nowhere', 'keyPickup')).toEqual([]);
    expect(none.checkpointCue).toBe('');
    expect(none.recoverCue).toBe('');
    expect(zoneAmbienceFor('nowhere', 'lava-crossing')).toBeNull();
    expect(zoneAmbienceFor('', '')).toBeNull();
    expect(momentSoundsFor('nowhere', 'puzzleComplete')).toEqual([]);
  });

  it('gives Crocodile Creek its own ambience, splash and Creek moments (TR2-07)', () => {
    const creek = regionAudioFor(CROCODILE_CREEK_REGION_ID);
    expect(creek).not.toBe(regionAudioFor(TREASURE_RUSH_REGION_ID));
    // Every zone the layout draws (crocodile_creek_layout.zones()) has an ambience.
    expect(Object.keys(CROCODILE_CREEK_ZONE_AMBIENCE).sort()).toEqual(
      [
        'cc-zone-cavern',
        'cc-zone-grotto',
        'cc-zone-high-nest',
        'cc-zone-ravine',
        'cc-zone-shallows',
        'cc-zone-trailhead',
      ].sort(),
    );
    expect(zoneAmbienceFor(CROCODILE_CREEK_REGION_ID, 'cc-zone-grotto')).toBe(
      CC_SOUND.ambientWaterfall,
    );
    expect(creek.entryAmbience).toBe(CC_SOUND.ambientCreek);
    expect(creek.recoverCue).toBe(CC_SOUND.splash);
    expect(momentSoundsFor(CROCODILE_CREEK_REGION_ID, 'doubloonCollect')).toEqual([
      CC_SOUND.doubloon,
    ]);
    expect(momentSoundsFor(CROCODILE_CREEK_REGION_ID, 'switchFlip')).toEqual([CC_SOUND.bell]);
    expect(momentSoundsFor(CROCODILE_CREEK_REGION_ID, 'chestOpen')).toEqual(CUE_SOUNDS.chestOpen);
    // The cove and the other realms stay silent for the new moments.
    for (const region of [TREASURE_RUSH_REGION_ID, FIREPEAK_REGION_ID, NORTH_POLE_REGION_ID]) {
      expect(momentSoundsFor(region, 'doubloonCollect')).toEqual([]);
      expect(momentSoundsFor(region, 'targetCommit')).toEqual([]);
    }
    for (const cue of Object.values(CC_SOUND)) expect(cue).toMatch(CUE_ID);
  });

  it('rings each grotto bell as its own note, bumped or added from the panel (LAI 07)', () => {
    const note = (entityId?: string) =>
      momentSoundsFor(CROCODILE_CREEK_REGION_ID, 'switchFlip', entityId);
    expect(note('cc-bell-a')).toEqual(['sfx.bell.ring_1']);
    expect(note('cc-bell-b')).toEqual(['sfx.bell.ring_2']);
    expect(note('cc-bell-c')).toEqual(['sfx.bell.ring_3']);
    // The coconut a bell is bumped through rings that same bell.
    for (const letter of ['a', 'b', 'c']) {
      expect(note(`cc-bell-${letter}-coconut`)).toEqual(note(`cc-bell-${letter}`));
    }
    // No entity, or one with no note of its own: the moment's sound.
    expect(note()).toEqual([CC_SOUND.bell]);
    expect(note('cc-stone-1')).toEqual([CC_SOUND.bell]);
    // Only switchFlip is per bell, and only in the Creek.
    expect(momentSoundsFor(CROCODILE_CREEK_REGION_ID, 'targetCommit', 'cc-bell-a')).toEqual([
      CC_SOUND.targetCommit,
    ]);
    expect(momentSoundsFor(TREASURE_RUSH_REGION_ID, 'switchFlip', 'cc-bell-a')).toEqual(
      momentSoundsFor(TREASURE_RUSH_REGION_ID, 'switchFlip'),
    );
    // Every mapped entity is one the Creek scene draws.
    const scene = readFileSync(
      resolve(process.cwd(), '../lai/apps/regions/crocodile_creek_scene.json'),
      'utf8',
    );
    for (const entityId of Object.keys(CROCODILE_CREEK_BELL_SOUNDS)) {
      expect(scene).toContain(`"${entityId}"`);
    }
  });
});
