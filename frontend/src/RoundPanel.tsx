import { useEffect, useState } from 'react';
import type { ClientAction, CurrentRoundDTO, UserDTO } from '@planning-poker/shared-types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';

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
      <Card>
        <CardHeader>
          <CardTitle>Table</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">Nothing staged on the Table.</p>
        </CardContent>
      </Card>
    );
  }

  const myRequestedRepoint = currentRound.repointRequestedBy.includes(myUserId);
  const phaseVariant =
    currentRound.phase === 'active'
      ? 'default'
      : currentRound.phase === 'closed'
        ? 'secondary'
        : 'outline';

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Table
          <Badge variant={phaseVariant} className="capitalize">
            {currentRound.phase}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <p className="font-medium">{currentRound.ticketTitle}</p>
          <p className="text-sm text-muted-foreground">{currentRound.estimatedFieldName}</p>
        </div>

        {isFacilitator && (
          <div className="flex flex-wrap gap-2">
            {currentRound.phase !== 'active' && (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  send({ action: 'activateRound' });
                }}
              >
                Activate
              </Button>
            )}
            {currentRound.phase === 'active' && (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  send({ action: 'closeRound' });
                }}
              >
                Close (reveal)
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                send({ action: 'removeRoundFromTable' });
              }}
            >
              Remove from Table
            </Button>
          </div>
        )}

        {isEstimating && currentRound.phase === 'active' && (
          <div className="flex flex-wrap items-center gap-2">
            {currentRound.cardPool.map((card) => (
              <Button
                key={card.cardId}
                type="button"
                size="sm"
                variant={card.cardId === myLocalCardId ? 'default' : 'outline'}
                disabled={card.cardId === myLocalCardId}
                onClick={() => {
                  setMyLocalCardId(card.cardId);
                  send({ action: 'postCard', cardId: card.cardId });
                }}
              >
                {card.description} ({card.value})
              </Button>
            ))}
            {myLocalCardId && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  setMyLocalCardId(null);
                  send({ action: 'unpostCard' });
                }}
              >
                Withdraw selection
              </Button>
            )}
          </div>
        )}

        {isEstimating && currentRound.phase === 'closed' && (
          <Button
            type="button"
            size="sm"
            variant={myRequestedRepoint ? 'secondary' : 'outline'}
            onClick={() => {
              send({ action: myRequestedRepoint ? 'withdrawRepointRequest' : 'requestRepoint' });
            }}
          >
            {myRequestedRepoint ? 'Withdraw repoint request' : 'Request repoint'}
          </Button>
        )}

        <Separator />

        <ul className="space-y-1.5">
          {currentRound.selections.map((selection) => (
            <li key={selection.userId} className="flex items-center justify-between gap-2 text-sm">
              <span>
                {displayNameFor(users, selection.userId)}
                {selection.userId === myUserId ? ' (you)' : ''}
              </span>
              {selection.hasPosted ? (
                selection.description !== null ? (
                  <Badge variant="secondary">
                    {selection.description} ({selection.value})
                  </Badge>
                ) : (
                  <Badge variant="outline">posted</Badge>
                )
              ) : (
                <span className="text-muted-foreground">waiting…</span>
              )}
            </li>
          ))}
        </ul>

        {currentRound.phase === 'closed' && currentRound.results && (
          <div className="rounded-lg bg-muted p-3 text-sm">
            <p>
              Mean <strong>{currentRound.results.mean}</strong> · Median{' '}
              <strong>{currentRound.results.median}</strong> · Mode{' '}
              <strong>{currentRound.results.modes.join(', ') || '—'}</strong>
            </p>
            <p className="text-muted-foreground">{currentRound.results.postedCount} posted</p>
          </div>
        )}

        {currentRound.repointRequestedBy.length > 0 && (
          <p className="text-sm text-muted-foreground">
            Repoint requested by:{' '}
            {currentRound.repointRequestedBy
              .map((userId) => displayNameFor(users, userId))
              .join(', ')}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
