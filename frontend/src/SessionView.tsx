import { useEffect, useRef, useState } from 'react';
import { getOrCreateUserId, getStoredDisplayName, setStoredDisplayName } from './lib/identity.js';
import { useSessionSocket } from './lib/useSessionSocket.js';
import { TicketQueue } from './TicketQueue.js';
import { RoundPanel } from './RoundPanel.js';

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
    return <p>Connecting…</p>;
  }

  if (!state) {
    return <p>Could not load this session. Check the link and try again.</p>;
  }

  if (state.status === 'closed') {
    return <p>This Poker Session has been closed by the Admin.</p>;
  }

  const nameValue = displayNameDraft ?? me?.displayName ?? '';

  return (
    <div>
      <p>Connection: {status}</p>
      {error && <p role="alert">{error}</p>}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (nameValue.trim().length > 0) {
            send({ action: 'setDisplayName', displayName: nameValue });
            setStoredDisplayName(nameValue);
            setDisplayNameDraft(null);
          }
        }}
      >
        <label>
          Your name{' '}
          <input
            value={nameValue}
            onChange={(e) => {
              setDisplayNameDraft(e.target.value);
            }}
          />
        </label>
        <button type="submit">Save</button>
      </form>

      {me && (
        <p>
          <button
            type="button"
            onClick={() => {
              send({ action: 'setEstimating', isEstimating: !me.isEstimating });
            }}
          >
            {me.isEstimating ? 'Switch to Spectator' : 'Switch to Estimator'}
          </button>{' '}
          <button
            type="button"
            onClick={() => {
              send({ action: 'setFacilitator', isFacilitator: !me.isFacilitator });
            }}
          >
            {me.isFacilitator ? 'Step down as Facilitator' : 'Become Facilitator'}
          </button>{' '}
          <button type="button" onClick={leave}>
            Leave session
          </button>
        </p>
      )}

      <h2>Who's here</h2>
      <ul>
        {state.users.map((u) => (
          <li key={u.userId}>
            {u.displayName || '(no name yet)'} — {u.isEstimating ? 'Estimator' : 'Spectator'}
            {u.isFacilitator ? ', Facilitator' : ''}
            {u.userId === userId ? ' (you)' : ''}
          </li>
        ))}
      </ul>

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
