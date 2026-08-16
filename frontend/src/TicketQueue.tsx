import { useState } from 'react';
import type {
  ClientAction,
  CurrentRoundDTO,
  EstimatedFieldTypeDTO,
  TicketDTO,
} from '@planning-poker/shared-types';

interface TicketQueueProps {
  tickets: TicketDTO[];
  estimatedFieldTypes: EstimatedFieldTypeDTO[];
  currentRound: CurrentRoundDTO | null;
  isFacilitator: boolean;
  send: (action: ClientAction) => void;
}

export function TicketQueue({
  tickets,
  estimatedFieldTypes,
  currentRound,
  isFacilitator,
  send,
}: TicketQueueProps) {
  const [newTicketTitle, setNewTicketTitle] = useState('');

  return (
    <div>
      <h2>Table</h2>
      {currentRound ? (
        <p>
          Staged: <strong>{currentRound.ticketTitle}</strong> — {currentRound.estimatedFieldName} (
          {currentRound.phase})
          {isFacilitator && (
            <>
              {' '}
              <button
                type="button"
                onClick={() => {
                  send({ action: 'removeRoundFromTable' });
                }}
              >
                Remove from Table
              </button>
            </>
          )}
        </p>
      ) : (
        <p>Nothing staged on the Table.</p>
      )}

      <h2>Ticket queue</h2>
      {isFacilitator && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (newTicketTitle.trim().length > 0) {
              send({ action: 'addTicket', title: newTicketTitle });
              setNewTicketTitle('');
            }
          }}
        >
          <label>
            New ticket{' '}
            <input
              value={newTicketTitle}
              onChange={(e) => {
                setNewTicketTitle(e.target.value);
              }}
              placeholder="PROJ-123 Fix login bug"
            />
          </label>
          <button type="submit">Add Ticket</button>
        </form>
      )}

      {tickets.length === 0 && <p>(no tickets queued yet)</p>}

      <ul>
        {tickets.map((ticket, index) => (
          <li key={ticket.ticketId}>
            <strong>{ticket.title}</strong>
            {isFacilitator && (
              <>
                {' '}
                <button
                  type="button"
                  disabled={index === 0}
                  onClick={() => {
                    send({ action: 'reorderTicket', ticketId: ticket.ticketId, direction: 'up' });
                  }}
                >
                  ↑
                </button>
                <button
                  type="button"
                  disabled={index === tickets.length - 1}
                  onClick={() => {
                    send({ action: 'reorderTicket', ticketId: ticket.ticketId, direction: 'down' });
                  }}
                >
                  ↓
                </button>
                <button
                  type="button"
                  onClick={() => {
                    send({ action: 'removeTicket', ticketId: ticket.ticketId });
                  }}
                >
                  Remove ticket
                </button>
              </>
            )}

            <ul>
              {ticket.assignments.map((assignment) => (
                <li key={assignment.assignmentId}>
                  {assignment.estimatedFieldName}
                  {isFacilitator && (
                    <>
                      {' '}
                      <button
                        type="button"
                        disabled={currentRound !== null}
                        onClick={() => {
                          send({
                            action: 'putRoundOnTable',
                            ticketId: ticket.ticketId,
                            assignmentId: assignment.assignmentId,
                          });
                        }}
                      >
                        Put on Table
                      </button>{' '}
                      <button
                        type="button"
                        onClick={() => {
                          send({
                            action: 'removeEstimatedField',
                            ticketId: ticket.ticketId,
                            assignmentId: assignment.assignmentId,
                          });
                        }}
                      >
                        Remove
                      </button>
                    </>
                  )}
                </li>
              ))}
            </ul>

            {isFacilitator && (
              <AddEstimatedFieldForm
                ticketId={ticket.ticketId}
                estimatedFieldTypes={estimatedFieldTypes.filter(
                  (fieldType) =>
                    !ticket.assignments.some(
                      (a) => a.estimatedFieldTypeId === fieldType.estimatedFieldTypeId,
                    ),
                )}
                send={send}
              />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function AddEstimatedFieldForm({
  ticketId,
  estimatedFieldTypes,
  send,
}: {
  ticketId: string;
  estimatedFieldTypes: EstimatedFieldTypeDTO[];
  send: (action: ClientAction) => void;
}) {
  const [selected, setSelected] = useState('');

  if (estimatedFieldTypes.length === 0) {
    return null;
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (selected) {
          send({ action: 'addEstimatedField', ticketId, estimatedFieldTypeId: selected });
          setSelected('');
        }
      }}
    >
      <select
        value={selected}
        onChange={(e) => {
          setSelected(e.target.value);
        }}
      >
        <option value="">Add Estimated Field…</option>
        {estimatedFieldTypes.map((fieldType) => (
          <option key={fieldType.estimatedFieldTypeId} value={fieldType.estimatedFieldTypeId}>
            {fieldType.name}
          </option>
        ))}
      </select>
      <button type="submit" disabled={!selected}>
        Add
      </button>
    </form>
  );
}
