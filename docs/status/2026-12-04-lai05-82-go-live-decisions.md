## LAI 05: production go-live decision memo for Trello #82 (2026-12-04, `main` `9dbbc6e2`)

Status: Decision memo for the owner. Documentation only: no AWS call, no synth, no deploy. Each
decision below must be made before any production resource is created. Evidence and citations:
`2026-12-04-lai05-infrastructure-readiness.md` (sections 2, 3, 5 and 6). Trello #82 is the
recommended single go-live card; #86, #87 and #94 (AMP-06) fold their live acceptance into it.

### D1. Production host names and DNS (blocker)

- **Problem:** dev and prod claim the same names. The dev native environment is documented on
  `lai.`, `api.` and `ladm.pauldimitriu.com` (`docs/infrastructure/dev-native-environment.md:17`,
  `:23`, `:96-97`), and the production design targets the same names
  (`docs/infrastructure/domains-and-hosting.md:196-204`, "which environment gets the bare names …
  owner choice"). A certificate or DNS record for one breaks the other. Who owns the Route 53 zone
  is unknown (U10, `docs/infrastructure/inventory.md:190`).
- **Options:** (a) prod takes the bare names and dev moves to `dev-` prefixed names; (b) dev keeps
  the bare names and prod gets new ones.
- **Recommendation:** (a). The bare names are what families will type, and nothing is deployed on
  dev to move. Also decide: Route 53 hosted zone in CDK (`LAI_HOSTED_ZONE_ID/NAME`,
  `infra/bin/app.ts:81-85`) or manual CNAMEs.
- **Needs:** owner choice of names and DNS ownership; then the ACM validation records.

### D2. Protect the parent Cognito pool (blocker)

- **Problem:** the parent pool and web client live in a retained stack of the retired Amplify
  backend, outside the infrastructure code; CDK only takes their ids as parameters
  (`docs/CURRENT_AWS_RESOURCE_INVENTORY.md:27-33`; `infra/lib/djangoEc2Stack.ts:187-197`). Its
  deletion protection is unknown (`CURRENT_AWS_RESOURCE_INVENTORY.md:62`, unknown 4). A mistaken Amplify
  decommission (AMP-08, Trello #96) could delete every parent account.
- **Recommendation:** before AMP-08 and before go-live, the owner (or an agent with a
  read-only go-ahead) checks the pool's deletion protection and turns it on, and AMP-08's plan
  lists the pool as retain. Longer term: import the pool into CDK with a retain policy.
- **Needs:** owner approval for one read of the pool's settings and, if off, one change to turn
  deletion protection on.

### D3. AI at launch: the `LaiAiGuardrail-prod` gap (blocker for AI, not for launch)

- **Problem:** `scripts/aws/provision.sh` deploys storage, the release stack, EC2 and the
  frontend, but not `LaiAiGuardrail-prod` (`provision.sh:102-138`). That stack holds the Bedrock
  Guardrail, the $50 monthly Bedrock budget and the AI alarms (`infra/lib/aiGuardrailStack.ts`;
  `docs/AI_SERVICE.md` section 6). Production Django refuses to start with Bedrock unless a
  published Guardrail id and version are set (`lai/config/settings/production.py:100-111`), so
  without that stack AI can only launch `disabled` (the default when `LAI_AI_PROVIDER` is unset).
- **Options:** (a) launch with AI disabled and turn it on later; (b) deploy the guardrail stack by
  hand before launch and run Approval Gate A (`docs/AI_SERVICE.md` section 9); (c) add it to `provision.sh` (a code change
  for LAI 05 or the AI agent, then owner review).
- **Recommendation:** (c), then (b) on dev first. If live Bedrock acceptance (#67, #342) is not
  done by early January, launch with (a); every AI route has a code fallback (CLAUDE.md section 7).

### D4. PostgreSQL version for the new prod database

- Prod RDS is defined as PostgreSQL 16 (`infra/lib/djangoEc2Stack.ts:339`); dev, CI and the
  project standard are 18, and the upgrade plan is not approved
  (`docs/infrastructure/rds-postgresql-18-upgrade-plan.md`).
- **Recommendation:** create prod on 18; it is a fresh database, so this avoids a major upgrade
  with downtime after launch. Whether the pinned `aws-cdk-lib` has a PostgreSQL 18 constant is not
  verified.

### D5. Provisioning order

1. D1 to D4 decided.
2. Provision dev (#26), run `verify-dev.sh` and the release, rollback and restore drills there
   (the release policy requires the same commit healthy on dev first).
3. Read-only check of any dev release folders created before the #160 prune fix (2026-11-29).
4. Provision prod (runbook steps 5 to 10), deploy the backend, then the site, smoke test, monitor
   (runbook steps 11 to 18).

Also for the owner, not blockers: a prod account cost budget (none exists), the alarm e-mail
(alarms notify no one when it is empty), alarms for RDS, CloudFront and uptime, and Single-AZ
versus Multi-AZ.
