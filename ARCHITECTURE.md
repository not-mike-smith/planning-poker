# Architecture

A tour of how the pieces fit together. For the exact data shapes, see DATA-MODEL.md; for the
exact action/event vocabulary, see EVENT-CONTRACT.md; for the threat model and IAM boundaries in
depth, see SECURITY-NOTES.md. This doc is the map, those are the territory.

## Three CDK stacks (`infra/lib/`)

```
PlanningPokerDataStack        PlanningPokerApiStack              PlanningPokerFrontendStack
┌───────────────────┐         ┌──────────────────────────┐       ┌───────────────────────┐
│ PlanningPoker-Data │◄───────│ WebSocket API (API GW v2) │       │ S3 bucket (build       │
│ (PITR, RETAIN)     │  read/ │  $connect  → ConnectFn    │       │  artifact only)         │
│                    │  write │  $default  → DefaultFn    │       │ CloudFront distribution │
│ PlanningPoker-     │◄───────│  $disconnect → Disconnect │◄──────│  serves it + config.json│
│  AdminConfig       │  read  │             Fn            │  ws   └───────────────────────┘
│ (PITR, RETAIN)     │  only  └──────────────────────────┘  url
└───────────────────┘         (props wire dataTable/adminConfigTable
                                into ApiStack; ApiStack's webSocketUrl
                                property wires into FrontendStack)
```

`infra/bin/app.ts` instantiates them in dependency order: `DataStack` → `ApiStack` (takes the two
`Table` constructs as props) → `FrontendStack` (takes `ApiStack.webSocketUrl` as a prop, baked
into the deployed `config.json` the frontend fetches at runtime). `cdk deploy --all` resolves
this ordering automatically from the construct references — there's no separate ordering step to
maintain.

## Why the WebSocket API is built from L1 (`Cfn*`) constructs

`infra/lib/api-stack.ts` builds the API Gateway WebSocket API from `aws-cdk-lib`'s stable
`CfnApi`/`CfnRoute`/`CfnIntegration`/`CfnDeployment`/`CfnStage` rather than the L2 sugar
constructs, because the L2 WebSocket API support currently lives in an alpha-versioned package
(`@aws-cdk/aws-apigatewayv2-integrations-alpha`). Using it would mean the CDK dependency surface —
the thing an auditor most needs to trust — includes a package with no stability guarantee, purely
for slightly less boilerplate. See DEPENDENCY-POLICY.md's "Explicitly rejected" section.

## Connection & broadcast lifecycle

1. **Browser loads the SPA** from CloudFront/S3, fetches `/config.json` for the WebSocket URL,
   and opens a WebSocket connection to `.../prod?sessionId=...&userId=...`.
2. **`$connect`** (`backend/src/handlers/connect.ts`) validates the session is open, upserts the
   User item, records the Connection item (+ a reverse-lookup item keyed by connectionId, since
   `$disconnect` only ever gives you a connectionId), and broadcasts the new state to every
   _other_ connection in the session.
3. **The connecting client requests its own snapshot** via a `sync` action once its socket
   reports `open`, rather than the server pushing it from inside `$connect` — see
   EVENT-CONTRACT.md's `sync` section for why (a `GoneException` quirk found via live testing,
   not documented AWS behavior).
4. **Every other action** flows through `$default` (`backend/src/handlers/default.ts`):
   parse → validate the session/user → dispatch to the relevant pure-logic + repo functions →
   write the resulting `DomainEvent`(s) to the append-only event log → rebuild and broadcast full
   session state to everyone connected. There's no delta/patch protocol; state is small enough
   that "just resend everything" is simpler and self-heals a client that missed messages.
5. **`$disconnect`** (`backend/src/handlers/disconnect.ts`) only deletes the two Connection
   items for that connectionId. It never touches the User item and never broadcasts — a dropped
   connection (network blip, laptop sleep, tab close) isn't the same event as leaving the
   session. Presence is governed by `lastSeenAtMs` staleness at read time
   (`lib/staleness.ts`/`lib/state.ts`), not by live connection count, so a flaky connection
   doesn't make someone flicker in and out of the roster.

## IAM: two trust boundaries, and per-function least privilege within the app

- **Admin CLI vs. deployed app** — the CLI (`scripts/`) runs locally with the operator's own AWS
  credentials and is never packaged into a Lambda; the deployed app has no route or credential
  path that can create a session or edit the Admin config catalog. See SECURITY-NOTES.md.
- **Within the app, each Lambda's IAM grant matches what that specific handler actually does**
  (`infra/lib/api-stack.ts`), not a single broad grant copy-pasted across all three:

  | Function       | `PlanningPoker-Data`        | `PlanningPoker-AdminConfig` | `execute-api:ManageConnections` |
  | -------------- | --------------------------- | --------------------------- | ------------------------------- |
  | `ConnectFn`    | read/write                  | read                        | yes                             |
  | `DefaultFn`    | read/write                  | read                        | yes                             |
  | `DisconnectFn` | `GetItem`+`DeleteItem` only | none                        | none                            |

  `DisconnectFn` only ever looks up and deletes the Connection items for the connection that just
  dropped (see above), so it has no `Put`/`Query`/`Scan` on the data table, no grant at all on
  the Admin config table, and no ability to push a WebSocket message — a bug in that one handler
  can't read, write, or broadcast anything it doesn't need to.

## Frontend

A Vite-built React SPA (`frontend/`) with exactly two logical routes (`/` and `/session/:id`),
hand-parsed from `location.pathname` rather than pulling in `react-router-dom` for two routes.
Real-time state comes from the native browser `WebSocket` API
(`frontend/src/lib/useSessionSocket.ts`) with hand-rolled exponential-backoff reconnect — no
client library. The one piece of app-specific security logic on the frontend is what it
_doesn't_ do: it never reconstructs a hidden Card's value from anything the server sends before a
Round is Closed, because the server never sends it (`backend/src/lib/redact.ts`) — the frontend
tracks its own just-clicked card locally purely for its own highlight state.
