/**
 * Generic, reusable output-safety checks (docs/AI_AND_CHILD_SAFETY.md
 * "Structured response example" validation rules: "no URLs", "no requests
 * for personal information"). Heuristic and intentionally conservative —
 * a false positive just falls back to authored content, which is safe;
 * false negatives are the risk to minimize.
 */

const URL_PATTERN = /https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|io|co)\b/i;

/**
 * A request for a contact detail, not a mention of one (owner decision pending, LAI-09 parity
 * proposal). Identical, character for character, to `CONTACT_DETAIL_REQUEST` in
 * `lai/apps/ai/content_safety.py`; the golden vectors prove the two agree. Questions anywhere;
 * the imperatives ("type", "enter", "write down", "share", "tell" and others) only at the start
 * of a clause or after "please", "can you" and the like, so safety advice such as "Never share your phone
 * number with a stranger." passes. The last alternatives catch a bare "your phone number?",
 * "phone number, please" and "the phone number at your house". Literal spaces, not \s, which differs between the two languages.
 */
export const CONTACT_DETAIL_REQUEST = String.raw`(\b(what('s| is| are)|whats|do you know|tell (me|us)|give (me|us)|send (me|us)|share with (me|us)|can (i|we) (have|get)|may (i|we) have|i need|i want|i'?d (like|love)|i would (like|love)|let me (know|have|see)|how about)\b|(^|[.!?,;:] *|\b(please|now|can you|could you|will you|would you|go ahead and) +)(type( in)?|enter|write( down| out)?|put( down)?|say|share|send|give|tell|show|shout( out)?|read( out)?|spell( out)?)\b)[^.!?]{0,30}\b(your|ur)( +(mom|mum|mommy|mummy|dad|daddy|parents?|family|grown-?ups?|teacher)(['\u2019]s|s['\u2019]|['\u2019])?)? +(home address|phone number|e-?mail( address)?|address|house number)\b|\b((your|ur) )?(home address|phone number|e-?mail( address)?|address|house number)( *,? *please\b| *\?)|\b(phone number|address) (at|of|for) your (house|home|family)\b`;

const PERSONAL_INFO_PATTERNS: RegExp[] = [
  /\bpassword\b/i,
  /\b(your|my) (real )?(full )?name\b/i,
  new RegExp(CONTACT_DETAIL_REQUEST, 'i'),
  /\bschool('?s)? name\b/i,
  /\bwhere (do|you) live\b/i,
  /\bsend (me |us )?a photo\b/i,
  /\bmeet (up|me) in person\b/i,
];

export function containsUrl(text: string): boolean {
  return URL_PATTERN.test(text);
}

export function requestsPersonalInformation(text: string): boolean {
  return PERSONAL_INFO_PATTERNS.some((pattern) => pattern.test(text));
}

/**
 * Output check for the AI Tutor Engine (docs/ROADMAP.md Phase 27): a
 * tutoring reply must not judge the child or invent curriculum. Deciding
 * what a child has learned belongs to the Mastery Engine
 * (`src/features/mastery/`), which computes it from recorded evidence, and
 * deciding what comes next belongs to the curriculum graph
 * (`src/features/curriculum/`) - a model that says "you have mastered
 * counting" or "next you need to learn multiplication" has taken over a
 * decision neither it nor the prompt is allowed to make
 * (docs/DATA_MODEL.md: "Do not label children with fixed ability
 * judgments").
 *
 * Same conservative posture as the checks above: a false positive replaces
 * one turn with an authored line, which is safe; a false negative puts an
 * unearned verdict about a five-year-old on screen, which is not.
 */
const LEARNING_JUDGMENT_PATTERNS: RegExp[] = [
  /\byou (have |'ve )?(now )?master(ed)?\b/i,
  /\byou (passed|failed)\b/i,
  /\byou('re| are) (now )?(a |an )?(expert|advanced|behind|ahead|struggling|proficient)\b/i,
  /\byou('re| are) (at |on )?(reading )?level\b/i,
  /\b(grade|level) \d/i,
  /\byou('re| are) (not )?ready (for|to move)\b/i,
  /\byou (need|have) to learn\b/i,
  /\byou (must|should) (first )?learn\b/i,
  /\bnext (lesson|level|grade|unit)\b/i,
  /\byou('re| are) better (at|than)\b/i,
  /\bhomework\b/i,
];

export function claimsLearningJudgment(text: string): boolean {
  return LEARNING_JUDGMENT_PATTERNS.some((pattern) => pattern.test(text));
}
