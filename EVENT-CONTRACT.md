# Event & Action Contract

Types live in `@planning-poker/shared-types`: `actions.ts` (client→server), `events.ts`
(the append-only audit log), `domain.ts` (the `SessionStateDTO` pushed server→client). This
document tracks which is implemented, and maps each to the canonical vocabulary in
`project-plan.md`.

## Client → server actions (`ClientAction`, `packages/shared-types/src/actions.ts`)

Sent as a JSON WebSocket message `{ "action": "...", ... }`, routed by API Gateway's `$default`
route (`routeSelectionExpression: $request.body.action`) to `backend/src/handlers/default.ts`,
parsed and validated by `backend/src/lib/parseAction.ts`, dispatched by `default.ts#dispatchAction`
to `applyAction.ts` (User-mutating actions) or `ticketActions.ts` (Ticket/Round actions).

| Action                   | Maps to workflow                    | Guard                                                                                                                                                  |
| ------------------------ | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `setDisplayName`         | Add/Edit Display Name               | non-empty after trim, ≤60 chars                                                                                                                        |
| `setEstimating`          | Assign/switch Estimator ↔ Spectator | none (self-service, any role)                                                                                                                          |
| `setFacilitator`         | Assign/Unassign self Facilitator    | none (self-service, any role — see project-plan.md's "just be cool" authorization stance)                                                              |
| `leave`                  | Leave Poker Session                 | handled specially in the handler (deletes the User item rather than updating it)                                                                       |
| `heartbeat`              | (infrastructure, not a workflow)    | refreshes `lastSeenAtMs`; never produces a domain event or a broadcast                                                                                 |
| `sync`                   | (infrastructure, not a workflow)    | sends current state to just the requesting connection; no event, no broadcast to others                                                                |
| `addTicket`              | Add Ticket to end of Ticket queue   | **Facilitator only.** title non-empty after trim, ≤200 chars                                                                                           |
| `removeTicket`           | Remove Ticket from Ticket queue     | **Facilitator only.** ticket must exist                                                                                                                |
| `reorderTicket`          | Reorder Ticket queue                | **Facilitator only.** no-op (not an error) if already first/last                                                                                       |
| `addEstimatedField`      | Add Estimated Field to Ticket       | **Facilitator only.** field type must exist in the Admin config catalog; no duplicate field type on one ticket                                         |
| `removeEstimatedField`   | Remove Estimated Field from Ticket  | **Facilitator only.** assignment must exist on the ticket                                                                                              |
| `putRoundOnTable`        | Put a Poker Round on the Table      | **Facilitator only.** Table must be empty; ticket+assignment must exist                                                                                |
| `removeRoundFromTable`   | Remove Poker Round from the Table   | **Facilitator only.** Table must have a Round on it                                                                                                    |
| `activateRound`          | Reset a Closed Round                | **Facilitator only.** Round on the Table must be Closed (a Round is born Active — this only ever "resets" one); wipes prior selections/repoint/results |
| `closeRound`             | Close Active Round                  | **Facilitator only.** Round on the Table must be Active; computes and snapshots `round_results_put`                                                    |
| `postCard`               | Select/reselect Card                | **Estimator only.** Round must be Active; `cardId` must be in that Round's snapshotted Card Pool                                                       |
| `unpostCard`             | Withdraw Card selection             | **Estimator only.** Round must be Active and the caller must have a posted selection                                                                   |
| `requestRepoint`         | Indicate wish to re-estimate        | **Estimator only.** Round must be Closed; no-op-turned-error if already requested                                                                      |
| `withdrawRepointRequest` | Withdraw wish to re-estimate        | **Estimator only.** Round must be Closed; errors if there's no request to withdraw                                                                     |

`$connect` (query params `sessionId`, `userId`) and `$disconnect` are their own Lambda
integrations (`connect.ts` / `disconnect.ts`), not `ClientAction`s.

Facilitator-only actions are enforced by `backend/src/lib/requireFacilitator.ts`, and
Estimator-only actions by `backend/src/lib/requireEstimator.ts` — checks any connected client's
buggy or malicious message can hit, not a UI-only restriction, though per SECURITY-NOTES.md
they're explicitly _not_ meant to withstand a determined adversary (there's no auth at all — see
that doc for the full threat model).

**Why `activateRound`/`closeRound`/`postCard`/`unpostCard`/`requestRepoint`/
`withdrawRepointRequest` don't take a `roundId`**: like `removeRoundFromTable`, they always act on
whichever Round is currently on the Table (resolved server-side via the Table pointer) rather than
trusting a client-supplied id — there is at most one Round on the Table at a time by construction,
so there's nothing for a `roundId` parameter to disambiguate.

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

