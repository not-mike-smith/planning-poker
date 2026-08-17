# Runbook

Operational how-to for whoever is running this app day to day. For what the system is and why
it's built this way, see ARCHITECTURE.md; for the data itself, see DATA-MODEL.md.

## Deploying

One-time, per AWS account/region:

```sh
npm install
npm run build
cd infra
npx cdk bootstrap
```

Every deploy after that:

```sh
npm run build
cd infra
npx cdk deploy --all
```

`cdk deploy --all` resolves stack dependency order automatically
(`PlanningPokerDataStack` → `PlanningPokerApiStack` → `PlanningPokerFrontendStack` — see
ARCHITECTURE.md). To redeploy just one stack (e.g. after a backend-only code change), name it
explicitly: `npx cdk deploy PlanningPokerApiStack`. Use `npx cdk diff` first if you want to see
what would change before committing to it.

CI (`.github/workflows/ci.yml`) runs lint/format/typecheck/build/test/`npm audit`/`cdk synth` on
every PR and push to `main`, but does **not** deploy — deployment is a manual, local
`cdk deploy` step by design (this is a skunkworks tool with no separate deploy pipeline/environment
to promote through).

## Admin CLI

Run locally with your own AWS credentials (standard AWS SDK v3 provider chain — `AWS_PROFILE` or
whatever your default chain resolves to). Never packaged into a Lambda or referenced by `infra/`
— see SECURITY-NOTES.md for why that boundary matters.

```sh
npm run cli -w scripts -- session create
npm run cli -w scripts -- session close <sessionId>

npm run cli -w scripts -- field-type add "Story Points"
npm run cli -w scripts -- field-type list
npm run cli -w scripts -- field-type rename <fieldTypeId> "New Name"
npm run cli -w scripts -- field-type remove <fieldTypeId>

npm run cli -w scripts -- card add <fieldTypeId> <value> "description"
npm run cli -w scripts -- card list <fieldTypeId>
npm run cli -w scripts -- card edit-value <fieldTypeId> <cardId> <newValue>
npm run cli -w scripts -- card edit-description <fieldTypeId> <cardId> "new description"
npm run cli -w scripts -- card remove <fieldTypeId> <cardId>
npm run cli -w scripts -- card reorder <fieldTypeId> <cardId> <up|down>
```

Set `PLANNING_POKER_SITE_URL` to the deployed CloudFront domain (the `SiteUrl` output from
`cdk deploy`, e.g. `https://xxxxxxxxxxxx.cloudfront.net`) so `session create` prints a full
shareable link instead of just the path:

```sh
export PLANNING_POKER_SITE_URL=https://xxxxxxxxxxxx.cloudfront.net
npm run cli -w scripts -- session create
```

A freshly created field type has no Cards — add at least one before assigning it to a Ticket, or
Estimators will see an empty picker once a Round on that field is Activated.

## Backup / restore

Both DynamoDB tables (`PlanningPoker-Data`, `PlanningPoker-AdminConfig`) have Point-in-Time
Recovery enabled and `RemovalPolicy.RETAIN` (`infra/lib/data-stack.ts`): a `cdk destroy`, a
mistaken stack deletion, or a bad `cdk deploy` can't take the data with it. To restore from PITR,
use the AWS Console or `aws dynamodb restore-table-to-point-in-time` — DynamoDB always restores
into a **new** table name (in-place restore isn't supported), so a real restore also means
updating `DATA_TABLE_NAME`/`ADMIN_CONFIG_TABLE_NAME` (`packages/shared-types/src/constants.ts`)
or otherwise pointing the stack at the restored table, then redeploying.

There is no automated backup job beyond PITR's continuous 35-day window — per project-plan.md and
SECURITY-NOTES.md's data retention stance, this app doesn't delete data as part of any workflow,
so PITR is a safety net for operator error, not a scheduled export/archive process.

## Troubleshooting

- **A participant can't connect / gets dropped into a "session closed" state**: check
  `Session.status` for that sessionId — someone likely ran `session close`. There's no "reopen"
  command by design (see project-plan.md); create a new session instead.
- **"only a Facilitator/Estimator can do that" errors in the UI**: expected behavior, not a bug —
  see EVENT-CONTRACT.md's role-gating column. Have the user self-assign the role via the UI
  (`setFacilitator`/`setEstimating` are self-service, no Admin involvement needed).
- **Logs**: each Lambda (`ConnectFunction`, `DisconnectFunction`, `DefaultFunction`) writes to its
  own CloudWatch Logs group under the default `/aws/lambda/<function-name>` naming. No custom
  metrics, alarms, or dashboards are configured — this is a low-traffic internal tool, and adding
  observability infrastructure ahead of an actual need would be scope creep relative to
  project-plan.md's "as simple as possible" directive. Revisit if usage or incident history ever
  justifies it.
- **Stale/abandoned WebSocket connections lingering in DynamoDB**: expected and harmless — Connection
  items carry a 2h TTL (`CONNECTION_TTL_SECONDS`) as storage hygiene, and presence in the UI is
  computed from User `lastSeenAtMs` staleness (15 min) at read time regardless of whether the
  Connection item has physically been swept yet (DynamoDB TTL deletion has no delivery SLA — see
  DATA-MODEL.md). No scheduled sweep Lambda exists to force this early; it was considered for
  Phase 4 and deliberately deferred as unnecessary complexity given the read-time staleness check
  already makes correctness independent of when TTL cleanup actually runs.
