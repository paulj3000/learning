# Storykeeper Castle 2.0: The Whispering Woods content spec (story world draft)

- **Status:** Draft authored content, spec only (2026-12-05). Nothing is built and no runtime work
  is proposed. SC-R13-08 stays in Backlog. Not owner accepted. LAI 06 reviewed the scoring side on 2026-12-05, and their fixes are applied (§8).
- **Owner:** Project owner (which worlds, names, curriculum); LAI 06 (skills and evidence); LAI 02
  (authoring)
- **Last reviewed:** 2026-12-05 (against `main` `ef353c78`)
- **Related ADRs:** ADR-047, ADR-076 (Proposed), ADR-077 (Proposed)
- **Related tickets:** GitHub #171 (epic), #175 (learning), #204 (Sprouts pictures); Trello
  SC-R13-08 (#325), SC-R13-04 (#321)
- **Canonical sources:** [game design](STORYKEEPER_CASTLE_2_GAME_DESIGN.md) §11, §12;
  [learning design](STORYKEEPER_CASTLE_2_LEARNING_DESIGN.md) §5;
  [level schematics](STORYKEEPER_CASTLE_2_LEVEL_SCHEMATICS.md) §9; the garden's
  [literacy content bank](https://github.com/paulj3000/learning/blob/feature/sc-r13-01-enchanted-gardens/docs/STORYKEEPER_CASTLE_2_LITERACY_CONTENT.md)
  (rules and format followed here)

## 0. What depends on owner decisions

This spec doesn't assume an answer to any open decision. Each part says what it waits for.

| Part | Waits for | If the answer is different |
|---|---|---|
| Building this world at all in Phase 5 | **CD-14** (which two story worlds come first; the recommended pair is The Whispering Woods and The Mixed-Up Market) | The puzzles in §3 to §5 are still usable: they use the garden's puzzle kinds and limits, so they can become reserve variants for the Enchanted Gardens or a later world |
| Entry through the Storybook Gate (a restored page is a door) | **CD-7** (edition 3), and CR-5 (wing doors, LAI 04, #174) | Entry from the world's own Place page and the harbor card, as the garden does today |
| A Great Storybook page for the world | **CD-7** | The world change is recorded; no page shows it |
| Skill names | **CD-6** | Interim skills stay; each item lists both |
| Lost Letters in the world | **CD-8** | Letters stay data only |
| Host character name and voice ("Hazel, a forest guide", game design §12) | Design approval (D2), as with CD-4 for the other new characters | Copy only; she stays a labelled stand-in |
| Sprouts pictures | #204 (LAI 06) and approved 2D images | Label, symbol and narration only |

The Mixed-Up Market is not specified here because it needs ER-10 (carry and deposit), which hasn't
been started. That would be a stand-in for unfinished engine work.

## 1. Engine and content rules

- **Merged engine items only:**
  - ER-01: landing and bounce commits, for the sound stones and bounce flowers;
  - ER-07: instanced pickups, for Lost Letters;
  - ER-05, ER-06 and ER-08: optional platforming, settings per child, and camera recentre;
  - ER-09: the stream's water entry and nearest recovery.
- **No new puzzle kind and no grader change.** The world uses CHOOSE_ANSWER (3 options) and
  ORDER_SEQUENCE (3 items, or 4 for Explorers), as the garden does.
- **The garden's limits, unchanged:**
  - labels are at most 60 characters, readable aloud, with no em dashes;
  - no label repeats within an order;
  - every target can also be answered with the action button, so no answer needs a jump (K1).
- **Heard, not read, for Sprouts.** Every Sprouts prompt is spoken. Options carry a proposed picture
  id for #204.
- **No time limits, nothing chases, and a wrong landing is a gentle retry.** Replays are practice and
  record nothing (main's rule, kept by LAI 06).
- **Rotation.** Three variants per band per puzzle are authored here. As in the garden, these can
  grow to 8 later.

## 2. The world in one paragraph

A gust of wind has blown the forest's sounds out of order, so the birds sing the wrong songs and the
trail stones are silent. Hazel, the forest guide, asks the child to wake the woods. The route runs
from the Sound Stone Trail, through the Echo Logs, then up the bounce flowers to the canopy walk.
There the child puts Hazel's story back in order, and the woods whisper again. It takes 5 to 10
minutes. A fallen tree offers an optional higher route with Lost Letters, and the ground path
always reaches every answer.

| Zone | Layout (level schematics §9) | Puzzle |
|---|---|---|
| W1 Sound Stone Trail | Stepping stones beside a shallow stream | Sound Stones (§3) |
| W2 Echo Logs | Three hollow logs to crawl through | Echo Logs (§4) |
| W3 Canopy walk | Bounce flowers up to a wide, railed walkway | Hazel's Story (§5) |

## 3. Sound Stones (CHOOSE_ANSWER, three stones, land or press)

| Id | Band | Prompt (spoken) | Options (a, b, c) | Answer | Feedback | Interim skill | CD-6 skill | Pictures (Sprouts) |
|---|---|---|---|---|---|---|---|---|
| s1 | Sprout | Hazel says mmm. Step on the stone that starts with mmm. | Mouse, Leaf, Bird | a | Mmm, mouse! The mouse squeaks hello. | phonemic-awareness | phonemic-awareness | pic-mouse, pic-leaf, pic-bird |
| s2 | Sprout | Hazel says sss. Step on the stone that starts with sss. | Owl, Sun, Frog | b | Sss, sun! The sun peeks through the trees. | phonemic-awareness | phonemic-awareness | pic-owl, pic-sun, pic-frog |
| s3 | Sprout | Hazel says fff. Step on the stone that starts with fff. | Moon, Bird, Fox | c | Fff, fox! The fox swishes its tail. | phonemic-awareness | phonemic-awareness | pic-moon, pic-bird, pic-fox |
| p1 | Pathfinder | Land on the stone that rhymes with tree. | Bee, Log, Sun | a | Tree and bee rhyme. Buzz! | phonemic-awareness | phonemic-awareness | — |
| p2 | Pathfinder | Land on the stone that rhymes with cake. | Owl, Snake, Nut | b | Cake and snake rhyme. Hiss! | phonemic-awareness | phonemic-awareness | — |
| p3 | Pathfinder | Land on the stone that rhymes with moon. | Fish, Star, Spoon | c | Moon and spoon rhyme. | phonemic-awareness | phonemic-awareness | — |
| e1 | Explorer | These rhyme but are spelt differently. Which rhymes with bear? | Hair, Bean, Boat | a | Bear and hair rhyme: ear and air can make the same sound. | phonemic-awareness | phonemic-awareness | — |
| e2 | Explorer | Which word rhymes with night? | Knot, Kite, Nest | b | Night and kite rhyme: igh and i-e can make the same sound. | phonemic-awareness | phonemic-awareness | — |
| e3 | Explorer | Which word rhymes with blue? | Bow, Bus, Shoe | c | Blue and shoe rhyme: ue and oe can make the same sound. | phonemic-awareness | phonemic-awareness | — |

Sprouts sounds are single consonants a child can hold (m, s, f), never a blend such as sn, matching the garden's Pathfinder letter
order. Each Sprouts answer is the only option that starts with that sound.

## 4. Echo Logs (CHOOSE_ANSWER, three logs, crawl in or press)

Each log echoes what it hears. The right log echoes back the answer.

| Id | Band | Prompt (spoken) | Options (a, b, c) | Answer | Feedback | Interim skill | CD-6 skill | Pictures (Sprouts) |
|---|---|---|---|---|---|---|---|---|
| s1 | Sprout | Who says hoo hoo? Crawl into that log. | Owl, Frog, Duck | a | Hoo hoo! The owl blinks at you. | vocabulary | vocabulary | pic-owl, pic-frog, pic-duck |
| s2 | Sprout | Who says ribbit? Crawl into that log. | Owl, Frog, Bee | b | Ribbit! The frog hops out. | vocabulary | vocabulary | pic-owl, pic-frog, pic-bee |
| s3 | Sprout | Who says buzz? Crawl into that log. | Mouse, Owl, Bee | c | Buzz! The bee flies home. | vocabulary | vocabulary | pic-mouse, pic-owl, pic-bee |
| p1 | Pathfinder | Clap the beats. Which word has two claps? | Rabbit, Fox, Butterfly | a | Rab-bit. Two claps! | phonemic-awareness | phonemic-awareness | — |
| p2 | Pathfinder | Clap the beats. Which word has one clap? | Badger, Fox, Hedgehog | b | Fox. Just one clap! | phonemic-awareness | phonemic-awareness | — |
| p3 | Pathfinder | Clap the beats. Which word has three claps? | Mole, Acorn, Butterfly | c | But-ter-fly. Three claps! | phonemic-awareness | phonemic-awareness | — |
| e1 | Explorer | Which word has four beats? | Caterpillar, Woodpecker, Ant | a | Cat-er-pil-lar. Four beats! | phonemic-awareness | phonemic-awareness | — |
| e2 | Explorer | Which word has three beats? | Mushroom, Woodpecker, Fern | b | Wood-peck-er. Three beats! | phonemic-awareness | phonemic-awareness | — |
| e3 | Explorer | Which word has one beat? | Acorn, Butterfly, Branch | c | Branch. One beat, even with six letters! | phonemic-awareness | phonemic-awareness | — |

Every option has a single clear beat count. Words whose count depends on accent (for example
squirrel and owl) are left out.

## 5. Hazel's Story (ORDER_SEQUENCE, bounce flowers to the canopy)

The child lands on, or presses, the flowers in story order, and each flower lifts a step higher.
The finale is the restored story.

| Id | Band | Prompt (spoken) | Items in the right order | Feedback | Interim skill | CD-6 skill |
|---|---|---|---|---|---|---|
| s1 | Sprout | Bounce in the order an oak tree grows. | Acorn, Little tree, Big oak tree | Acorn, little tree, big oak tree! | sequencing | sequencing |
| s2 | Sprout | Bounce in the order a baby bird comes. | Nest, Egg, Baby bird | Nest, egg, baby bird. Cheep cheep! | sequencing | sequencing |
| s3 | Sprout | Bounce in the order of Hazel's walk home. | It gets dark, Light the lantern, Walk home safely | Dark, lantern, home. Safe and sound! | sequencing | story-structure |
| p1 | Pathfinder | Put Hazel's story in order. | The wind blew the sounds away. / We found the sound stones. / The woods began to sing. | The woods are singing again! | sequencing | story-structure |
| p2 | Pathfinder | Put the owl story in order. | Hazel heard a quiet owl. / We hooted back to the owl. / The owl showed us the path. | Hoo hoo! The path is open. | sequencing | story-structure |
| p3 | Pathfinder | Put the rainy day in order. | Rain fell on the forest floor. / Mushrooms popped up overnight. / A mouse used one as an umbrella. | What a clever mouse! | sequencing | story-structure |
| e1 | Explorer | Put the four parts of the story in order. | A gust of wind blew the woods' words away. / Hazel asked us to find the sound stones. / We matched every rhyme on the trail. / The trees began to whisper stories again. | Beginning, middle and end. The woods are whole again. | reading-comprehension | story-structure |
| e2 | Explorer | Put Badger's story in order. | Badger could not sleep because it was too quiet. / He asked the woods to sing him a song. / The birds and frogs sang together. / Badger yawned and curled up in his den. | Goodnight, Badger! | reading-comprehension | story-structure |
| e3 | Explorer | Put the hollow log story in order. | We crawled into the hollow log. / We whispered hello and it echoed twice. / So we shouted the rhyme as loud as we could. / The log rolled aside and showed a hidden path. | A hidden path! Where will it lead? | reading-comprehension | story-structure |

Sprouts s1 and s2 are life-cycle orders, not stories, so they stay `sequencing` under CD-6 too (LAI 06). Each story has a cause the child can see ("because", "so"), so there is only one sensible order.
Every label is under 60 characters.

## 6. Lost Letters (exploration, never graded; waits for CD-8)

Twenty instanced pickups (ER-07), five per zone, spell one forest word per zone. A child may notice
the word on the "found N of 20" card. Nothing asks for it, and the letters stay out of coins and
star goals.

| Zone | Word |
|---|---|
| W1 Sound Stone Trail | ACORN |
| W2 Echo Logs | FERNS |
| W3 Canopy walk | MOSSY |
| Fallen-tree high route (optional) | HAZEL |

## 7. Assets this would need (none requested)

No asset is requested, purchased, commissioned or generated by this spec. LAI 07 would inventory
the following against the library once CD-14 and CD-16 are answered:
- forest props: stones, hollow logs, bounce flowers, ferns and a railed walkway;
- Hazel (a human guide), and the small animals as pictures for Sprouts;
- forest bed and bird audio.

Stand-ins follow the garden's pattern (existing library models, clearly labelled).

## 8. Review checklist (for LAI 06 and the owner)

LAI 06 review (2026-12-05, scoring side only):
- Fixed: Sound Stones e1 (pear shared bear's spelling; now hair); Echo Logs p2 (owl can be two beats; now fox); Sound Stones s2 (the sn blend; now sun); Hazel's Story Sprouts s3 and Explorer e3 made causal; Sprouts s1 and s2 mapped to `sequencing` under CD-6.
- For CD-6: syllable beats are phonological awareness, the broader skill. Main has no such objective, so `phonemic-awareness` is the interim. A phonological/phonemic split is a candidate for the owner's catalog decision; no id is invented here.
- Picture ids (`pic-*`) are proposed placeholders. They can't be validated until #204 decides the identifier form, and LAI 07 confirms real assets after CD-14 and CD-16.


- [ ] CD-14 answered; this world is in or out of Phase 5
- [x] Rhyme and beat answers have exactly one right option (LAI 06, 2026-12-05, after fixes)
- [ ] Skill mappings agreed (CD-6)
- [ ] Hazel's name and role approved (D2)
- [ ] Sprouts picture ids agreed with #204
