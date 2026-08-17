# Data Model

Two DynamoDB tables, both on-demand billing with Point-in-Time Recovery enabled (see
`infra/lib/data-stack.ts`). Table names are exported from `@planning-poker/shared-types` as
`DATA_TABLE_NAME` / `ADMIN_CONFIG_TABLE_NAME` so the CDK stack and the admin CLI never disagree
about them.

## `PlanningPoker-Data`

Single-table design, partition key `pk`, sort key `sk`. Every item for a given Poker Session
lives under `pk = SESSION#{sessionId}`. Every access pattern this app has is already scoped by
`sessionId` (it's in the URL), so **no GSIs exist or are needed**. Read/written only by the
deployed Lambda handlers.

| Item                      | pk                          | sk                                  | Notable attributes                                                                                                                                                           |
| ------------------------- | --------------------------- | ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Session meta              | `SESSION#{sessionId}`       | `META`                              | `status` (`open`\|`closed`), `createdAt`                                                                                                                                     |
| User                      | `SESSION#{sessionId}`       | `USER#{userId}`                     | `displayName`, `isEstimating`, `isFacilitator`, `lastSeenAtMs`, `ttl`                                                                                                        |
| Connection                | `SESSION#{sessionId}`       | `CONN#{connectionId}`               | `userId`, `ttl` — one per open WebSocket connection; a user with two browser tabs open has two of these                                                                      |
| Connection reverse-lookup | `CONNECTION#{connectionId}` | `META`                              | `sessionId`, `userId`, `ttl` — exists because API Gateway's `$disconnect` event only gives you the connectionId, not the session it belonged to                              |
| Event log entry           | `SESSION#{sessionId}`       | `EVENT#{isoTimestamp}#{4-byte-hex}` | the `DomainEvent` payload (see EVENT-CONTRACT.md), plus `actorUserId`, `createdAt`                                                                                           |
| Ticket                    | `SESSION#{sessionId}`       | `TICKET#{ticketId}`                 | `title`, `sortOrder` (gap of 1000, see below), `assignments: [{assignmentId, estimatedFieldTypeId}]` — embedded, not normalized (a ticket has at most a handful)             |
| Round                     | `SESSION#{sessionId}`       | `ROUND#{roundId}`                   | `ticketId`, `ticketTitle`, `estimatedFieldTypeId`, `estimatedFieldName`, `phase`, `createdAt`, `cardPool`, `selections`, `repointRequestedBy`, `results` — see below         |
| Table pointer             | `SESSION#{sessionId}`       | `TABLE`                             | `currentRoundId` (nullable) — enforces "at most one Round on the Table" by construction; defaults to `{currentRoundId: null}` if never written (`lib/roundRepo.ts#getTable`) |

### Why Round snapshots the Ticket title, field name, and Card Pool

A Round's `ticketTitle`/`estimatedFieldName`/`cardPool` are copied from the
Ticket/EstimatedFieldType/Card Pool at the moment `putRoundOnTable` creates it
(`lib/roundLogic.ts#createActiveRound`), rather than looked up live. The Ticket itself can be
edited or deleted after its assignment becomes a Round (see below — the assignment is removed
from the Ticket at that point anyway), and an Admin can edit/remove/reorder Cards at any time. A
Round should always be self-contained and readable on its own — including a historical, Closed
one — independent of whatever the Ticket/Admin-config state looks like later.

### Round: `cardPool`, `selections`, `repointRequestedBy`, `results`

- `cardPool: {cardId, value, description}[]` — the Card Pool snapshot above; this is what the
  Estimator's card picker renders once the Round is Active. Not sensitive, always sent as-is.
- `selections: Record<userId, {cardId, value, description}>` — one entry per Estimator who has
  posted for _this_ Round. **Never sent to the client as-is.** `lib/state.ts#buildRoundSelections`
  maps every visible Estimator (posted or not) through `lib/redact.ts#redactSelection`, which
  strips `cardId`/`value`/`description` down to nothing until `phase === 'closed'` — this is the
  single safety-critical piece of logic in the app (see EVENT-CONTRACT.md). Written via a targeted
  `UpdateCommand` on `selections.{userId}` (`lib/roundRepo.ts#postCardSelection` /
  `#removeCardSelection`), not a get-then-put of the whole Round item, so two Estimators posting
  within the same moment can never clobber each other's entry.
- `repointRequestedBy: userId[]` — only ever non-empty while `phase === 'closed'`. Read-modify-write
  on the full Round item (`lib/roundLogic.ts#addRepointRequest` / `#withdrawRepointRequest`, same
  style as Ticket assignments) rather than an atomic update — acceptable here because nothing else
  touches a Round's `selections`/`cardPool` while it's Closed, so there's nothing for a concurrent
  repoint toggle to race against.
- `results: {mean, median, modes, postedCount} | null` — set once, by `closeRound`
  (`lib/roundResults.ts#computeRoundResults`, a pure function over the posted Cards' numeric
  values), never edited afterward.

### A Round is born Active — there is no Staged phase

`putRoundOnTable` creates the Round directly with `phase: 'active'` (`createActiveRound`); Card
selection opens the moment it lands on the Table, no separate "on the Table but not yet open"
step. `RoundPhase` is just `'active' | 'closed'`. This wasn't the original design — an earlier
version had a third `'staged'` phase requiring an explicit "Activate" click — but it was removed
once it turned out to add a click without adding a decision (see project-plan.md's Round Phase
definition, amended to match).

### Round phase transitions are conditional writes, not read-then-write

`activateRound`/`closeRound` (`lib/roundRepo.ts`) use an `UpdateCommand` with a
`ConditionExpression` on the Round's current `phase` (e.g. closing requires `phase = active`)
rather than reading the Round, checking its phase in application code, and writing it back. Two
Facilitators racing the same button click get one success and one rejected
`InvalidActionError`, instead of a silently-double-computed result or a phase going backwards.
Since a Round is born Active, `activateRound` is only ever reachable as a "Reset" of a Closed
Round — it requires `phase = closed` and resets `selections`, `repointRequestedBy`, and `results`
to empty in that same conditional update, matching project-plan.md's "re-activating a Closed
Round clears all previously selected Cards" requirement.

### Why "put on Table" removes the assignment from the Ticket (`round_dequeued`)

Once a Ticket+EstimatedField assignment becomes a Round, it's no longer "waiting in the queue" —
it's an active or historical Round. This is one-directional: there is no `round_requeued` event in
project-plan.md's vocabulary, so `removeRoundFromTable` never puts the assignment back. If a
Facilitator wants to re-estimate the same ticket/field, they use `addEstimatedField` again to
create a fresh assignment. See `backend/src/lib/ticketActions.ts`.

### sortOrder uses gaps, not fractional indexing

New Tickets (and Cards, in the Admin config table) get `sortOrder = max(existing) + 1000`; moving
one up/down swaps its `sortOrder` with its neighbor's (`@planning-poker/shared-types/sortOrder.ts`,
shared by the backend and the admin CLI so both reorder the same way). This keeps single-item
reorders to two `UpdateItem` calls with no renumbering, at the cost of eventually running out of
gap on a list that's reordered thousands of times — acceptable at this app's scale, and simpler
than a fractional-indexing library.

