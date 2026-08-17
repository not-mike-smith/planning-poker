import { useEffect, useRef, useState } from 'react';
import type { ClientAction, CurrentRoundDTO, UserDTO } from '@planning-poker/shared-types';
import { Check, Star, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';

export interface NextUp {
  ticketId: string;
  assignmentId: string;
  ticketTitle: string;
  estimatedFieldName: string;
}

interface RoundPanelProps {
  currentRound: CurrentRoundDTO | null;
  users: UserDTO[];
  myUserId: string;
  isFacilitator: boolean;
  isEstimating: boolean;
  nextUp: NextUp | null;
  send: (action: ClientAction) => void;
}

// Re-clicking your own selected Card withdraws it — this guards against a rapid double-fire
// (e.g. a trackpad double-tap) sending post-then-immediately-unpost.
const CARD_CLICK_DEBOUNCE_MS = 400;

// Reserves a fixed-width first column for the Facilitator star so a row without one still lines
// its name up with a row that has one, rather than the name shifting left/right per row.
const PARTICIPANT_ROW = 'grid grid-cols-[1.25rem_1fr_auto] items-center gap-2 text-sm';

export function RoundPanel({
  currentRound,
  users,
  myUserId,
  isFacilitator,
  isEstimating,
  nextUp,
  send,
}: RoundPanelProps) {
  // The server never sends card values pre-reveal (see backend/src/lib/redact.ts) — this tracks
  // what *this* client just clicked, purely so the picker can highlight it before the reveal.
  const [myLocalCardId, setMyLocalCardId] = useState<string | null>(null);
  const lastCardClickAtRef = useRef(0);

  useEffect(() => {
    setMyLocalCardId(null);
  }, [currentRound?.roundId, currentRound?.phase]);

  const facilitatorId = users.find((u) => u.isFacilitator)?.userId;
  const estimators = users.filter((u) => u.isEstimating);
  const spectators = users.filter((u) => !u.isEstimating);
  const myRequestedRepoint = currentRound?.repointRequestedBy.includes(myUserId) ?? false;

  function selectionFor(userId: string) {
    return currentRound?.selections.find((s) => s.userId === userId);
  }

  function handleCardClick(cardId: string) {
    const now = Date.now();
    if (now - lastCardClickAtRef.current < CARD_CLICK_DEBOUNCE_MS) {
      return;
    }
    lastCardClickAtRef.current = now;
    if (cardId === myLocalCardId) {
      setMyLocalCardId(null);
      send({ action: 'unpostCard' });
    } else {
      setMyLocalCardId(cardId);
      send({ action: 'postCard', cardId });
    }
  }

  function handleReButtonClick() {
    send({ action: currentRound?.phase === 'active' ? 'closeRound' : 'activateRound' });
  }

  const reButtonLabel = currentRound?.phase === 'active' ? 'Reveal' : 'Reset';

  return (
    <Card>
      <CardContent className="space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            {currentRound ? (
              <>
                <p className="font-medium">{currentRound.ticketTitle}</p>
                <p className="text-sm text-muted-foreground">{currentRound.estimatedFieldName}</p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">Nothing on the Table yet.</p>
            )}
          </div>
          {/* Facilitator-only, but always rendered so the header's size doesn't shift by role. */}
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            aria-label="Remove round from Table"
            className={cn(!isFacilitator || !currentRound ? 'invisible' : undefined)}
            onClick={() => {
              send({ action: 'removeRoundFromTable' });
            }}
          >
            <X />
          </Button>
        </div>

        {currentRound && (
          <>
            <div className="space-y-1.5">
              {estimators.map((u) => {
                const selection = selectionFor(u.userId);
                const revealed = currentRound.phase === 'closed' && selection?.description != null;
                return (
                  <div key={u.userId} className={PARTICIPANT_ROW}>
                    {u.userId === facilitatorId ? (
                      <Star className="size-3.5 shrink-0 fill-primary text-primary" />
                    ) : (
                      <Star className="size-3.5 shrink-0 fill-transparent text-transparent" />
                    )}
                    <span>{u.displayName || '(no name yet)'}</span>
                    {revealed ? (
                      <Badge variant="secondary">{selection.value}</Badge>
                    ) : selection?.hasPosted ? (
                      <Check
                        role="img"
                        className="size-4 shrink-0 justify-self-end text-primary"
                        aria-label="posted"
                      />
                    ) : (
                      <X
                        role="img"
                        className="size-4 shrink-0 justify-self-end text-muted-foreground"
                        aria-label="waiting"
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {spectators.length > 0 && (
              <>
                <Separator />
                <div className="space-y-1.5">
                  {spectators.map((u) => (
                    <div key={u.userId} className={cn(PARTICIPANT_ROW, 'text-muted-foreground')}>
                      {u.userId === facilitatorId ? (
                        <Star className="size-3.5 shrink-0 fill-primary text-primary" />
                      ) : (
                        <Star className="size-3.5 shrink-0 fill-transparent text-transparent" />
                      )}
                      <span>
                        {u.displayName || '(no name yet)'}
                        {u.userId === myUserId && <span> (you)</span>}
                      </span>
                      <span />
                    </div>
                  ))}
                </div>
              </>
            )}

            {isEstimating && currentRound.phase === 'active' && (
              <div className="flex flex-wrap items-center gap-2">
                {currentRound.cardPool.map((card) => (
                  <Tooltip key={card.cardId}>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        size="lg"
                        variant={card.cardId === myLocalCardId ? 'default' : 'outline'}
                        onClick={() => {
                          handleCardClick(card.cardId);
                        }}
                      >
                        {card.value}
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>{card.description}</TooltipContent>
                  </Tooltip>
                ))}
              </div>
            )}

            {isEstimating && currentRound.phase === 'closed' && (
              <Button
                type="button"
                size="sm"
                variant={myRequestedRepoint ? 'secondary' : 'outline'}
                onClick={() => {
                  send({
                    action: myRequestedRepoint ? 'withdrawRepointRequest' : 'requestRepoint',
                  });
                }}
              >
                {myRequestedRepoint ? 'Withdraw repoint request' : 'Request repoint'}
              </Button>
            )}

            {currentRound.repointRequestedBy.length > 0 && (
              <p className="text-sm text-muted-foreground">
                Repoint requested by:{' '}
                {currentRound.repointRequestedBy
                  .map(
                    (userId) =>
                      users.find((u) => u.userId === userId)?.displayName || '(no name yet)',
                  )
                  .join(', ')}
              </p>
            )}

            {currentRound.phase === 'closed' ? (
              currentRound.results && (
                <div className="rounded-lg bg-muted p-3 text-sm">
                  <p>
                    Mean <strong>{(currentRound.results.mean || 0).toFixed(2)}</strong>
                  </p>
                  <p>
                    Median <strong>{currentRound.results.median}</strong>
                  </p>
                  <p>
                    Mode <strong>{currentRound.results.modes.join(', ') || '—'}</strong>
                  </p>
                  <p className="text-muted-foreground">{currentRound.results.postedCount} posted</p>
                </div>
              )
            ) : (
              <Skeleton className="h-14 w-full" />
            )}
          </>
        )}

        <Separator />

        {/* Facilitator-only controls, colocated. Always rendered (invisible otherwise) so the
            tab's layout doesn't shift depending on the viewer's role. */}
        <div className={cn('space-y-2', !isFacilitator && 'invisible')}>
          {currentRound && (
            <Button type="button" size="sm" onClick={handleReButtonClick}>
              {reButtonLabel}
            </Button>
          )}
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              disabled={!nextUp || currentRound !== null}
              onClick={() => {
                if (nextUp) {
                  send({
                    action: 'putRoundOnTable',
                    ticketId: nextUp.ticketId,
                    assignmentId: nextUp.assignmentId,
                  });
                }
              }}
            >
              Next Estimate
            </Button>
            <span className="text-sm text-muted-foreground">
              {nextUp ? `${nextUp.ticketTitle} : ${nextUp.estimatedFieldName}` : '(queue is empty)'}
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
