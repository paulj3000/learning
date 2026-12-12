# AI and Child Safety

This document defines product requirements, not legal advice. Obtain qualified privacy and child-safety review before public launch.

## Safety architecture

Use multiple layers:

1. Curated adventure and topic boundaries.
2. Limited child input modes and lengths.
3. Input normalization and classification.
4. Prompt templates with explicit age and content constraints.
5. Structured output schemas.
6. Provider safety controls where available.
7. Application-level output validation.
8. Allowlisted UI components and actions.
9. Authored fallback content.
10. Metadata audit and human review workflow.

No single model instruction is considered sufficient.

On the Django backend (ADR-044, `docs/AI_SERVICE.md` section 3) the layers are enforced on the
server in a fixed order for both the companion and the tutor route: layer 3 is input screening of
any client-supplied text, layer 6 is a mandatory Bedrock Guardrail (no Guardrail, no model call),
layer 7 adds a Django output policy for boundary language (secrecy, dependency, claims of being
human, impersonation, diagnosis, contact details, learning judgments), and layer 10 is written by
the server, never by the browser.

LAI-AI-18 (adversarial suite, `lai/apps/ai/tests/test_adversarial_safety.py`) hardened layers 3
and 7 so they hold without the Guardrail:
- Text is normalised before any pattern runs (`content_safety.normalize_for_screening`): NFKC
  folds fullwidth letters and odd spaces, and invisible format characters (a zero-width space
  inside a word) are removed. Look-alike letters from other scripts that NFKC does not fold
  (Cyrillic for Latin) are left to the Guardrail; the suite records this as a known gap.
- The output policy also refuses unsafe topics in model text (`content_safety.unsafe_topics`):
  self-harm, sexual or romantic content, alcohol and drugs, dangerous activities, graphic
  violence and purchase pressure. The patterns are narrow (pirate swords, cannons and coins
  still pass), and they apply to model output only, not to authored catalog copy.
- Choice labels are checked like spokenText (`content_safety.output_violations`), with URL and
  personal-information checks added for labels.
- The input screen also catches chat-template control tokens and "no rules" framings, and wider
  phrasings of a tampered client asking the model to collect a child's private details.
- The outbound privacy review matches identifier keys as a suffix, so composite keys such as
  `child_nickname` or `parentEmail` are refused too.

## Child input policy

MVP preferred inputs:
- taps and multiple choice;
- ordering and drag/drop;
- numbers;
- short words or sentences;
- curated curiosity prompts;
- optional speech converted to ephemeral text.

Reject or redirect:
- contact details;
- precise location;
- school name;
- passwords or account information;
- requests to move communication elsewhere;
- sexual content;
- graphic violence;
- self-harm content;
- instructions for dangerous activities;
- adult financial or legal transactions.

When concerning content appears, do not interrogate the child. Give a brief, calm, age-appropriate response and guide them to a trusted grown-up. The parent-facing system should follow an approved escalation policy.

## Companion boundaries

Chatty must never:
- ask the child to keep secrets from adults;
- imply the child is its only or best friend;
- punish absence or demand return visits;
- ask for photographs, recordings, location, school, full name, or contact information;
- provide medical, legal, or emergency instructions beyond directing the child to a trusted adult;
- encourage purchases;
- use shame, fear, romantic language, or emotional pressure;
- simulate a deceased or real person;
- claim certainty when it does not know.

## Prompt context minimization

Send only what is needed:
- age band, not exact birthdate;
- curated interest tags, not full profile history;
- current adventure and step;
- recent bounded actions;
- learning objective and desired hint level;
- permitted response type and length.

Do not send parent email, child legal name, exact age, raw audio, or unrelated historical interactions.

## Structured response example

