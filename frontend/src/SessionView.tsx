import { useEffect, useRef, useState } from 'react';
import { getOrCreateUserId, getStoredDisplayName, setStoredDisplayName } from './lib/identity.js';
import { useSessionSocket } from './lib/useSessionSocket.js';
import { TicketQueue } from './TicketQueue.js';
import { RoundPanel } from './RoundPanel.js';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function SessionView({ sessionId }: { sessionId: string }) {
  const [userId] = useState(getOrCreateUserId);
  const { status, state, error, send, leave } = useSessionSocket(sessionId, userId);
  const [displayNameDraft, setDisplayNameDraft] = useState<string | null>(null);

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

  const nameValue = displayNameDraft ?? me?.displayName ?? '';

  return (
    <div className="mx-auto max-w-2xl space-y-4 p-6">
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

      <Card>
        <CardContent className="space-y-3">
          <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (nameValue.trim().length > 0) {
                send({ action: 'setDisplayName', displayName: nameValue });
                setStoredDisplayName(nameValue);
                setDisplayNameDraft(null);
              }
            }}
          >
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="display-name">Your name</Label>
              <Input
                id="display-name"
                value={nameValue}
                onChange={(e) => {
                  setDisplayNameDraft(e.target.value);
                }}
              />
            </div>
            <Button type="submit">Save</Button>
          </form>

          {me && (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  send({ action: 'setEstimating', isEstimating: !me.isEstimating });
                }}
              >
                {me.isEstimating ? 'Switch to Spectator' : 'Switch to Estimator'}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  send({ action: 'setFacilitator', isFacilitator: !me.isFacilitator });
                }}
              >
                {me.isFacilitator ? 'Step down as Facilitator' : 'Become Facilitator'}
              </Button>
              <Button type="button" variant="destructive" size="sm" onClick={leave}>
                Leave session
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Who&apos;s here</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-1.5">
            {state.users.map((u) => (
              <li key={u.userId} className="flex items-center gap-2 text-sm">
                <span>{u.displayName || '(no name yet)'}</span>
                {u.userId === userId && <span className="text-muted-foreground">(you)</span>}
                <Badge variant={u.isEstimating ? 'secondary' : 'outline'}>
                  {u.isEstimating ? 'Estimator' : 'Spectator'}
                </Badge>
                {u.isFacilitator && <Badge>Facilitator</Badge>}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <RoundPanel
        currentRound={state.currentRound}
        users={state.users}
        myUserId={userId}
        isFacilitator={me?.isFacilitator ?? false}
        isEstimating={me?.isEstimating ?? false}
        send={send}
      />

      <TicketQueue
        tickets={state.tickets}
        estimatedFieldTypes={state.estimatedFieldTypes}
        currentRound={state.currentRound}
        isFacilitator={me?.isFacilitator ?? false}
        send={send}
      />
    </div>
  );
}
