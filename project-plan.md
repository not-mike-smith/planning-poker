# Plan to Create a Tool To Plan

## Purpose

This will be a web app used by my team at work during ticket refinement. The web app should facilitate Planning Poker by having all members of the team visit the web app's URL individually in their browser. This web app is **not** a platform for discussion or prioritization; it is not a source of truth for any business process.

## UX Spec

### User Roles

**Facilitator**: team member who is participating by queuing rounds of tickets; typically a product owner but can also be an Estimator

**Estimator**: team member who is participating by supplying estimates; typically a developer

**Spectator**: colleague who is not estimating; may or may not be **Facilitator**

**Admin**: team member who updates configuration, e.g. changing list of cards available for Planning Poker

### Domain Concepts

**User**: Team member who is using web app, shown to other Users with a Display Name

**Ticket**: Scope of work defined and described in some other system (i.e. Jira)

**Estimated Field**: Aspect of a ticket that is estimated via Planning Poker (e.g. story points, risk score)

**Poker Round**: Process of gathering estimates for a single Estimated Field for a specific Ticket

**Poker Session**: Collection of Poker Rounds with metadata like participants who were present

**Round Phase**: Subdivision of Poker Round in which specific actions are allowed: _Staged_ (on the Table, Card selection not yet open), _Active_ (Card selection open), _Closed_ (Cards revealed, Card selection frozen)

**Table**: Metaphical location where the Poker Round occurs, the Table only allows a single concurrent Round

**Card**: Single estimate which is allowed for a specific Estimated Field (e.g. 3 Story Points), may include team-specific meta data. Always carries a numeric value (even for non-point fields like Risk, e.g. Low=1/Medium=2/High=3) so that Round results can be computed

**Card Pool**: Collection of Cards that is available for **Estimator** to use in a Poker Round, specific to type of Estimated Field

### Workflows

#### Common Demographic Workflows

Done by any role

1. Add initial Display Name
1. Edit existing Display Name
1. Assign self **Estimator** role
1. Assign self **Spectator** role
1. Assign self **Facilitator** role
1. Unassign self **Facilitator** role
1. Leave Poker Session (self-service; a User is also automatically removed after a period of inactivity/disconnection)

#### Facilitation Workflow

Done only by **Facilitator** role

1. Manipulate queue of Poker Rounds
   1. Add Ticket to end of Ticket queue
   1. Remove Ticket from Ticket queue
   1. Add Estimated Field to Ticket, chosen from the Estimated Field types an **Admin** has already configured (Facilitators cannot invent new Estimated Field types or Cards)
   1. Remove Estimated Field from Ticket
   1. Reorder Ticket queue
1. Put a Poker Round on the Table, entering the _Staged_ phase
1. Activate _Staged_ or _Closed_ Poker Round, to (re)start Card selection; if re-activating a _Closed_ Round, all previously selected Cards for that Round are cleared
1. Close _Active_ Poker Round, to reveal all estimates on the Table, freeze Card selection, and compute Round results (mean, median, mode of the selected Cards' numeric values)
1. Remove Poker Round from the Table

#### Estimation Workflow

Done only by **Estimator** role

1. Select initial Card for _Active_ Poker Round
1. Reselect different Card for _Active_ Poker Round
1. Withdraw Card selection from _Active_ Poker Round
1. Indicate wish to re-estimate during _Closed_ Poker Round
1. Withdraw wish to re-estimate during _Closed_ Poker Round

#### Admin Workflow

Done only by **Admin**, not currently implemented via web app (and so are not described via Domain Events)

1. Add Estimated Field type
1. Remove Estimated Field type
1. Rename Estimated Field type
1. Add Card to Card Pool for Estimated Field type
1. Remove Card from Card Pool for Estimated Field type
1. Edit numerical value of Card in Card Pool
1. Edit description of Card in Card Pool
1. Reorder Cards in Card Pool
1. Initiate Poker Session, which produces an unguessable session ID; the Admin/Facilitator shares the resulting link (`/session/{sessionId}`) with the team out-of-band (e.g. Slack)
1. Close Poker Session

## Implementation

This web app should be as simple as possible, and the easier to audit, the better. Limit 3rd-party libraries and tag specific versions to be used rather than using latest. The only data which should be persisted are those which make it easier to complete Planning Poker for the team -- though simplicity is a more important goal than limited data footprint, so it is generally not worth the extra complexity of deleting data unless it is required for a workflow. Currently, all **Admin** workflows will be done manually in the AWS console rather than afforded in the web app UI.

### Tech Stack

Server will be hosted in AWS, deployed via AWS CDK. Back-end and front-end will be in TypeScript, front-end will use React. Data will be persisted in DynamoDB.

### Authentication

Security through obscurity is good enough for now, authentication is not needed b/c the web app has only names of tickets and estimates recorded. In practice this means: a Poker Session's URL contains a cryptographically random, unguessable ID (that ID _is_ the security boundary, so it must not be sequential or otherwise predictable), and a User's identity within a session is a random token stored in browser `localStorage` (no login, no cookies, no server-side auth).

### Authorization

Just be cool, okay?

### Domain Events

1. ticket_put
1. ticket_deleted
1. estimated_field_put
1. estimated_field_deleted
1. ticket_order_changed
1. round_dequeued
1. round_put_on_table
1. round_activated
1. round_closed
1. round_removed_from_table
1. card_posted
1. card_unposted
1. repoint_request_posted
1. repoint_request_withdrawn
1. round_results_put (system-computed on `round_closed`: mean, median, mode of the numeric values of all posted Cards; never entered manually, never written back to Jira)
1. user_arrived
1. user_updated
1. user_removed (i.e. removed from session, but not deleted; triggered either by self-service Leave or by an automatic inactivity/disconnect timeout)
1. facilitator_assigned
1. facilitator_unassigned
1. user_estimating_assigned (used to switch between estimating/spectating)
