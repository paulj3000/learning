# LAI-09: outbound privacy review on unrouted model clients (audit item 5.4)

**Status:** Development Complete (draft PR). Not merged, not deployed, no owner acceptance.

- **Gap closed:** the outbound privacy review (`providers/privacy.py`) ran only in
  `RoutedModelClient.invoke`. These requests went to Bedrock unreviewed:
  - requests through `get_model_client()`;
  - Question Studio's own client (`studio_client`);
  - requests through a client installed with `override_model_client`, which `get_routed_client`
    returns as-is. That covers the live check's real companion and tutor turns.
- **Change:** `BedrockModelClient` takes an optional `review` hook and runs it on every request
  before any network call. Every Bedrock client Django builds passes `review=privacy.review`:
  `providers.bedrock_client_for` (behind `get_model_client()`, the router and the registry), Question
  Studio's `studio_client`, and the live check's client.
  - A refused request raises `PrivacyReviewError` (REQUEST_REJECTED). The pipeline already treats
    that as no call and nothing charged. In Question Studio a refused chunk fails once with
    REQUEST_REJECTED and is not retried, because the category is not in `STUDIO_RETRYABLE`.
  - The hook is an argument, not an import, because `bedrock.py` is vendored into the Lambda
    worker, which has no Django. `tests/lambda` passes (216).
- **Studio compatibility:** a temporary probe over the whole `question_studio` suite reviewed 106
  Studio requests. No finding with the exact rule on main, and none with LAI-AI-18's suffix rule
  (#362). Studio content is prose, not JSON keys. The probe was not committed. A committed test
  sends three typical Studio requests through the reviewed client.
- **Contracts:** no change to any response shape, schema, endpoint or migration.
  `get_model_client()` and `studio_client()` still return a `BedrockModelClient`; the new
  argument is optional.
- **Tests:** `apps/ai/tests/test_unrouted_privacy.py` (15 passed). The regression run across
  `apps/ai`, `question_studio`, `npcs`, `game_sessions`, `education`, `jobs` and `speech` gave
  2,516 passed and 3 skipped. `tests/lambda`: 216 passed. All run with `POSTGRES_DB=lai_lai09`
  where a database is used.
- **Remaining gap, not done:** in jobs mode, the Lambda Studio worker (`lambda/jobs_worker/aws.py`)
  builds its own Bedrock client without the review. Closing it means vendoring `privacy.py` and
  its contact-details pattern into the worker, which needs a coordinated worker release.
- **Deferred to merge readiness:** full suite, full lint and build.
