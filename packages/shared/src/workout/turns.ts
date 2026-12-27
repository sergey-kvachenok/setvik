import type { WorkoutExercise, WorkoutSet } from '../model/workout';
import { isCardDone, isDone } from './card-sets';
import { type Block, blocksOf, blockWith, roundAfter } from './superset';

// Whose turn it is in a workout (requirements 5.2, 5.6). The cards and their sets are in their order.

type DoneSet = Pick<WorkoutSet, 'id' | 'doneAt'>;
/** A card, as the order in which its sets were done is asked of it. */
type DoneCard = { readonly id: string; readonly sets: readonly DoneSet[] };
type CardOfWorkout = Pick<WorkoutExercise, 'id' | 'isWithPrevious'>;
export type TurnCard = CardOfWorkout & {
  readonly sets: readonly (DoneSet & {
    /** A rest began with its «Готово». One does only once a round is over (isRoundOver). */
    readonly hadRestAfter: boolean;
  })[];
};
export type Turn = { readonly cardId: string; readonly setId: string };

/** What the phone has of the rests of a workout. */
export type KnownRests = {
  /** The sets that the rest that runs follows, and the one that waits to be recorded. */
  readonly restSetIds: readonly string[];
  /** The sets of the whole workout, of the exercises taken out of it too. */
  readonly sets: readonly Pick<WorkoutSet, 'id' | 'doneAt' | 'restBeforeSec'>[];
};

/** The sets that a rest followed: it runs, waits, or was recorded with the set done next. */
const restedAfter = ({ restSetIds, sets }: KnownRests): ReadonlySet<string> => {
  const done = sets
    .flatMap(({ doneAt, ...set }) => (doneAt === null ? [] : [{ ...set, doneAt }]))
    .sort((a, b) => (a.doneAt < b.doneAt ? -1 : a.doneAt > b.doneAt ? 1 : 0));
  const recorded = done.flatMap(({ id }, at) =>
    (done[at + 1]?.restBeforeSec ?? null) === null ? [] : [id],
  );
  return new Set([...restSetIds, ...recorded]);
};

/** The cards of a workout as their turns are counted. */
export const turnCardsOf = (
  cards: readonly (CardOfWorkout & DoneCard)[],
  rests: KnownRests,
): readonly TurnCard[] => {
  const rested = restedAfter(rests);
  return cards.map(({ id, isWithPrevious, sets }) => ({
    id,
    isWithPrevious,
    sets: sets.map((set) => ({
      id: set.id,
      doneAt: set.doneAt,
      hadRestAfter: rested.has(set.id),
    })),
  }));
};

/** The set done last, and of two done at one time the later in the order; null: none is done. */
const doneLast = (cards: readonly DoneCard[]): Turn | null =>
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
export const openingSet = (cards: readonly DoneCard[], cardId: string): string | null => {
  const sets = cards.find(({ id }) => id === cardId)?.sets ?? [];
  const last = doneLast(cards)?.setId;
  // The place after it; the first one when it is a set of another exercise.
  const after = sets.findIndex(({ id }) => id === last) + 1;
  return [...sets.slice(after), ...sets.slice(0, after)].find((set) => !isDone(set))?.id ?? null;
};

/** The first of `asked`, in their order, that has a set to do. */
const firstTurn = (cards: readonly DoneCard[], asked: readonly DoneCard[]): Turn | null => {
  for (const { id: cardId } of asked) {
    const setId = openingSet(cards, cardId);
    if (setId !== null) return { cardId, setId };
  }
  return null;
};

/**
 * A block as its turns come after a set of the card, the one done last in it: on in the round, and from its first
 * exercise once the round is over. A rest that followed the set says that it is, also of a set that was done
 * before the block was a superset (requirements 5.6 «Одно упражнение уже начато»).
 */
const turnsAfter = (block: Block<TurnCard>, cardId: string): Block<TurnCard> => {
  const card = block.find(({ id }) => id === cardId);
  const last = card && doneLast([card]);
  const hadRest = card?.sets.some(({ id, hadRestAfter }) => id === last?.setId && hadRestAfter);
  return hadRest === true ? block : roundAfter(block, cardId);
};

/** A block as its turns come now: after the set done last in it, and in a new one from the first. */
const inTurn = (block: Block<TurnCard>): Block<TurnCard> => {
  const last = doneLast(block);
  return last === null ? block : turnsAfter(block, last.cardId);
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
  return firstTurn(cards, [...turnsAfter(own, cardId), ...others.flatMap(inTurn)]);
};

/** Whose turn it is in the block of a card, as it opens (requirements 5.6); null: every set of it is done. */
export const turnInBlock = (cards: readonly TurnCard[], cardId: string): Turn | null =>
  firstTurn(cards, inTurn(blockWith(blocksOf(cards), cardId)));

/**
 * Where a superset opens that was just made: at the first in its order that has a set to do. It is where
 * turnInBlock has it too, but after a set without a rest, which says nothing of a round.
 */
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
