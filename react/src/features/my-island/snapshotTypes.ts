/**
 * The My Island snapshot contract, schema version 1 (MLI-02/03). Pure types: the server is
 * authoritative and the client never sends eligibility, quest, mastery, asset or child values.
 * Source of truth: docs/design/my-living-island/CONTRACTS.md. Change both together.
 */

export const ISLAND_SNAPSHOT_SCHEMA_VERSION = 1 as const;

/** The five fixed landmark sites, in display order. Stable ids: never renamed or reused. */
export const ISLAND_SLOT_IDS = [
  'lighthouse',
  'library',
  'botanical-garden',
  'invention-workshop',
  'museum',
] as const;
export type IslandSlotId = (typeof ISLAND_SLOT_IDS)[number];

/**
 * undeveloped: no eligible improvement (a calm, inviting site, never "missing").
 * ready: eligible, the child has not confirmed a choice yet.
 * built: the child confirmed a choice; after a cosmetic reset it stays built with the default look.
 */
export type IslandSlotState = 'undeveloped' | 'ready' | 'built';

/**
 * How a variant's model is named. `pending` is the clearly named placeholder used until the owner
 * answers decision D5 (lighthouse asset source): it carries no asset id and renders the calm
 * undeveloped marker, never a stand-in model.
 */
export type IslandAssetRef =
  | { readonly kind: 'asset'; readonly assetId: string }
  | { readonly kind: 'pending'; readonly pendingReason: 'D5_LIGHTHOUSE_ASSET' };

export interface IslandVariantOption {
  readonly variantKey: string;
  readonly definitionId: string;
  readonly assetRef: IslandAssetRef;
  readonly isDefault: boolean;
}

export interface IslandSlotSnapshot {
  readonly slotId: IslandSlotId;
  readonly state: IslandSlotState;
  /** Present when state is `built`. */
  readonly chosen: IslandVariantOption | null;
  /** Approved options; empty when `undeveloped`. */
  readonly options: readonly IslandVariantOption[];
  /** Optimistic concurrency token for PUT; 0 until the first choice. */
  readonly revision: number;
}

export interface IslandSnapshot {
  readonly schemaVersion: typeof ISLAND_SNAPSHOT_SCHEMA_VERSION;
  readonly template: {
    readonly templateId: string;
    readonly templateVersion: number;
    readonly sceneRegionId: string;
    readonly spawnId: string;
    readonly exitId: string;
  };
  readonly slots: readonly IslandSlotSnapshot[];
}

/** Body of PUT island/slots/<slotId>/. No child id, asset id, transform or eligibility. */
export interface ChooseVariantRequest {
  readonly variantKey: string;
  readonly expectedRevision: number;
}

/** Safe error codes. 404 (flag off, foreign or unknown child) carries no code. */
export type IslandErrorCode =
  | 'unknown_slot'
  | 'unknown_variant'
  | 'not_eligible'
  | 'stale_revision'
  | 'child_change_not_allowed';