| Event                                                    | Written by                                             | Status                                                                                                                                                                                                                                                                                                              |
| -------------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `user_arrived`                                           | `connect.ts`, first time a userId is seen in a session | ✅ Phase 1                                                                                                                                                                                                                                                                                                          |
| `user_updated`                                           | `setDisplayName`                                       | ✅ Phase 1                                                                                                                                                                                                                                                                                                          |
| `user_removed`                                           | `leave` action (`reason: 'left'`)                      | ✅ Phase 1 — the `reason: 'timeout'` variant is defined but currently unused: Phase 1 handles the auto-timeout case by filtering stale users out of read/broadcast state rather than writing an explicit removal event (see DATA-MODEL.md); a scheduled sweep that would emit this is a Phase 4 hardening candidate |
| `facilitator_assigned` / `facilitator_unassigned`        | `setFacilitator`                                       | ✅ Phase 1                                                                                                                                                                                                                                                                                                          |
| `user_estimating_assigned`                               | `setEstimating`                                        | ✅ Phase 1                                                                                                                                                                                                                                                                                                          |
| `ticket_put` / `ticket_deleted` / `ticket_order_changed` | `addTicket` / `removeTicket` / `reorderTicket`         | ✅ Phase 2                                                                                                                                                                                                                                                                                                          |
| `estimated_field_put` / `estimated_field_deleted`        | `addEstimatedField` / `removeEstimatedField`           | ✅ Phase 2                                                                                                                                                                                                                                                                                                          |
| `round_dequeued` + `round_put_on_table`                  | `putRoundOnTable` — both events written together       | ✅ Phase 2 — `round_dequeued` marks the assignment leaving the Ticket's pending list; `round_put_on_table` marks the new Round entering the Table. One-directional: there is no `round_requeued` event, so removing a round from the Table never resurrects the assignment (see ticketActions.ts's doc comment)     |
| `round_removed_from_table`                               | `removeRoundFromTable`                                 | ✅ Phase 2/3 — Phase 2 deleted the (Staged-only) Round item; as of Phase 3 the Round item is preserved (it may now carry real selections/results) and only the Table pointer is cleared                                                                                                                             |
| `round_activated` / `round_closed`                       | `activateRound` / `closeRound`                         | ✅ Phase 3                                                                                                                                                                                                                                                                                                          |
| `card_posted` / `card_unposted`                          | `postCard` / `unpostCard`                              | ✅ Phase 3                                                                                                                                                                                                                                                                                                          |
| `repoint_request_posted` / `repoint_request_withdrawn`   | `requestRepoint` / `withdrawRepointRequest`            | ✅ Phase 3                                                                                                                                                                                                                                                                                                          |
| `round_results_put`                                      | `closeRound`, written alongside `round_closed`         | ✅ Phase 3 — `lib/roundResults.ts#computeRoundResults`, a pure function over the posted Cards' numeric values                                                                                                                                                                                                       |

## Hidden-card redaction

While a Round's `phase !== 'closed'`, nobody's card selection — including the poster's own — is
ever put on the wire as anything more than `hasPosted: boolean`. This is enforced server-side, not
just hidden in the UI: `lib/state.ts#buildRoundSelections` maps every visible Estimator through
`lib/redact.ts#redactSelection` before the `SessionStateDTO` is built, so a curious participant
inspecting their browser's Network tab learns nothing more than what the UI already shows them.
`redact.ts` is a small, pure, exhaustively unit-tested function (`redact.test.ts`) — by design, the
one piece of this app's logic held to a higher bar than "just be cool" (see SECURITY-NOTES.md).
The frontend tracks its own just-clicked card locally (`frontend/src/RoundPanel.tsx`) so a user
still sees their own pick highlighted before the reveal, without the server ever confirming it.

## Server → client messages (`ServerMessage`, `packages/shared-types/src/actions.ts`)

- `{ type: 'state', state: SessionStateDTO }` — the only push mechanism today; broadcast to every
  connection in the session (`lib/broadcast.ts`) whenever an action produces a domain event, and
  sent solo to a connection on `$connect`/`sync`. Since Phase 2, `SessionStateDTO` also carries
  `tickets`, `estimatedFieldTypes` (the read-only Admin catalog), and `currentRound` (what's on
  the Table, or `null`) — since Phase 3, `currentRound` additionally carries `cardPool`, the
  redacted `selections` list, `repointRequestedBy`, and `results`.
- `{ type: 'error', message: string }` — sent only to the connection that caused it (bad payload,
  session closed, unknown user, a Facilitator/Estimator-only action attempted by a user without
  that role), never
  broadcast.

`SessionStateDTO.users` never includes `lastSeenAtMs` or any other server-internal bookkeeping —
see `lib/state.ts` and its test for the boundary between `UserRecord` (internal) and `UserDTO`
(wire format). The same boundary applies to `TicketDTO`/`CurrentRoundDTO` vs the internal
`TicketRecord`/`RoundRecord` — see DATA-MODEL.md.
