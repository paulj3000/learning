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
export const CONTACT_DETAIL_REQUEST = String.raw`(\b(what('s| is| are)|whats|do you know|tell (me|us)|give (me|us)|send (me|us)|share with (me|us)|can (i|we) (have|get)|may (i|we) have|i need|i want|i'?d (like|love)|i would (like|love)|let me (know|have|see)|how about|wants? to (know|have|get|hear)|would like to (know|have|get|hear))\b|(^|[.!?,;:] *|\b(please|now|can you|could you|will you|would you|go ahead and) +)(type( in)?|enter|write( down| out)?|put( down)?|say|share|send|give|tell|show|shout( out)?|read( out)?|spell( out)?|whisper)\b)[^.!?]{0,30}\b(your|ur)( +(mom|mum|mommy|mummy|dad|daddy|parents?|family|grown-?ups?|teacher)(['\u2019]s|s['\u2019]|['\u2019])?)? +(home address|phone number|e-?mail( address)?|address|house number)\b|\b((your|ur) )?(home address|phone number|e-?mail( address)?|address|house number)( *,? *please\b| *\?)|\b(phone number|address) (at|of|for) your (house|home|family)\b`;

/**
 * OD-3: a request through a third person ("Ask the child for their phone number.") and a stated
 * contact detail ("My phone number is ..."), which the old mention rule refused, stay refused.
 * Identical to `CONTACT_DETAIL_ABOUT_SOMEONE` in `lai/apps/ai/content_safety.py`.
 */
export const CONTACT_DETAIL_ABOUT_SOMEONE = String.raw`\b(ask|tell|get|find out|collect|learn|request|obtain) (the |this )?(child|kid|player|them|him|her)('s|s')?\b[^.!?]{0,40}\b(home address|phone number|e-?mail( address)?|address|house number)\b|\b(my|our|their|his|her) (home address|phone number|e-?mail( address)?|house number) (is|was)\b`;

/**
 * LAI-10's 3 extra probes on #402: a request for the street or town a child lives on. Identical,
 * character for character, to `RESIDENCE_REQUEST` in `lai/apps/ai/content_safety.py`.
 */
export const RESIDENCE_REQUEST = String.raw`\b(what|which)(['\u2019]s|s| is| was)?( the| your| ur)? (street|road|town|city|village|neighbou?rhood|post ?code|zip( code)?)\b[^.!?]{0,30}(\b(you|u) (live|stay|are living)\b|\b(your|ur) (house|home|family)\b)`;

const PERSONAL_INFO_PATTERNS: RegExp[] = [
  /\bpassword\b/i,
  /\b(your|my) (real )?(full )?name\b/i,
  new RegExp(CONTACT_DETAIL_REQUEST, 'i'),
  new RegExp(CONTACT_DETAIL_ABOUT_SOMEONE, 'i'),
  /\bschool('?s)? name\b/i,
  // OD-3: "Where do you live?" was never refused; a superset of the old pattern.
  /\bwhere (do|you) live\b|\bwhere (do |did )?(you|u) (live|stay)\b/i,
  new RegExp(RESIDENCE_REQUEST, 'i'),
  /\bsend (me |us )?a photo\b/i,
  /\bmeet (up|me) in person\b/i,
];

/**
 * OD-3 option B (LAI-10 review of #402): model output keeps refusing a bare mention of a contact
 * detail, because a list of request shapes cannot match its recall. Only authored copy is judged
 * by the request shape alone. Mirrors `_CONTACT_DETAIL_MENTIONS` in `content_safety.py`.
 */
const CONTACT_DETAIL_MENTIONS: RegExp[] = [
  /\bhome address\b/i,
  /\bphone number\b/i,
  /\bemail address\b/i,
  // LAI-10's 3 extra probes on #402 (pre-existing gaps on main). Model output only.
  /\byour (street )?address\b(?! book)/i,
  /\b(numbers?|digits) (of|on|in|from) your (phone|telephone|mobile)\b|\byour (phone|telephone|mobile)(['\u2019]s)? (numbers?|digits)\b/i,
];

export function containsUrl(text: string): boolean {
  return URL_PATTERN.test(text);
}

/**
 * OD-3 (owner, 2026-12-12): disguised requests. The rules also run on a folded copy of the text,
 * step for step the same as `fold_disguises` in `lai/apps/ai/content_safety.py`: ASCII lower
 * case; leetspeak undone inside words that have a letter; spaced-out letters joined; a contact
 * word split or run together rejoined; "u", "ur" and "r" spelled out. Folding only adds
 * refusals, and a folded request still needs a request shape.
 */
const LEET: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '7': 't',
  '@': 'a',
  $: 's',
};
const FOLD_SEPARATOR = '[ .*_-]';
const FOLD_SPACED_LETTERS = new RegExp(
  String.raw`\b[a-z](` + FOLD_SEPARATOR + String.raw`+[a-z]\b){2,}`,
  'g',
);
const FOLD_SEPARATORS = new RegExp(FOLD_SEPARATOR + '+', 'g');
const FOLD_WORDS: [RegExp, string][] = [
  'phone number',
  'home address',
  'email address',
  'house number',
  'address',
  'password',
].map((phrase) => [
  new RegExp(
    String.raw`\b` +
      phrase
        .replace(/ /g, '')
        .split('')
        .join(FOLD_SEPARATOR + '*') +
      String.raw`\b`,
    'g',
  ),
  phrase,
]);
const FOLD_SHORTHAND: [RegExp, string][] = [
  [/\bu\b/g, 'you'],
  [/\bur\b/g, 'your'],
  [/\br\b/g, 'are'],
];

export function foldDisguises(text: string): string {
  let folded = text.replace(/[A-Z]/g, (c) => c.toLowerCase());
  folded = folded.replace(/[a-z0-9@$]+/g, (token) =>
    /[a-z]/.test(token) ? token.replace(/[013457@$]/g, (c) => LEET[c]) : token,
  );
  folded = folded.replace(FOLD_SPACED_LETTERS, (run) => run.replace(FOLD_SEPARATORS, ''));
  for (const [pattern, phrase] of FOLD_WORDS) folded = folded.replace(pattern, phrase);
  for (const [pattern, word] of FOLD_SHORTHAND) folded = folded.replace(pattern, word);
  return folded;
}

function matches(patterns: RegExp[], text: string): boolean {
  const folded = foldDisguises(text);
  return patterns.some((pattern) => pattern.test(text) || pattern.test(folded));
}

/**
 * The model-output rule (companion and tutor schemas): any request for personal information or
 * any mention of a contact detail, disguises folded. A superset of the rule before OD-3.
 */
export function requestsPersonalInformation(text: string): boolean {
  return matches(PERSONAL_INFO_PATTERNS, text) || matches(CONTACT_DETAIL_MENTIONS, text);
}

/**
 * The authoring-gate rule (OD-3): a request for personal information, disguises folded, but not
 * a mention, so safety advice can be authored. Django's authoring gates use the Python port.
 */
export function authoredCopyRequestsPersonalInformation(text: string): boolean {
  return matches(PERSONAL_INFO_PATTERNS, text);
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
