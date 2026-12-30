import { useMemo } from 'react';
import { AvatarPreview, type MountPreview } from './AvatarPreview';
import { previewLoadAsset } from './previewLoader';
import type { AvatarOptions, AvatarSelection } from './avatarOptions';
import type { ServedAppearance } from '../npc-manager/engine/servedAppearance';
import { npcModelLoaderFor } from '../npc-manager/api/npcModelLoader';

/** The runtime is loaded only when a preview is shown, so the dashboard bundle stays light. */
const mountLazily: MountPreview = async (canvas, source, options) => {
  const { mountCharacterPreview } = await import('../npc-manager/preview/mountCharacterPreview');
  return mountCharacterPreview(canvas, source, options);
};

const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

interface AvatarPreviewHostProps {
  childId: string;
  base: ServedAppearance | null;
  options: AvatarOptions;
  selection: AvatarSelection;
}

/** The preview for the parent dashboard: the real loader (parent token) and the real mount. */
export function AvatarPreviewHost({ childId, base, options, selection }: AvatarPreviewHostProps) {
  const load = useMemo(() => previewLoadAsset(npcModelLoaderFor(childId)), [childId]);
  return (
    <AvatarPreview
      base={base}
      options={options}
      selection={selection}
      load={load}
      mount={mountLazily}
      reducedMotion={prefersReducedMotion()}
    />
  );
}
