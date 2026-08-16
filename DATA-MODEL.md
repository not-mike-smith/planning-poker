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

| Item                      | pk                          | sk                                  | Notable attributes                                                                                                                              |
| ------------------------- | --------------------------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Session meta              | `SESSION#{sessionId}`       | `META`                              | `status` (`open`\|`closed`), `createdAt`                                                                                                        |
| User                      | `SESSION#{sessionId}`       | `USER#{userId}`                     | `displayName`, `isEstimating`, `isFacilitator`, `lastSeenAtMs`, `ttl`                                                                           |
| Connection                | `SESSION#{sessionId}`       | `CONN#{connectionId}`               | `userId`, `ttl` — one per open WebSocket connection; a user with two browser tabs open has two of these                                         |
| Connection reverse-lookup | `CONNECTION#{connectionId}` | `META`                              | `sessionId`, `userId`, `ttl` — exists because API Gateway's `$disconnect` event only gives you the connectionId, not the session it belonged to |
| Event log entry           | `SESSION#{sessionId}`       | `EVENT#{isoTimestamp}#{4-byte-hex}` | the `DomainEvent` payload (see EVENT-CONTRACT.md), plus `actorUserId`, `createdAt`                                                              |

Round/Ticket/Card items land here in later phases, following the same `pk = SESSION#{sessionId}`
convention.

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

Estimated Field types and their Card Pools (added in Phase 2). Written only by the offline admin
CLI, using the admin's own AWS credentials — the deployed application's Lambda role has no write
grant on this table at all, so "only an Admin with real AWS access can change what's estimable"
is an IAM-level guarantee, not just an app-level convention.

## Reconnect model

There is no delta/version-sync protocol. On every `$connect` (fresh connection or reconnect after
a drop), the server pushes a full `SessionStateDTO` snapshot to that connection. This is
deliberate: session state is small (a handful of users, tickets, and one active round), so "just
resend everything" is simpler and more robust than reconciling partial updates, and it means a
client that missed messages while disconnected self-heals on reconnect with no special-casing.