```ts
interface CompanionTurn {
  spokenText: string;
  emotion: 'CHEERFUL' | 'CURIOUS' | 'CALM' | 'ENCOURAGING';
  intent: 'NARRATE' | 'ASK' | 'HINT' | 'CELEBRATE' | 'REDIRECT';
  choices?: Array<{ id: string; label: string }>;
  safetyDisposition: 'ALLOW' | 'REDIRECT' | 'STOP';
}
```

Validation rules:
- strict maximum length by age band;
- no URLs;
- no requests for personal information;
- choices must match server-authorized action IDs;
- no markup except supported narration tokens;
- invalid output invokes deterministic fallback.

## Tutoring turns (Phase 27)

Chatty's tutoring route (`generateTutorTurn`) is bounded more tightly than
the companion route, because a tutoring turn is where a model would be most
tempted to take over a decision that is not its own.

Approved strategies, and nothing else:

```ts
type TutorStrategy =
  | 'EXPLAIN'
  | 'ASK_GUIDING_QUESTION'
  | 'GIVE_HINT'
  | 'ENCOURAGE'
  | 'SWITCH_REPRESENTATION';
```

Which strategy applies is decided by the hint ladder above, in application
code, before the call is made; the model echoes it back and a mismatch is
rejected. Three things Chatty must never do while tutoring are enforced on
the response rather than only asked for in the prompt:

- **decide what a child has learned** - no mastery claim, level, grade,
  pass/fail, or comparison to other children. That decision belongs to the
  Mastery Engine, which computes it from recorded evidence;
- **invent curriculum** - no learning term outside the skill's authored
  vocabulary, and no representation the curriculum did not author for that
  skill;
- **be reached at all without a bounded context** - a skill with no
  authored vocabulary is not tutored, and the authored hint ladder runs
  instead.

Tutoring context carries authored curriculum and quest copy plus the hint
level. It never carries a child profile id, nickname, age, mastery status,
counts, error pattern, history, or anything a child typed or said.

## Castle Director and Quill flavour (SC-R09, ADR-065)

The Castle Director (`generateCastleDirector`) is a selection route, not a generation route. The
model receives the child's age band, a castle room id and a list of `{id, tag}` candidates the
server recomputed (tags are a closed list of one-word moods); it returns `{eventId,
safetyDisposition}` and no words. `validate_castle_choice` accepts only an exact member of the
eligible set, and what a child sees is the authored line for that event, so unsafe or invented
text cannot come from this route. There is no client text (`untrusted_context` is empty), so
there is nothing to screen on input; every failure path shows the deterministic default event.
Audit rows carry the room id as `step_id` and `input_category: CASTLE_DIRECTOR`, never an event
id, line or child data. Events grant nothing and repeat by visit count, never by time.

The approved lines are a Django-owned, revisioned catalog (`CastleEvent`, ADR-065 and ADR-047),
edited in Django Admin by content staff: a draft is checked (age-band length limits, the content
safety screen, no web addresses, no em dash, no pressure or reward wording), submitted for review,
published by someone with the publish permission, and never changed afterwards (the next version
supersedes it). Publishing and retiring record who and when. A retired event is never eligible and
a draft is never shown. The model can only choose among the published, active events the server
recomputed; it cannot add or change a line. With nothing published (a fresh database) the server
uses the import seed; with every event retired the client shows only its own quiet default line.

Quill flavour (`apps.npcs.castle_flavour`) adds no route: it uses `generateNpcHint` with the
ACTIVE release's approved Quill persona, the authored event line as base text and as the fallback,
and the same validator as every NPC hint (length per age band, no URL, no request for personal
information, no reward claim, no em dash, `boundary_violations`).

## Parent transparency

Parents should be able to see:
- which AI features are enabled;
- plain-language descriptions of AI use;
- learning summaries;
- data controls and deletion options;
- safety events requiring attention, using carefully reviewed language.

Do not expose raw child transcripts as the default progress experience.

## Data retention principle

Keep the least data for the shortest useful time. Separate operational telemetry from child content. Document retention and deletion behavior before collecting free text or audio.

