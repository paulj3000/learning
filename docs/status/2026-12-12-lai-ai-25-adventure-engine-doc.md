## LAI-AI-25: restore docs/ai/AI_ADVENTURE_ENGINE.md (2026-12-12)

**Status:** DEVELOPMENT COMPLETE, awaiting review (LAI-10, branch
`docs/LAI-AI-25-adventure-engine-doc`, baseline `main` `8c888709`). Docs only. Trello `SORUPZ4P`.

- `docs/ai/AI_ADVENTURE_ENGINE.md` now exists. It was cited by `adventure_director.py`,
  `adventure/__init__.py`, `adventure/components.py` and `adventure_ai_views.py`, including a
  "section 6" for storage, which section 6 now is.
- It is written from the code and v1 contract on `main`, with file:line references. It covers:
  - the route;
  - the signal and decision;
  - the decision steps;
  - flags and global controls;
  - components, storage and copy rules;
  - what it writes;
  - tests.
- **Checks:** `make docs-check` and `git diff --check` passed. No code changed.
