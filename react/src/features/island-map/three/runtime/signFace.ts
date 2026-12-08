import {
  CanvasTexture,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three';

/**
 * D24: a sign's words as a canvas-texture face (no asset). Two faces back to back, so the words
 * read the right way round from either side. Returns null where there is no 2D canvas (tests,
 * very old browsers): the sign is then still listed in the view's accessible "Signs here" text.
 *
 * The caller owns disposal through `dispose`.
 */
export const SIGN_FACE_HEIGHT = 1.55;
const WIDTH = 1.2;
const HEIGHT = 0.42;
const PIXELS_PER_UNIT = 256;

export interface SignFace {
  root: Group;
  dispose(): void;
}

export function createSignFace(
  text: string,
  doc: Document | undefined = globalThis.document,
): SignFace | null {
  const canvas = doc?.createElement('canvas');
  let context: CanvasRenderingContext2D | null = null;
  try {
    context = canvas?.getContext('2d') ?? null;
  } catch {
    context = null;
  }
  if (!canvas || !context) return null;
  canvas.width = Math.round(WIDTH * PIXELS_PER_UNIT);
  canvas.height = Math.round(HEIGHT * PIXELS_PER_UNIT);
  context.fillStyle = '#fff8e7';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = '#6b4a2b';
  context.lineWidth = 8;
  context.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);
  context.fillStyle = '#2b1d0e';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  let size = 56;
  do {
    context.font = `bold ${size}px sans-serif`;
    size -= 2;
  } while (size > 20 && context.measureText(text).width > canvas.width - 32);
  context.fillText(text, canvas.width / 2, canvas.height / 2);

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const geometry = new PlaneGeometry(WIDTH, HEIGHT);
  const material = new MeshBasicMaterial({ map: texture });
  const front = new Mesh(geometry, material);
  const back = new Mesh(geometry, material);
  front.position.z = 0.06;
  back.position.z = -0.06;
  back.rotation.y = Math.PI;
  const root = new Group();
  root.name = `sign:${text}`;
  root.position.y = SIGN_FACE_HEIGHT;
  root.add(front, back);
  return {
    root,
    dispose() {
      geometry.dispose();
      material.dispose();
      texture.dispose();
    },
  };
}
