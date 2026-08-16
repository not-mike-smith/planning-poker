# Event & Action Contract

Types live in `@planning-poker/shared-types`: `actions.ts` (client→server), `events.ts`
(the append-only audit log), `domain.ts` (the `SessionStateDTO` pushed server→client). This
document tracks which is implemented, and maps each to the canonical vocabulary in
`project-plan.md`.

## Client → server actions (`ClientAction`, `packages/shared-types/src/actions.ts`)

Sent as a JSON WebSocket message `{ "action": "...", ... }`, routed by API Gateway's
`$default` route (`routeSelectionExpression: $request.body.action`) to `backend/src/handlers/default.ts`,
parsed and validated by `backend/src/lib/parseAction.ts`, applied by `backend/src/lib/applyAction.ts`.

| Action           | Maps to workflow                    | Guard                                                                                     |
| ---------------- | ----------------------------------- | ----------------------------------------------------------------------------------------- |
| `setDisplayName` | Add/Edit Display Name               | non-empty after trim, ≤60 chars                                                           |
| `setEstimating`  | Assign/switch Estimator ↔ Spectator | none (self-service, any role)                                                             |
| `setFacilitator` | Assign/Unassign self Facilitator    | none (self-service, any role — see project-plan.md's "just be cool" authorization stance) |
| `leave`          | Leave Poker Session                 | handled specially in the handler (deletes the User item rather than updating it)          |
| `heartbeat`      | (infrastructure, not a workflow)    | refreshes `lastSeenAtMs`; never produces a domain event or a broadcast                    |
| `sync`           | (infrastructure, not a workflow)    | sends current state to just the requesting connection; no event, no broadcast to others   |

`$connect` (query params `sessionId`, `userId`) and `$disconnect` are their own Lambda
integrations (`connect.ts` / `disconnect.ts`), not `ClientAction`s.

**Why `sync` exists**: API Gateway's Management API reliably throws `GoneException` if a Lambda
tries to `PostToConnection` a connectionId from within that same connection's own `$connect`
invocation — the connection isn't deliverable yet at that instant, even though it's real. So
`connect.ts` broadcasts the new-arrival state to everyone _except_ the connecting client, and the
frontend sends `sync` itself immediately once its socket reports `open` (a separate, later Lambda
invocation, by which point the connection is definitely usable). See the doc comment on
`backend/src/lib/broadcast.ts#broadcastToSession` for the full explanation — this was found and
fixed via live verification against the deployed stack, not by reading AWS docs.

## Domain events (`DomainEvent`, `packages/shared-types/src/events.ts`)

Written to the event log (see DATA-MODEL.md) alongside the state change that produced it, in the
same code path — there is no separate event-sourcing replay mechanism, this is an audit trail.

| Event                                                                                                          | Written by                                             | Status                                                                                                                                                                                                                                                                                                              |
| -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `user_arrived`                                                                                                 | `connect.ts`, first time a userId is seen in a session | ✅ Phase 1                                                                                                                                                                                                                                                                                                          |
| `user_updated`                                                                                                 | `setDisplayName`                                       | ✅ Phase 1                                                                                                                                                                                                                                                                                                          |
| `user_removed`                                                                                                 | `leave` action (`reason: 'left'`)                      | ✅ Phase 1 — the `reason: 'timeout'` variant is defined but currently unused: Phase 1 handles the auto-timeout case by filtering stale users out of read/broadcast state rather than writing an explicit removal event (see DATA-MODEL.md); a scheduled sweep that would emit this is a Phase 4 hardening candidate |
| `facilitator_assigned` / `facilitator_unassigned`                                                              | `setFacilitator`                                       | ✅ Phase 1                                                                                                                                                                                                                                                                                                          |
| `user_estimating_assigned`                                                                                     | `setEstimating`                                        | ✅ Phase 1                                                                                                                                                                                                                                                                                                          |
| `ticket_put` / `ticket_deleted` / `ticket_order_changed` / `estimated_field_put` / `estimated_field_deleted`   | Facilitator ticket queue                               | ⏳ Phase 2                                                                                                                                                                                                                                                                                                          |
| `round_put_on_table` / `round_dequeued` / `round_activated` / `round_closed` / `round_removed_from_table`      | Round lifecycle                                        | ⏳ Phase 3                                                                                                                                                                                                                                                                                                          |
| `card_posted` / `card_unposted` / `repoint_request_posted` / `repoint_request_withdrawn` / `round_results_put` | Estimation flow                                        | ⏳ Phase 3                                                                                                                                                                                                                                                                                                          |

## Server → client messages (`ServerMessage`, `packages/shared-types/src/actions.ts`)

- `{ type: 'state', state: SessionStateDTO }` — the only push mechanism today; broadcast to every
  connection in the session (`lib/broadcast.ts`) whenever an action produces a domain event, and
  sent solo to a connection on `$connect`.
- `{ type: 'error', message: string }` — sent only to the connection that caused it (bad payload,
  session closed, unknown user), never broadcast.

`SessionStateDTO.users` never includes `lastSeenAtMs` or any other server-internal bookkeeping —
see `lib/state.ts` and its test for the boundary between `UserRecord` (internal) and `UserDTO`
(wire format).
