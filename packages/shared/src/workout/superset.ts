import type { WorkoutExercise, WorkoutSet } from '../model/workout';
import { hasSetToDo, isDone } from './card-sets';
import { warmUpsOf, workingSetsOf } from './set-kinds';

// Supersets of a workout (requirements 5.6): which of its exercises are done in turns, and what follows from
// it. A card stores only that it goes with the one before it; everything else is counted here. The rules of an
// exercise that stands alone are those of a block of one.

type Marked = Pick<WorkoutExercise, 'isWithPrevious'>;
type WithId = { readonly id: string };
type WithSets = { readonly sets: readonly Pick<WorkoutSet, 'isDone' | 'isWarmUp'>[] };

/** The exercises done in turns, in the order of a round; one that stands alone is a block of its own. */
export type Block<C> = readonly C[];

/** The cards that stand in a workout, given in their order, as blocks. */
export const blocksOf = <C extends Marked>(cards: readonly C[]): readonly Block<C>[] => {
  const blocks: C[][] = [];
  for (const card of cards) {
    const last = blocks.at(-1);
    if (card.isWithPrevious && last !== undefined) last.push(card);
    else blocks.push([card]);
  }
  return blocks;
};

/**
 * The cards of the blocks in their order, each marked as blocksOf reads it: the first of a block goes with none, so one
 * that is left alone is no superset. A card that has its mark already is the same object.
 */
export const markedAsBlocks = <C extends Marked>(blocks: readonly Block<C>[]): readonly C[] =>
  blocks.flatMap((block) =>
    block.map((card, at) => {
      const isWithPrevious = at > 0;
      return card.isWithPrevious === isWithPrevious ? card : { ...card, isWithPrevious };
    }),
  );

/** The block a card is in; empty when it is not among them. */
export const blockWith = <C extends WithId>(blocks: readonly Block<C>[], id: string): Block<C> =>
  blocks.find((block) => block.some((card) => card.id === id)) ?? [];

/** One exercise is no superset. */
export const isSuperset = (block: Block<unknown>): boolean => block.length > 1;

/** The superset a card is in, itself too, in its order; empty when it stands alone. */
export const supersetWith = <C extends WithId>(
  blocks: readonly Block<C>[],
  id: string,
): Block<C> => {
  const block = blockWith(blocks, id);
  return isSuperset(block) ? block : [];
};

/** An exercise of a list that another one may be put in a superset with. */
type Partner<C> = {
  readonly row: C;
  /** Its place in the list. */
  readonly place: number;
  /** Its place in the superset it is in, for its letter; null: it stands alone. */
  readonly index: number | null;
};

/** The exercises of `rows`, given in their order, that the one of `id` may join: all but those of its own superset. */
export const partnersOf = <C extends Marked & WithId>(
  rows: readonly C[],
  id: string,
): readonly Partner<C>[] => {
  const blocks = blocksOf(rows);
  const own = blockWith(blocks, id);
  return rows.flatMap((row, place) => {
    if (own.length === 0 || own.includes(row)) return [];
    const at = supersetWith(blocks, row.id).indexOf(row);
    return [{ row, place, index: at < 0 ? null : at }];
  });
};

/** How many rounds there are in a block, by how many sets each of its exercises has: the most of them. */
export const roundsOf = (counts: readonly number[]): number => Math.max(0, ...counts);

/** How many rounds are left: the most working sets to do that an exercise of the block has. */
export const roundsLeft = (block: Block<WithSets>): number =>
  roundsOf(block.map(({ sets }) => workingSetsOf(sets).filter((set) => !isDone(set)).length));

/** The block from the exercise after `id` on, and round to that one again. */
export const roundAfter = <C extends WithId>(block: Block<C>, id: string): Block<C> => {
  const next = block.findIndex((card) => card.id === id) + 1;
  return [...block.slice(next), ...block.slice(0, next)];
};

/** Whether a round is over once a working set of the exercise was done: none after it in the block has one to do. */
export const isRoundOver = (block: Block<WithId & WithSets>, id: string): boolean => {
  const at = block.findIndex((card) => card.id === id);
  return !block.slice(at + 1).some(({ sets }) => hasSetToDo(sets));
};

/**
 * Whether a rest follows a warm-up of the exercise that was done, which the sets say already: always but on the way to
 * the warm-up of an exercise after it in the block (requirements «5.2а»).
 */
export const isRestAfterWarmUp = (block: Block<WithId & WithSets>, id: string): boolean => {
  const at = block.findIndex((card) => card.id === id);
  const isToWarmUp = ({ sets }: WithSets): boolean => hasSetToDo(warmUpsOf(sets));
  const own = block[at];
  return (own !== undefined && isToWarmUp(own)) || block.findIndex(isToWarmUp) <= at;
};

/** Whether the rest after a set of the block is «Отдых после круга»; after a warm-up it is of its own exercise. */
export const isRestOfRound = (
  block: Block<unknown>,
  { isWarmUp }: Pick<WorkoutSet, 'isWarmUp'>,
): boolean => isSuperset(block) && !isWarmUp;
