import { useEffect, useState } from 'react';
import type { ClientAction, CurrentRoundDTO, UserDTO } from '@planning-poker/shared-types';

interface RoundPanelProps {
  currentRound: CurrentRoundDTO | null;
  users: UserDTO[];
  myUserId: string;
  isFacilitator: boolean;
  isEstimating: boolean;
  send: (action: ClientAction) => void;
}

function displayNameFor(users: UserDTO[], userId: string): string {
  return users.find((u) => u.userId === userId)?.displayName || '(no name yet)';
}

export function RoundPanel({
  currentRound,
  users,
  myUserId,
  isFacilitator,
  isEstimating,
  send,
}: RoundPanelProps) {
  // The server never sends card values pre-reveal (see backend/src/lib/redact.ts) — this tracks
  // what *this* client just clicked, purely so the picker can highlight it before the reveal.
  const [myLocalCardId, setMyLocalCardId] = useState<string | null>(null);

  useEffect(() => {
    setMyLocalCardId(null);
  }, [currentRound?.roundId, currentRound?.phase]);

  if (!currentRound) {
    return (
      <div>
        <h2>Table</h2>
        <p>Nothing staged on the Table.</p>
      </div>
    );
  }

  const myRequestedRepoint = currentRound.repointRequestedBy.includes(myUserId);

  return (
    <div>
      <h2>Table</h2>
      <p>
        <strong>{currentRound.ticketTitle}</strong> — {currentRound.estimatedFieldName} (
        {currentRound.phase})
      </p>

      {isFacilitator && (
        <p>
          {currentRound.phase !== 'active' && (
            <button
              type="button"
              onClick={() => {
                send({ action: 'activateRound' });
              }}
            >
              Activate
            </button>
          )}
          {currentRound.phase === 'active' && (
            <button
              type="button"
              onClick={() => {
                send({ action: 'closeRound' });
              }}
            >
              Close (reveal)
            </button>
          )}{' '}
          <button
            type="button"
            onClick={() => {
              send({ action: 'removeRoundFromTable' });
            }}
          >
            Remove from Table
          </button>
        </p>
      )}

      {isEstimating && currentRound.phase === 'active' && (
        <p>
          {currentRound.cardPool.map((card) => (
            <button
              key={card.cardId}
              type="button"
              disabled={card.cardId === myLocalCardId}
              onClick={() => {
                setMyLocalCardId(card.cardId);
                send({ action: 'postCard', cardId: card.cardId });
              }}
            >
              {card.description} ({card.value})
            </button>
          ))}
          {myLocalCardId && (
            <button
              type="button"
              onClick={() => {
                setMyLocalCardId(null);
                send({ action: 'unpostCard' });
              }}
            >
              Withdraw selection
            </button>
          )}
        </p>
      )}

      {isEstimating && currentRound.phase === 'closed' && (
        <p>
          <button
            type="button"
            onClick={() => {
              send({ action: myRequestedRepoint ? 'withdrawRepointRequest' : 'requestRepoint' });
            }}
          >
            {myRequestedRepoint ? 'Withdraw repoint request' : 'Request repoint'}
          </button>
        </p>
      )}

      <ul>
        {currentRound.selections.map((selection) => (
          <li key={selection.userId}>
            {displayNameFor(users, selection.userId)}
            {selection.userId === myUserId ? ' (you)' : ''} —{' '}
            {selection.hasPosted
              ? selection.description !== null
                ? `${selection.description} (${selection.value})`
                : 'posted'
              : 'waiting…'}
          </li>
        ))}
      </ul>

      {currentRound.phase === 'closed' && currentRound.results && (
        <p>
          Results — mean: {currentRound.results.mean}, median: {currentRound.results.median}, mode:{' '}
          {currentRound.results.modes.join(', ') || '(none)'} ({currentRound.results.postedCount}{' '}
          posted)
        </p>
      )}

      {currentRound.repointRequestedBy.length > 0 && (
        <p>
          Repoint requested by:{' '}
          {currentRound.repointRequestedBy
            .map((userId) => displayNameFor(users, userId))
            .join(', ')}
        </p>
      )}
    </div>
  );
}
