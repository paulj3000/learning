/**
 * Child-facing words for leaving an island (AP-04). Kept together so they
 * can be read aloud and localised; no em dashes (CLAUDE.md section 13).
 */
export const LEAVE_ISLAND_COPY = {
  leave: 'Leave island',
  leaving: 'Saving your adventure...',
  confirmTitle: 'Leave the island now?',
  /** D-NAV-16: the same choice for "Back to ..." exits. Leaving is as easy as staying. */
  confirmPlaceTitle: 'Leave this place now?',
  leavePlace: 'Go now',
  confirmBody: 'Your adventure is saved. You can come back and keep going any time.',
  stay: 'Keep playing',
  welcomeBack: 'Your adventure is saved. Where would you like to go next?',
} as const;
