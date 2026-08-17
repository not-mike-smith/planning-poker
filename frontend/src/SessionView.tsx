import { useEffect, useRef, useState } from 'react';
import { getOrCreateUserId, getStoredDisplayName, setStoredDisplayName } from './lib/identity.js';
import { useSessionSocket } from './lib/useSessionSocket.js';
import { TicketQueue } from './TicketQueue.js';
import { RoundPanel, type NextUp } from './RoundPanel.js';
import { UserSidebar } from './UserSidebar.js';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export function SessionView({ sessionId }: { sessionId: string }) {
  const [userId] = useState(getOrCreateUserId);
  const { status, state, error, send, leave } = useSessionSocket(sessionId, userId);

  const me = state?.users.find((u) => u.userId === userId);
  const myDisplayName = me?.displayName;
  const autoRestoredRef = useRef(false);

  // A session's User record is deleted on Leave (by design), but the display name is who you
  // are, not a property of that one membership — restore it automatically rather than asking the
  // user to retype it every time they rejoin.
  useEffect(() => {
    if (myDisplayName === undefined) {
      return;
    }
    if (myDisplayName !== '') {
      autoRestoredRef.current = false;
      return;
    }
    if (autoRestoredRef.current) {
      return;
    }
    const stored = getStoredDisplayName();
    if (stored) {
      autoRestoredRef.current = true;
      send({ action: 'setDisplayName', displayName: stored });
    }
  }, [myDisplayName, send]);

  if (status === 'connecting' && !state) {
    return <p className="p-6 text-sm text-muted-foreground">Connecting…</p>;
  }

  if (!state) {
    return (
      <p className="p-6 text-sm text-muted-foreground">
        Could not load this session. Check the link and try again.
      </p>
    );
  }

  if (state.status === 'closed') {
    return (
      <p className="p-6 text-sm text-muted-foreground">
        This Poker Session has been closed by the Admin.
      </p>
    );
  }

  // The next Ticket×EstimatedField assignment the "Next Estimate" button would put on the Table —
  // the first ticket (queue order) that still has an unassigned-to-a-Round field.
  const nextUp: NextUp | null = (() => {
    for (const ticket of state.tickets) {
      const assignment = ticket.assignments[0];
      if (assignment) {
        return {
          ticketId: ticket.ticketId,
          assignmentId: assignment.assignmentId,
          ticketTitle: ticket.title,
          estimatedFieldName: assignment.estimatedFieldName,
        };
      }
    }
    return null;
  })();

  return (
    <div className="flex min-h-screen">
      <UserSidebar
        me={me}
        displayName={me?.displayName ?? ''}
        onSaveName={(name) => {
          send({ action: 'setDisplayName', displayName: name });
          setStoredDisplayName(name);
        }}
        onToggleEstimating={() => {
          if (me) {
            send({ action: 'setEstimating', isEstimating: !me.isEstimating });
          }
        }}
        onToggleFacilitator={() => {
          if (me) {
            send({ action: 'setFacilitator', isFacilitator: !me.isFacilitator });
          }
        }}
        onLeave={leave}
      />

      <div className="flex-1 p-6">
        <div className="mx-auto max-w-3xl space-y-4">
          <div className="flex items-center justify-between">
            <h1 className="text-lg font-semibold">Planning Poker</h1>
            <Badge variant={status === 'open' ? 'secondary' : 'outline'} className="capitalize">
              {status}
            </Badge>
          </div>

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          <Tabs defaultValue="table">
            <TabsList>
              <TabsTrigger value="table">On the Table</TabsTrigger>
              <TabsTrigger value="queue">Queue</TabsTrigger>
            </TabsList>
            <TabsContent value="table">
              <RoundPanel
                currentRound={state.currentRound}
                users={state.users}
                myUserId={userId}
                isFacilitator={me?.isFacilitator ?? false}
                isEstimating={me?.isEstimating ?? false}
                nextUp={nextUp}
                send={send}
              />
            </TabsContent>
            <TabsContent value="queue">
              <TicketQueue
                tickets={state.tickets}
                estimatedFieldTypes={state.estimatedFieldTypes}
                currentRound={state.currentRound}
                isFacilitator={me?.isFacilitator ?? false}
                send={send}
              />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
