import type { DomainEvent } from '@planning-poker/shared-types';
import * as roundRepo from './roundRepo.js';
import {
  addRepointRequest,
  withdrawRepointRequest as withdrawRepointRequestFromRound,
} from './roundLogic.js';
import { computeRoundResults } from './roundResults.js';
import { InvalidActionError } from './errors.js';
import type { RoundRecord } from './records.js';

async function getRoundOnTable(sessionId: string): Promise<RoundRecord> {
  const table = await roundRepo.getTable(sessionId);
  if (!table.currentRoundId) {
    throw new InvalidActionError('no Round is on the Table');
  }
  const round = await roundRepo.getRound(sessionId, table.currentRoundId);
  if (!round) {
    throw new InvalidActionError('the Round on the Table no longer exists');
  }
  return round;
}

export async function activateRound(sessionId: string): Promise<{ event: DomainEvent }> {
  const round = await getRoundOnTable(sessionId);
  await roundRepo.activateRound(sessionId, round.roundId);
  return { event: { type: 'round_activated', roundId: round.roundId } };
}

export async function closeRound(sessionId: string): Promise<{ events: DomainEvent[] }> {
  const round = await getRoundOnTable(sessionId);
  const results = computeRoundResults(Object.values(round.selections).map((s) => s.value));
  await roundRepo.closeRoundRecord(sessionId, round.roundId, results);
  return {
    events: [
      { type: 'round_closed', roundId: round.roundId },
      {
        type: 'round_results_put',
        roundId: round.roundId,
        mean: results.mean,
        median: results.median,
        modes: results.modes,
      },
    ],
  };
}

export async function postCard(
  sessionId: string,
  userId: string,
  cardId: string,
): Promise<{ event: DomainEvent }> {
  const round = await getRoundOnTable(sessionId);
  const card = round.cardPool.find((c) => c.cardId === cardId);
  if (!card) {
    throw new InvalidActionError("no such Card in this Round's Card Pool");
  }
  await roundRepo.postCardSelection(sessionId, round.roundId, userId, {
    cardId: card.cardId,
    value: card.value,
    description: card.description,
  });
  return { event: { type: 'card_posted', roundId: round.roundId, userId, cardId } };
}

export async function unpostCard(
  sessionId: string,
  userId: string,
): Promise<{ event: DomainEvent }> {
  const round = await getRoundOnTable(sessionId);
  await roundRepo.removeCardSelection(sessionId, round.roundId, userId);
  return { event: { type: 'card_unposted', roundId: round.roundId, userId } };
}

export async function requestRepoint(
  sessionId: string,
  userId: string,
): Promise<{ event: DomainEvent }> {
  const round = await getRoundOnTable(sessionId);
  const repointRequestedBy = addRepointRequest(round, userId);
  await roundRepo.putRound(sessionId, { ...round, repointRequestedBy });
  return { event: { type: 'repoint_request_posted', roundId: round.roundId, userId } };
}

export async function withdrawRepointRequest(
  sessionId: string,
  userId: string,
): Promise<{ event: DomainEvent }> {
  const round = await getRoundOnTable(sessionId);
  const repointRequestedBy = withdrawRepointRequestFromRound(round, userId);
  await roundRepo.putRound(sessionId, { ...round, repointRequestedBy });
  return { event: { type: 'repoint_request_withdrawn', roundId: round.roundId, userId } };
}
