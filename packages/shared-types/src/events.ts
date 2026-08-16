/**
 * The canonical domain event vocabulary from project-plan.md, typed as they're implemented.
 * Each variant is what gets written to the append-only event log alongside the state change
 * that produced it (see DATA-MODEL.md).
 */
export type DomainEvent =
  | { type: 'user_arrived'; userId: string }
  | { type: 'user_updated'; userId: string; displayName: string }
  | { type: 'user_removed'; userId: string; reason: 'left' | 'timeout' }
  | { type: 'facilitator_assigned'; userId: string }
  | { type: 'facilitator_unassigned'; userId: string }
  | { type: 'user_estimating_assigned'; userId: string; isEstimating: boolean };

export type DomainEventType = DomainEvent['type'];
