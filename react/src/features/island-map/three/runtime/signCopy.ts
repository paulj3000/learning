/**
 * Owner decision D24 (2026-12-06): readable sign text on 3D signposts is generated in code, as a
 * canvas-texture text face, with no new asset. A manifest names a sign by key only, so the words
 * are child-facing copy kept here (localizable, readable aloud, no em dashes) and never free text
 * in a manifest or from Django.
 *
 * Keys and English copy agreed with LAI 07 (LAI-NAV-07); bay keys are placed by LAI 01.
 */
export const SIGN_COPY = {
  'harbor.sign.welcome': 'Welcome Harbor',
  'harbor.sign.bridge': 'Fix the bridge here',
  'harbor.sign.toBay': 'To Pirate Builder Bay',
  'bay.sign.welcome': 'Pirate Builder Bay',
  'bay.sign.bridge': 'Fix the bridge here',
  'bay.sign.toHarbor': 'Back to Welcome Harbor',
} as const satisfies Record<string, string>;

export type SignTextKey = keyof typeof SIGN_COPY;

/** The text a sign shows and is read aloud as. */
export interface SignSpec {
  textKey: SignTextKey;
}

export function isSignTextKey(value: unknown): value is SignTextKey {
  return typeof value === 'string' && Object.hasOwn(SIGN_COPY, value);
}

export function signText(sign: SignSpec): string {
  return SIGN_COPY[sign.textKey];
}
