import type { WorkoutExercise, WorkoutSet } from '../model/workout';
import { isCardDone, isDone } from './card-sets';
import { type Block, blocksOf, blockWith, roundAfter } from './superset';

// Whose turn it is in a workout (requirements 5.2, 5.6). The cards and their sets are in their order.

type TurnSet = Pick<WorkoutSet, 'id' | 'doneAt'>;
export type TurnCard = Pick<WorkoutExercise, 'id' | 'isWithPrevious'> & {
  readonly sets: readonly TurnSet[];
};
export type Turn = { readonly cardId: string; readonly setId: string };

/** The set done last, and of two done at one time the later in the order; null: none is done. */
const doneLast = (cards: readonly TurnCard[]): Turn | null =>
  cards
    .flatMap(({ id: cardId, sets }) =>
      sets.map(({ id: setId, doneAt }) => ({ cardId, setId, doneAt })),
    )
    .reduce<(Turn & { readonly doneAt: string }) | null>(
      (latest, { doneAt, ...step }) =>
        doneAt !== null && doneAt >= (latest?.doneAt ?? '') ? { ...step, doneAt } : latest,
      null,
    );

/**
 * The set a card opens at, and the one its turn is at. The exercise of the set done last goes on after that
 * set, and after its last one with one that was passed by; any other begins at its first set that is not
 * done. Null: all of them are done.
 */
export const openingSet = (cards: readonly TurnCard[], cardId: string): string | null => {
  const sets = cards.find(({ id }) => id === cardId)?.sets ?? [];
  const last = doneLast(cards)?.setId;
  // The place after it; the first one when it is a set of another exercise.
  const after = sets.findIndex(({ id }) => id === last) + 1;
  return [...sets.slice(after), ...sets.slice(0, after)].find((set) => !isDone(set))?.id ?? null;
};

/** The first of `asked`, in their order, that has a set to do. */
const firstTurn = (cards: readonly TurnCard[], asked: readonly TurnCard[]): Turn | null => {
  for (const { id: cardId } of asked) {
    const setId = openingSet(cards, cardId);
    if (setId !== null) return { cardId, setId };
  }
  return null;
};

/** A block as its turns come now: after the exercise done last in it, and in a new one from the first. */
const inTurn = (block: Block<TurnCard>): Block<TurnCard> => {
  const last = doneLast(block);
  return last === null ? block : roundAfter(block, last.cardId);
};

/** The blocks after one, and then those before it. */
const blocksAfter = (
  blocks: readonly Block<TurnCard>[],
  own: Block<TurnCard>,
): readonly Block<TurnCard>[] => {
  const at = blocks.indexOf(own);
  return [...blocks.slice(at + 1), ...blocks.slice(0, Math.max(at, 0))];
};

/** The turn after a set of the card was done: in its block, then in the blocks after it, then in those before it. */
export const nextTurn = (cards: readonly TurnCard[], cardId: string): Turn | null => {
  const blocks = blocksOf(cards);
  const own = blockWith(blocks, cardId);
  const others = blocksAfter(blocks, own);
  return firstTurn(cards, [...roundAfter(own, cardId), ...others.flatMap(inTurn)]);
};

/** Whose turn it is in the block of a card, as it opens (requirements 5.6); null: every set of it is done. */
export const turnInBlock = (cards: readonly TurnCard[], cardId: string): Turn | null =>
  firstTurn(cards, inTurn(blockWith(blocksOf(cards), cardId)));

/** Where a superset opens that was just made: at the first in its order that has a set to do. */
export const firstTurnInBlock = (cards: readonly TurnCard[], cardId: string): Turn | null =>
  firstTurn(cards, blockWith(blocksOf(cards), cardId));

/** Whose turn it is in a workout just opened: after the set done last, and in a new one the first. */
export const turnNow = (cards: readonly TurnCard[]): Turn | null => {
  const last = doneLast(cards);
  return last === null ? firstTurn(cards, cards) : nextTurn(cards, last.cardId);
};

/** The card such a workout opens at: the one whose turn it is, and with every set done the one done last. */
export const openingCard = (cards: readonly TurnCard[]): string | null =>
  (turnNow(cards) ?? doneLast(cards))?.cardId ?? null;

/**
 * Another exercise that is begun and not finished, to be reminded of before the open one is done. One of the
 * same superset waits for its turn and is none.
 */
export const begunCard = (cards: readonly TurnCard[], openCardId: string): string | null => {
  const own = blockWith(blocksOf(cards), openCardId);
  return (
    cards.find((card) => !own.includes(card) && card.sets.some(isDone) && !isCardDone(card.sets))
      ?.id ?? null
  );
};