### TTL is a backstop, never a source of truth

DynamoDB's TTL sweep runs on a best-effort schedule with no delivery SLA (AWS documents "usually
within 48 hours"). If a User or Connection item is still physically present after its `ttl` has
passed, the app must not treat it as still valid. Concretely:

- `lib/staleness.ts#isStale` compares `lastSeenAtMs` against `USER_STALE_AFTER_MS` (15 minutes) at
  **read time**, independent of whether DynamoDB has reclaimed the item yet.
- `lib/state.ts#buildSessionState` filters stale Users out of every broadcast/roster response.
- The `ttl` attributes (`USER_TTL_SECONDS` = 24h, `CONNECTION_TTL_SECONDS` = 2h) exist purely so
  storage doesn't grow unbounded from abandoned tabs — they are intentionally much longer than
  the 15-minute visibility window.

### Why `lastSeenAtMs` lives on the User item, not just the Connection item

A User can have multiple open connections (multiple tabs). Presence is a property of the _User_
(are they still around at all), not of any one tab, so `heartbeat` refreshes the User item's
`lastSeenAtMs` regardless of which connection sent it.

## `PlanningPoker-AdminConfig`

Estimated Field types and their Card Pools, implemented in Phase 2. Written only by the offline
admin CLI, using the admin's own AWS credentials — the deployed application's Lambda role has
read-only access to this table (`grantReadData`, added in Phase 2) and no write grant at all, so
"only an Admin with real AWS access can change what's estimable" is an IAM-level guarantee, not
just an app-level convention.

| Item                 | pk                                 | sk              | Notable attributes                           |
| -------------------- | ---------------------------------- | --------------- | -------------------------------------------- |
| Estimated Field type | `FIELDTYPE#{estimatedFieldTypeId}` | `META`          | `name`                                       |
| Card                 | `FIELDTYPE#{estimatedFieldTypeId}` | `CARD#{cardId}` | `value` (number), `description`, `sortOrder` |

The app reads the field-type list for the Facilitator's assignment picker (Phase 2), and reads a
field type's Cards exactly once per Round — at `putRoundOnTable` time, to build the `cardPool`
snapshot (Phase 3; see above). It never queries Cards afterward for that Round.
`lib/adminConfigRepo.ts` uses a `Scan` with a `sk = META` filter to list field types, and a `Query`
on `pk = FIELDTYPE#{id}` to list one field type's Cards — no GSI, since this table holds at most a
handful of field types and their cards, nowhere near enough volume to justify one.

## Reconnect model

There is no delta/version-sync protocol. On `$connect`, the server broadcasts the new state to
everyone _except_ the connecting client (see EVENT-CONTRACT.md's explanation of the `sync`
action); the connecting client requests its own full `SessionStateDTO` snapshot via `sync` once
its socket reports open. This applies uniformly to a fresh join and a reconnect after a drop. This
is deliberate: session state is small (a handful of users, tickets, and one round), so "just
resend everything" is simpler and more robust than reconciling partial updates, and it means a
client that missed messages while disconnected self-heals on reconnect with no special-casing.
