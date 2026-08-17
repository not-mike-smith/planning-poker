import { useState } from 'react';
import type {
  ClientAction,
  CurrentRoundDTO,
  EstimatedFieldTypeDTO,
  TicketDTO,
} from '@planning-poker/shared-types';
import { ChevronDown, ChevronUp, Plus, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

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
    <Card>
      <CardHeader>
        <CardTitle>Ticket queue</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {isFacilitator && (
          <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (newTicketTitle.trim().length > 0) {
                send({ action: 'addTicket', title: newTicketTitle });
                setNewTicketTitle('');
              }
            }}
          >
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="new-ticket-title">New ticket</Label>
              <Input
                id="new-ticket-title"
                value={newTicketTitle}
                onChange={(e) => {
                  setNewTicketTitle(e.target.value);
                }}
                placeholder="PROJ-123 Fix login bug"
              />
            </div>
            <Button type="submit" size="sm">
              <Plus /> Add Ticket
            </Button>
          </form>
        )}

        {tickets.length === 0 && (
          <p className="text-sm text-muted-foreground">(no tickets queued yet)</p>
        )}

        <ul className="space-y-3">
          {tickets.map((ticket, index) => (
            <li key={ticket.ticketId} className="space-y-2 rounded-lg border border-border p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">{ticket.title}</span>
                {isFacilitator && (
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      aria-label="Move ticket up"
                      disabled={index === 0}
                      onClick={() => {
                        send({
                          action: 'reorderTicket',
                          ticketId: ticket.ticketId,
                          direction: 'up',
                        });
                      }}
                    >
                      <ChevronUp />
                    </Button>
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      aria-label="Move ticket down"
                      disabled={index === tickets.length - 1}
                      onClick={() => {
                        send({
                          action: 'reorderTicket',
                          ticketId: ticket.ticketId,
                          direction: 'down',
                        });
                      }}
                    >
                      <ChevronDown />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      onClick={() => {
                        send({ action: 'removeTicket', ticketId: ticket.ticketId });
                      }}
                    >
                      Remove ticket
                    </Button>
                  </div>
                )}
              </div>

              {ticket.assignments.length > 0 && (
                <ul className="flex flex-wrap items-center gap-2">
                  {ticket.assignments.map((assignment) => (
                    <li key={assignment.assignmentId} className="flex items-center gap-1.5">
                      <Badge variant="outline">{assignment.estimatedFieldName}</Badge>
                      {isFacilitator && (
                        <>
                          <Button
                            type="button"
                            size="sm"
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
                          </Button>
                          <Button
                            type="button"
                            size="icon-sm"
                            variant="ghost"
                            aria-label={`Remove ${assignment.estimatedFieldName} from ticket`}
                            onClick={() => {
                              send({
                                action: 'removeEstimatedField',
                                ticketId: ticket.ticketId,
                                assignmentId: assignment.assignmentId,
                              });
                            }}
                          >
                            <X />
                          </Button>
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              )}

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
      </CardContent>
    </Card>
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
      className="flex items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (selected) {
          send({ action: 'addEstimatedField', ticketId, estimatedFieldTypeId: selected });
          setSelected('');
        }
      }}
    >
      <Select value={selected} onValueChange={setSelected}>
        <SelectTrigger size="sm" className="w-56">
          <SelectValue placeholder="Add Estimated Field…" />
        </SelectTrigger>
        <SelectContent>
          {estimatedFieldTypes.map((fieldType) => (
            <SelectItem key={fieldType.estimatedFieldTypeId} value={fieldType.estimatedFieldTypeId}>
              {fieldType.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button type="submit" size="sm" disabled={!selected}>
        Add
      </Button>
    </form>
  );
}
