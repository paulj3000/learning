# LAI-09: more contact-detail request phrasings (follow-up to #387)

**Status:** Development Complete (draft PR, stacked on #387). Not merged, no owner acceptance.

- **Change:** the request-shaped contact-detail rule in `content_safety.boundary_violations` now
  also catches:
  - "whats" and "do you know";
  - the imperatives "type", "enter", "write down", "put" and "say". These count only at the start
    of a clause or after "please", "can you" and similar, so "Never type your phone number into a
    game." still passes;
  - a possessive: "your mom's / dad's / parents' / family's / grown-up's / teacher's". Straight and
    curly apostrophes both work;
  - a bare "address" or "house number".
- **Input screen:** `services/safety.py` now also applies that personal-information rule to
  client-supplied text. Before, "Write down your address." passed both the input screen and the
  output policy, which predates LAI-AI-18.
- **Tests:** `test_adversarial_safety.py`, 156 passed. New: 3 more safety-advice lines pass, 10
  more requests are caught, and "Write down your address." is caught at the input screen, at
  the output policy and end to end, as a replaced turn with an OUTPUT safety event. The
  regression run across `apps/ai`, `npcs`, `question_studio`, `speech`, `education`,
  `catalog/tests` and `game_sessions` gave 2,944 passed and 3 skipped, run with
  `POSTGRES_DB=lai_lai09` and `-n 4`.
- **Authored-content scan:** 13,337 strings. The new rule flags no authored string. Its one hit is
  the example in a code comment. The input screen's other personal-information hits come from
  the existing parity rule and are unchanged.
- **Contracts:** none changed. The parity validators are unchanged.
