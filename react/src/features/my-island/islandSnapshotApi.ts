import { childPath, djangoClient } from '../../api/djangoClient';
import { ApiError } from '../../api/errors';
import { read, type Reader } from '../../api/parse';
import type { ApiClient } from '../../api/client';
import {
  ISLAND_SLOT_IDS,
  ISLAND_SNAPSHOT_SCHEMA_VERSION,
  type IslandSlotSnapshot,
  type IslandSnapshot,
  type IslandVariantOption,
} from './snapshotTypes';

/**
 * MLI-06: `GET children/<id>/island/` (MLI-03). Read only: this module never writes a choice and
 * sends no body. The server is authoritative; the client checks the shape and the schema version
 * and draws nothing it does not recognise. Contract: docs/design/my-living-island/CONTRACTS.md.
 */
function parseOption(r: Reader): IslandVariantOption {
  const ref = r.field('assetRef');
  const kind = ref.field('kind').oneOf(['asset', 'pending'] as const);
  return {
    variantKey: r.field('variantKey').string(),
    definitionId: r.field('definitionId').string(),
    isDefault: r.field('isDefault').boolean(),
    assetRef:
      kind === 'asset'
        ? { kind: 'asset', assetId: ref.field('assetId').string() }
        : {
            kind: 'pending',
            pendingReason: ref.field('pendingReason').oneOf(['D5_LIGHTHOUSE_ASSET'] as const),
          },
  };
}

function parseSlot(r: Reader): IslandSlotSnapshot {
  return {
    slotId: r.field('slotId').oneOf(ISLAND_SLOT_IDS),
    state: r.field('state').oneOf(['undeveloped', 'ready', 'built'] as const),
    chosen: r.field('chosen').nullable(parseOption),
    options: r.field('options').array(parseOption),
    revision: r.field('revision').integer(),
  };
}

export function parseIslandSnapshot(data: unknown): IslandSnapshot {
  return read(data, (r) => {
    const version = r.field('schemaVersion').integer();
    if (version !== ISLAND_SNAPSHOT_SCHEMA_VERSION) {
      throw new ApiError('invalid_response', { code: `unsupported schema ${version}` });
    }
    const template = r.field('template');
    return {
      schemaVersion: ISLAND_SNAPSHOT_SCHEMA_VERSION,
      template: {
        templateId: template.field('templateId').string(),
        templateVersion: template.field('templateVersion').integer(),
        sceneRegionId: template.field('sceneRegionId').string(),
        spawnId: template.field('spawnId').string(),
        exitId: template.field('exitId').string(),
      },
      slots: r.field('slots').array(parseSlot),
    };
  });
}

export async function getIslandSnapshot(
  childId: string,
  client: ApiClient = djangoClient(),
): Promise<IslandSnapshot> {
  if (!childId) throw new ApiError('invalid_request', { code: 'empty_id' });
  const response = await client.request('GET', childPath(childId, 'island/'));
  return parseIslandSnapshot(response.data);
}
