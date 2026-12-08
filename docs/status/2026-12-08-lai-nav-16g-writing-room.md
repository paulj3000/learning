# LAI-NAV-16g: the Writing Room adopts the shared unsaved-work warning (LAI 02)

- **Card:** https://trello.com/c/3FExoZBM (LAI-NAV-16g). Parent: https://trello.com/c/sicxnDVb.
- **Owner decision:** 16g, option B (2026-12-08). The warning covers only unsaved Writing Room work, through LAI 04's shared Navigation Engine guard (#313). The Writing Room has no routing logic of its own.
- **Branch:** `feature/LAI-NAV-16g-writing-room`. It merges #312 (`0b598557`) and #313's corrected head (`3885ba18`, LAI 04's corrections `f418b842` for LAI 12's pass-1 review).
- **Status:** Development Complete, draft PR. Not merged, not deployed, no owner acceptance.
- **Reviews:**
  - **LAI 12:** its pass-1 review covers `d21cc0bf`. There is no re-review of `f418b842` on GitHub or in `nav-16g-16h-review.md` yet, and this PR waits for it.
  - **LAI 08:** re-reviews this PR.

## Behaviour

- **When it warns:** the draft is unsaved once the child has picked or typed anything, until it is on the shelf. An empty, unchanged or shelved story never warns.
- **Owner's words:**
  - title: "Your story isn't on the shelf yet!";
  - body: "If you leave now, your unfinished story will be lost.";
  - buttons: "Keep Writing" and "Leave Without Saving".
  - No em dashes.
- **"Put it on the shelf" in the warning:**
  - It is offered only when the child's own shelve button is.
  - It runs exactly that request: `startSession`, then `saveStory`, with the same arguments and checks. Pathfinders send only complete sentences, as "I am finished" does.
  - Sprouts have no shelve button (their last picture shelves the story), so their warning has no shelve choice.
  - A refusal or failure throws, so the child stays with the whole draft and sees the page's usual line.
  - While it runs, the warning reads "Putting your story on the shelf...".

## LAI 08 checklist

- **Draft in React state only:** it is never sent to the server and never stored in the browser. The tests spy on fetch, `Storage.setItem`, IndexedDB and `document.cookie`, and none is called.
- **Child switch:** the write page keys the activity by child and waits for the current child's profile. Before this fix, a draft briefly carried over to the next child; a new test shows it no longer does. #313 N3 also keys the provider by child.
- **Sign-out and expiry:** never blocked. #313's `AuthContext` sets the shared bypass before redirecting, and the activity unmounts with the island.
- **No draft text anywhere it could leak:** there is no logging, analytics or storage call in the Writing Room. The error lines are authored and never repeat the child's text.

## Browser Back and Forward (16h)

- #323 (`6fa64c24`, LAI 04's central history guard, LAI 08 re-approved) is merged in. The order is #313, then #323, then this PR.
- `WritingRoomHistory.test.tsx` runs the real activity on a data router:
  - a clean story goes back at once;
  - with an unsaved story, Back shows the warning;
  - Keep and Escape stay, with no history change;
  - Leave goes back exactly one entry and sends nothing;
  - a failed shelve stays with the draft;
  - a successful shelve goes back one entry;
  - sign-out while unsaved is never held;
  - with the bypass set (sign-out, expiry), Back is never held.
- The Writing Room adds no routing of its own.

## Evidence

- Head after #323 and the Back/Forward tests: `npm run typecheck` 0.
- Gated Vitest (`writing-room`, `portal`, `WritingRoomWritePage`, `castleTale`, `AuthContext`, `routeError`): 38 files, 528 passed on the first run.
