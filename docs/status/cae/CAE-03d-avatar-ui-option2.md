# CAE-03d: avatar customisation UI, Option 2 (owner decision 2026-12-30)

Status: Development Complete (draft PR). Not Owner QA, not merged. Flag `VITE_LAI_CAE_ENABLED` off by default.
Backend: LAI-09's draft PR #608 (head `3a505528`, `feature/CAE-avatar-customization`). This UI is
written to that contract; it was not run against that branch (no browser, no Django run here).

## Behaviour

- **Parent** (parent dashboard, unchanged mount): always sees the choices, the live preview of the
  current look, "Use this look", "Back to how it was" and "Start again". New: a switch, "Let my
  child choose their own look", off by default, with a plain-language explanation (own choices only,
  nothing uploaded, parent can always choose or reset, can turn off at any time, turning off keeps
  the current look). It saves with `PUT children/<id>/avatar/customization/ {childMayChange}` and
  shows no switch if the server sends no `customization` (an older server).
- **Child** (child home, `WelcomeHarbor`): a "Change how I look" picker with larger targets.
  Options come only from the server's offered list; locked ones stay visible with a gentle hint;
  nothing is saved until "Use this look". While the switch is off the server answers 403
  `avatar_customization_off` and the child sees nothing at all (no message, no teaser). 404 (feature
  off) and signed out also show nothing. Last write wins between parent and child (LAI-09).
- No uploads, no free text, no timers or counters. The picker uses the child session cookie and CSRF
  header automatically (the shared API client), never the game cookie.

## Files

`characters/avatarOptions.ts` (customization, `fetchAvatarOptionsResult`, `saveCustomizationSwitch`),
`AvatarCustomizer.tsx` (+ css; `viewer` prop), `routes/WelcomeHarbor.tsx` (child mount), tests.

## Tests run (by path)

characters, WelcomeHarbor, ParentDashboard, child-home: 88 passed. `tsc` clean. I read the route path,
body shape and 403 code in LAI-09's branch and they match what the tests mock.

## Not verified

- A real browser, and the picker against the real backend with a child session.
- The live preview on a child session: it loads models through the asset resolve route; if that route
  refuses a child session the preview says "The preview is not ready, but you can still choose".
- Owner device checks (tablet, large targets, switch on and off, refresh and return) go in LAI-14's
  consolidated checklist (#607).
