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
  | { type: 'user_estimating_assigned'; userId: string; isEstimating: boolean }
  | { type: 'ticket_put'; ticketId: string; title: string }
  | { type: 'ticket_deleted'; ticketId: string }
  | { type: 'ticket_order_changed'; ticketId: string; direction: 'up' | 'down' }
  | {
      type: 'estimated_field_put';
      ticketId: string;
      assignmentId: string;
      estimatedFieldTypeId: string;
    }
  | { type: 'estimated_field_deleted'; ticketId: string; assignmentId: string }
  | { type: 'round_dequeued'; ticketId: string; assignmentId: string }
  | { type: 'round_put_on_table'; roundId: string; ticketId: string; estimatedFieldTypeId: string }
  | { type: 'round_removed_from_table'; roundId: string }
  | { type: 'round_activated'; roundId: string }
  | { type: 'round_closed'; roundId: string }
  | { type: 'card_posted'; roundId: string; userId: string; cardId: string }
  | { type: 'card_unposted'; roundId: string; userId: string }
  | { type: 'repoint_request_posted'; roundId: string; userId: string }
  | { type: 'repoint_request_withdrawn'; roundId: string; userId: string }
  | {
      type: 'round_results_put';
      roundId: string;
      mean: number;
      median: number;
      modes: number[];
    };

export type DomainEventType = DomainEvent['type'];
