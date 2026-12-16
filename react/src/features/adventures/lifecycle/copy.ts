/**
 * LAI-ADV-LIFECYCLE-01b: every word the adventure entry dialog says, in one place so it can be
 * localized and read aloud. Calm and short, no time pressure, no "hurry", no loss framing, and no
 * em dashes (CLAUDE.md section 13). Each line also has a speech line id (`ENTRY_LINE_IDS`): when
 * Django has the approved recording it is spoken, otherwise the text is shown as the caption.
 */
export const ENTRY_COPY = {
  inProgressTitle: (title: string) => `Welcome back to ${title}!`,
  inProgressBody: 'You started this adventure before. What would you like to do?',
  replayInProgressTitle: (title: string) => `Welcome back to ${title}!`,
  replayInProgressBody: 'You are playing this adventure again. What would you like to do?',
  completedTitle: (title: string) => `You finished ${title}!`,
  completedBody: 'You can play it again, or go back. Everything you did stays saved.',
  continue: 'Continue Adventure',
  startOver: 'Start Over',
  playAgain: 'Play Again',
  goBack: 'Go Back',
  confirmTitle: 'Start this adventure from the beginning?',
  confirmBody: 'Your stars and everything you fixed on the island stay saved.',
  confirmYes: 'Yes, start over',
  confirmNo: 'No, keep my place',
  hearAgain: 'Hear it again',
  loading: 'Getting your adventure ready...',
  working: 'One moment...',
  unavailable: 'This adventure is resting right now. Let us go back and find another one.',
  notFound: 'We could not find that adventure.',
  notAllowed: 'This is not open for you right now. Please ask a grown-up.',
  failed: 'We could not open this adventure just now.',
  tryAgain: 'Try again',
  changed: 'Your adventure changed in another place. Here is where it is now.',
} as const;

/**
 * The speech line ids, one per narrated dialog state. Django seeds them, with these exact texts,
 * from `lai/apps/speech/adventure_entry_speech.json` (`seed_adventure_entry_speech_lines`). A line
 * id is lowercase words joined by hyphens.
 */
export const ENTRY_LINE_IDS = {
  inProgress: 'adventure-entry-in-progress',
  replayInProgress: 'adventure-entry-replay-in-progress',
  completed: 'adventure-entry-completed',
  confirmStartOver: 'adventure-entry-confirm-start-over',
} as const;

/** What the dialog narrates: each line id with the text its caption shows. */
export function entrySpeechLines(): { id: string; text: string }[] {
  return [
    { id: ENTRY_LINE_IDS.inProgress, text: ENTRY_COPY.inProgressBody },
    { id: ENTRY_LINE_IDS.replayInProgress, text: ENTRY_COPY.replayInProgressBody },
    { id: ENTRY_LINE_IDS.completed, text: ENTRY_COPY.completedBody },
    { id: ENTRY_LINE_IDS.confirmStartOver, text: ENTRY_COPY.confirmBody },
  ];
}
