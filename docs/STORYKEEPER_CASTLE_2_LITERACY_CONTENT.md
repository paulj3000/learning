# Storykeeper Castle 2.0: Garden of Scattered Letters literacy content bank

- **Status:** Proposed authored content, spec only (2026-12-04). Nothing here is wired into the
  game. Increment 1 (PR #206) already plays the "live" items listed in section 2. The reserve
  items in sections 3 to 6 are added to `lai/apps/regions/castle_gardens_content.py` only after
  the owner's design gate (D2) and LAI 06's review. Not owner accepted.
- **Owner:** Project owner (curriculum); LAI 06 (skills and evidence); LAI 02 (authoring)
- **Last reviewed:** 2026-12-04 (branch `feature/sc-r13-01-enchanted-gardens`, stacked on #177)
- **Related ADRs:** ADR-047, ADR-076 (Proposed), ADR-077 (Proposed)
- **Related tickets:** GitHub #173 (SC-R13-02), #175 (SC-R13-04), #204 (picture presentation);
  Trello SC-R13-02 (#319), SC-R13-04 (#321)
- **Canonical sources:** [learning design](STORYKEEPER_CASTLE_2_LEARNING_DESIGN.md);
  [vertical slice](STORYKEEPER_CASTLE_2_VERTICAL_SLICE.md); `castle_gardens_content.py`

## 1. Rules every item follows

These are the checks `test_castle_gardens_content.py` already runs on the live items. A reserve
item that breaks one is not added.

- **No new engine work.** The items use the existing puzzle kinds (CHOOSE_ANSWER, ORDER_SEQUENCE),
  the existing answer ids and the slice's fixed entity maps:
  - Flower Gate: 3 flowers, `a`, `b`, `c`.
  - Letter Leap: 4 stones, `a` to `d`. Sprouts and Pathfinders use 3; the fourth stone stays a
    platform (a decoy is a platform, never an answer).
  - Word Blocks: 3 blocks.
  - Missing Page: 3 page plates for Sprouts and Pathfinders, 4 for Explorers.
- **Sizes and limits.**
  - Labels are at most 60 characters, readable aloud, with no em dashes.
  - Choices have 3 options.
  - An order has 3 items, or 4 for Explorers' spelling and story.
- **No repeats.** No order variant repeats a label (LAI 06), and no spelling word repeats a letter
  (each stone carries one letter).
- **Rotation.** Variants rotate per visit, up to 8 per band (game design §9). Each puzzle has 3 or 4
  live variants per band, and this bank brings each to 8.
- **Skills.** Each item names its interim skill (the existing catalog skill the live items use) and
  the proposed CD-6 skill LAI 06 switches to once the owner approves CD-6.
- **Sprouts pictures.** Sprouts items carry a proposed `picture` id for the #204 picture field
  (LAI 06). Until #204 lands they use the existing label and symbol.

## 2. Letter sets and word lists by band

| Band | Letter set | Words | Why |
|---|---|---|---|
| Sprouts (3-4) | Capitals that look different: A, B, C, E, K, L, M, O, S, T. Look-alike capitals (B, D, P) appear only as the wrong flowers, never as the answer next to their twin | Garden nouns with a picture: seed, sprout, flower, egg, caterpillar, butterfly, pot, basket, hose, gloves, rake, bucket, seeds, watering can, spade | Matching shapes and naming things (classification, vocabulary) |
| Pathfinders (5-6) | First sounds, starting with the ones you can hold (s, m, f, l, r, n), then b, d, g, p, t, c, h, w | 3-letter words with a vowel in the middle and no repeated letter: sun, cat, hen, bug, dog, map, red, fox. Rhyme pairs: hat/cat, tree/bee, log/frog, nose/rose, tail/snail, hot/pot, weed/seed, rug/bug | Phonemic awareness and early spelling |
| Explorers (7-8) | The middle vowels a, e, i, o, u, and the two-letter sounds sh, ch and th | 4-letter words with two letters for one sound and no repeated letter: ship, fish, chin, moth, shop, thin, chop, bath. Doing words in a sentence: waters, jumps, flies, lands, hides, climbs, pulls, blows | Spelling, word types, reading for meaning |

**Lost Letters (exploration, never graded; placed after PR #184).** The 20 spots in
`LETTER_SPOTS` carry letters that spell one garden word per zone. A child may notice the word on
the "found N of 20" card; nothing asks for it.

| Zone | Spots | Word |
|---|---|---|
| G1 path and hedges | 5 | TULIP |
| G2 pond and practice stones | 5 | FROGS |
| G3 the Dandelion arc | 5 | BLOOM |
| Secret hidden bandstand | 5 | QUILL |

## 3. The Flower Gate (CHOOSE_ANSWER, flower plates)

Live: Sprouts s1 to s3 (S, B, T); Pathfinders p1 to p3 (sun, bee, moon); Explorers e1 to e3
(sun, pig, cup).

| Id | Band | Prompt | Options a, b, c | Answer | Feedback | Interim skill | CD-6 skill | Picture (#204) |
|---|---|---|---|---|---|---|---|---|
| s4 | Sprout | The gate shows the letter A. Stand on the flower with the same letter. | A, O, L | a | A and A match! A has a pointy top. | classification | letter-recognition | — |
| s5 | Sprout | The gate shows the letter C. Stand on the flower with the same letter. | E, C, K | b | C and C match! C is round like a moon. | classification | letter-recognition | — |
| s6 | Sprout | The gate shows the letter M. Stand on the flower with the same letter. | O, S, M | c | M and M match! M has two hills. | classification | letter-recognition | — |
| s7 | Sprout | The gate shows the letter K. Stand on the flower with the same letter. | K, O, T | a | K and K match! K kicks out its legs. | classification | letter-recognition | — |
| s8 | Sprout | The gate shows the letter E. Stand on the flower with the same letter. | L, E, C | b | E and E match! E has three arms. | classification | letter-recognition | — |
| p4 | Pathfinder | Which flower starts like dog? Duh, dog. | D, G, K | a | Dog starts with the sound duh, and that is the letter D. | phonemic-awareness | letter-sounds | `dog` |
| p5 | Pathfinder | Which flower starts like fish? Fff, fish. | R, F, N | b | Fish starts with the sound fff, and that is the letter F. | phonemic-awareness | letter-sounds | `fish` |
| p6 | Pathfinder | Which flower starts like leaf? Lll, leaf. | T, W, L | c | Leaf starts with the sound lll, and that is the letter L. | phonemic-awareness | letter-sounds | `leaf` |
| p7 | Pathfinder | Which flower starts like rain? Rrr, rain. | R, H, J | a | Rain starts with the sound rrr, and that is the letter R. | phonemic-awareness | letter-sounds | `rain` |
| p8 | Pathfinder | Which flower starts like web? Wuh, web. | Y, W, K | b | Web starts with the sound wuh, and that is the letter W. | phonemic-awareness | letter-sounds | `web` |
| e4 | Explorer | The word is bed, a cosy bed. Which letter is missing: B, gap, D? | A, O, E | c | B, E, D spells bed. The middle sound is eh. | phonemic-awareness | spelling | — |
| e5 | Explorer | The word is hop, hop like a frog. Which letter is missing: H, gap, P? | O, I, U | a | H, O, P spells hop. The middle sound is o. | phonemic-awareness | spelling | — |
| e6 | Explorer | The word is net, a fishing net. Which letter is missing: N, gap, T? | U, E, A | b | N, E, T spells net. The middle sound is eh. | phonemic-awareness | spelling | — |
| e7 | Explorer | The word is rug, a soft rug. Which letter is missing: R, gap, G? | O, I, U | c | R, U, G spells rug. The middle sound is uh. | phonemic-awareness | spelling | — |
| e8 | Explorer | The word is fin, a fish's fin. Which letter is missing: F, gap, N? | I, E, A | a | F, I, N spells fin. The middle sound is ih. | phonemic-awareness | spelling | — |

Hints are unchanged from the live band hints.

## 4. Letter Leap (ORDER_SEQUENCE, letter stones)

Live: Sprouts s1 to s3 (flower, butterfly, pots); Pathfinders p1 to p4 (sun, cat, hen, bug);
Explorers e1 to e4 (ship, fish, chin, moth).

| Id | Band | Prompt | Items in the right order | Feedback | Interim skill | CD-6 skill |
|---|---|---|---|---|---|---|
| s4 | Sprout | Hop the stones in the order a frog grows: egg, then tadpole, then frog. | Egg, Tadpole, Frog | Egg, tadpole, frog! Ribbit, off it hops. | sequencing | story-structure |
| s5 | Sprout | Hop the stones in the order of the seasons: spring, then summer, then autumn. | Spring, Summer, Autumn | Spring, summer, autumn. The leaves turn gold! | sequencing | story-structure |
| s6 | Sprout | Hop the stones in the order of a day: morning, afternoon, night. | Morning, Afternoon, Night | Morning, afternoon, night. Time for bed! | sequencing | story-structure |
| s7 | Sprout | Hop the stones in the order of making a mud pie: get mud, pat it flat, put it in the sun. | Get mud, Pat it flat, Put it in the sun | Mud, pat, sun. The mud pie bakes for Mo! | sequencing | story-structure |
| s8 | Sprout | Hop the stones in the order of washing hands: water, soap, dry. | Water, Soap, Dry | Water, soap, dry. Clean hands for gardening! | sequencing | story-structure |
| p5 | Pathfinder | Spell dog. Hop the letters in order. | D, O, G | D, O, G spells dog. Woof! | phonemic-awareness | spelling |
| p6 | Pathfinder | Spell map. Hop the letters in order. | M, A, P | M, A, P spells map. Now we will not get lost. | phonemic-awareness | spelling |
| p7 | Pathfinder | Spell red. Hop the letters in order. | R, E, D | R, E, D spells red, like a rose. | phonemic-awareness | spelling |
| p8 | Pathfinder | Spell fox. Hop the letters in order. | F, O, X | F, O, X spells fox. X makes a ks sound. | phonemic-awareness | spelling |
| e5 | Explorer | Spell shop. Sh is two letters that make one sound. | S, H, O, P | S, H, O, P spells shop. S and H together say sh. | phonemic-awareness | spelling |
| e6 | Explorer | Spell thin. Th is two letters that make one sound. | T, H, I, N | T, H, I, N spells thin. T and H together say th. | phonemic-awareness | spelling |
| e7 | Explorer | Spell chop. Ch is two letters that make one sound. | C, H, O, P | C, H, O, P spells chop. C and H together say ch. | phonemic-awareness | spelling |
| e8 | Explorer | Spell bath. Listen for the th at the end. | B, A, T, H | B, A, T, H spells bath. Splish splash! | phonemic-awareness | spelling |

Sprouts and Pathfinders leave the fourth stone as a platform with no letter.

## 5. The Word Blocks (CHOOSE_ANSWER, word blocks and lecterns)

Live: Sprouts s1 to s3 (watering can, spade, wheelbarrow); Pathfinders p1 to p3 (rhymes with
cat, bee, frog); Explorers e1 to e3 (the doing word).

| Id | Band | Prompt | Options a, b, c | Answer | Feedback | Interim skill | CD-6 skill | Picture (#204) |
|---|---|---|---|---|---|---|---|---|
| s4 | Sprout | Mo needs the basket. Find the basket block. | Basket, Rake, Hose | a | The basket! Mo can carry the apples now. | vocabulary | vocabulary | `basket`, `rake`, `hose` |
| s5 | Sprout | Mo needs the hose. Find the hose block. | Flower pot, Hose, Spade | b | The hose! Whoosh goes the water. | vocabulary | vocabulary | `flower-pot`, `hose`, `spade` |
| s6 | Sprout | Mo needs the gloves. Find the gloves block. | Bucket, Rake, Gloves | c | The gloves keep Mo's hands clean. | vocabulary | vocabulary | `bucket`, `rake`, `gloves` |
| s7 | Sprout | Mo needs the seeds. Find the seeds block. | Seeds, Spade, Basket | a | Seeds! Mo will plant them today. | vocabulary | vocabulary | `seeds`, `spade`, `basket` |
| s8 | Sprout | Mo needs a flower pot. Find the flower pot block. | Gloves, Flower pot, Hose | b | A flower pot for the new seedling. | vocabulary | vocabulary | `gloves`, `flower-pot`, `hose` |
| p4 | Pathfinder | Which word rhymes with rose? | nose, leaf, cup | a | Rose and nose both end in ose. | phonemic-awareness | phonemic-awareness | — |
| p5 | Pathfinder | Which word rhymes with snail? | bug, tail, hat | b | Snail and tail both end in ail. | phonemic-awareness | phonemic-awareness | — |
| p6 | Pathfinder | Which word rhymes with pot? | pen, bee, hot | c | Pot and hot both end in ot. | phonemic-awareness | phonemic-awareness | — |
| p7 | Pathfinder | Which word rhymes with seed? | weed, rock, fish | a | Seed and weed both end in eed. | phonemic-awareness | phonemic-awareness | — |
| p8 | Pathfinder | Which word rhymes with bug? | sun, rug, bed | b | Bug and rug both end in ug. | phonemic-awareness | phonemic-awareness | — |
| e4 | Explorer | The bee, gap, on the flower. Which doing word fits? | yellow, garden, lands | c | The bee lands on the flower. Lands is the doing word. | vocabulary | sentence-building | — |
| e5 | Explorer | The Inkling, gap, behind the hedge. Which doing word fits? | hides, quiet, hedge | a | The Inkling hides behind the hedge. Hides is the doing word. | vocabulary | sentence-building | — |
| e6 | Explorer | The snail, gap, up the wall. Which doing word fits? | slow, climbs, shell | b | The snail climbs up the wall. Climbs is the doing word. | vocabulary | sentence-building | — |
| e7 | Explorer | Mo, gap, the weeds. Which doing word fits? | tall, garden, pulls | c | Mo pulls the weeds. Pulls is the doing word. | vocabulary | sentence-building | — |
| e8 | Explorer | The wind, gap, the leaves. Which doing word fits? | blows, cold, tree | a | The wind blows the leaves. Blows is the doing word. | vocabulary | sentence-building | — |

Answers rotate between a, b and c so no position is always right (the live items do the same).

## 6. The Missing Page (ORDER_SEQUENCE, page plates)

Live: Sprouts s1 to s3 (garden, bird, apple); Pathfinders p1 to p3 (Mo's rose, the cat, the
tulip); Explorers e1 to e3 (the Inkstorm, the snail, and one more four-sentence story).

| Id | Band | Prompt | Items in story order | Feedback | Interim skill | CD-6 skill | Picture (#204) |
|---|---|---|---|---|---|---|---|
| s4 | Sprout | Put the watering story in order. Stand on what happened first. | Fill the can; Water the plant; The plant grows | Fill, water, grow. Look how tall it is! | sequencing | story-structure | `can`, `watering`, `plant-tall` |
| s5 | Sprout | Put the puddle story in order. Stand on what happened first. | Put on boots; Jump in a puddle; Big splash | Boots, jump, splash! Everyone is wet. | sequencing | story-structure | `boots`, `jump`, `splash` |
| s6 | Sprout | Put the dandelion story in order. Stand on what happened first. | Blow the dandelion; Seeds fly away; Seeds land | Blow, fly, land. New dandelions will grow. | sequencing | story-structure | `dandelion`, `seeds-fly`, `seeds-land` |
| s7 | Sprout | Put the bee story in order. Stand on what happened first. | Bee finds a flower; Bee drinks; Bee flies home | Find, drink, fly home. Buzz buzz! | sequencing | story-structure | `bee-flower`, `bee-drink`, `bee-hive` |
| s8 | Sprout | Put the morning story in order. Stand on what happened first. | The sun comes up; Flowers open; Bees wake up | Sun, flowers, bees. Good morning, garden! | sequencing | story-structure | `sunrise`, `flowers-open`, `bees-wake` |
| p4 | Pathfinder | Put the sentences in story order. | The bee saw a rose. It drank from the rose. It flew back to the hive. | See, drink, fly home. The bee's day is done. | sequencing | story-structure | — |
| p5 | Pathfinder | Put the sentences in story order. | Sam lost his hat. He looked in the shed. It was on his dog! | Lost, looked, found. Silly dog! | sequencing | story-structure | — |
| p6 | Pathfinder | Put the sentences in story order. | A seed fell on the soil. The sun made it warm. A sprout poked out. | Fall, warm, sprout. A plant is born. | sequencing | story-structure | — |
| p7 | Pathfinder | Put the sentences in story order. | Mo got a net. She went to the pond. She found a frog. | Net, pond, frog. Hello, frog! | sequencing | story-structure | — |
| p8 | Pathfinder | Put the sentences in story order. | The duck made a nest. She sat on her eggs. Out came the ducklings. | Nest, eggs, ducklings. Quack quack! | sequencing | story-structure | — |
| e4 | Explorer | Put the story in order. | The Inkling hid in the hedge. It heard Mo humming. It peeked out to listen. It waved a shy hello. | Hide, hear, peek, wave. The Inkling is not so shy now. | reading-comprehension | story-structure | — |
| e5 | Explorer | Put the story in order. | Mo planted pumpkin seeds. Green vines crept along the ground. Orange pumpkins swelled in the sun. Mo carved one for the castle. | Plant, grow, ripen, carve. A pumpkin for the castle! | reading-comprehension | story-structure | — |
| e6 | Explorer | Put the story in order. | Dark clouds filled the sky. Thunder rumbled over the garden. Rain soaked every flower bed. A rainbow arched over the pond. | Clouds, thunder, rain, rainbow. After the storm comes colour. | reading-comprehension | story-structure | — |
| e7 | Explorer | Put the story in order. | A letter blew into the pond. A frog swam out to fetch it. The frog dropped it on a lily pad. The apprentice picked it up. | Blew, swam, dropped, picked up. One more letter saved! | reading-comprehension | story-structure | — |
| e8 | Explorer | Put the story in order. | Quill asked for a garden poem. The apprentice chose a word. Each line ended with a rhyme. Quill read it aloud to the castle. | Ask, choose, rhyme, read. A poem for the whole castle! | reading-comprehension | story-structure | — |

Explorer hint 2 stays "Which sentence could only come at the end?" (LAI 06).

## 7. Evidence and review (LAI 06)

- **Evidence rules (unchanged).** Every item is graded by the existing puzzle kinds and ADR-076
  commits. A wrong try records nothing, and replay is practice.
- **Skill mapping.** The interim skill is what the live items use today. The CD-6 column is the
  proposed switch, which LAI 06 makes after the owner approves CD-6. No item needs a new skill
  before then.
- **Asked of LAI 06:**
  1. Review the reserve items against `puzzle_skill_report --strict`.
  2. Done (LAI 06, 2026-12-04): the CD-6 column follows LAI 06's review. Rhymes keep
     `phonemic-awareness`; the doing-word items are `sentence-building` (`word-types` only if the
     owner approves it); every story order is `story-structure` (`inference` is deferred in the
     CD-6 proposal, #199 §4); Letter Leap s5, s7 and s8 were replaced so no Sprouts sequence is
     size ordering or repeats a Missing Page story.
  3. Confirm the Sprouts `picture` ids when #204 lands.
- **Wiring, after the design gate.** Add the approved rows to `castle_gardens_content.py` as new
  variants with the same ids pattern, then regenerate the snapshot. The existing content tests
  cover sizes, labels, spelling, repeats and skills with no new test code.
