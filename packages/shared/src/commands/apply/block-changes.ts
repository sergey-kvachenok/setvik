import { TABLE_NAME } from '../../model/row-change-tables';
import type { StandingCard, WorkoutExercise } from '../../model/workout';
import { type Block, blocksOf, blockWith, isSuperset } from '../../workout/superset';
import { standingIn } from './cards-of-workout';
import type { ReadModel } from './read-model';
import type { RowChange } from './row-change';
import { upsertRow } from './row-change-builders';

// The gestures move the cards of a workout as blocks (workout/superset.ts), and movedBlocks alone writes
// where they stand. So the places are 0..n-1, a superset is never torn, and one of a single exercise is none,
// whatever the gesture was.

type Blocks<C = StandingCard> = readonly Block<C>[];
type WithId = { readonly id: string };

/** The cards that stand in a workout, in their blocks. */
export const standingBlocks = (model: ReadModel, workoutId: string): Blocks =>
  blocksOf(standingIn(model, workoutId));

/** The cards that do not stand as the blocks have them, at their places. */
export const movedBlocks = (blocks: Blocks<WorkoutExercise>): readonly RowChange[] =>
  blocks
    .flatMap((block) => block.map((card, at) => ({ card, isWithPrevious: at > 0 })))
    .flatMap(({ card, isWithPrevious }, position) =>
      card.position === position && card.isWithPrevious === isWithPrevious
        ? []
        : [upsertRow(TABLE_NAME.WorkoutExercises, { ...card, position, isWithPrevious })],
    );

/** The blocks without the cards that `goes` picks. */
export const withoutCards = <C>(blocks: Blocks<C>, goes: (card: C) => boolean): Blocks<C> =>
  blocks.map((block) => block.filter((card) => !goes(card))).filter((block) => block.length > 0);

/** The blocks with a card in the place of another one, or right after it, and in its superset. */
export const withInstead = (
  blocks: Blocks,
  old: StandingCard,
  { card, isAfter }: { readonly card: StandingCard; readonly isAfter: boolean },
): Blocks =>
  blocks.flatMap((block): Blocks => {
    if (!block.some(({ id }) => id === old.id)) return [block];
    if (!isSuperset(block)) return isAfter ? [block, [card]] : [[card]];
    return [block.flatMap((one) => (one.id !== old.id ? [one] : isAfter ? [one, card] : [card]))];
  });

/** The exercises of the superset a card is in, in their order, itself too; none of one that stands alone. */
export const supersetIdsOf = (blocks: Blocks<WithId>, id: string): readonly string[] => {
  const block = blockWith(blocks, id);
  return isSuperset(block) ? block.map((card) => card.id) : [];
};

/**
 * The blocks with a card back that left them. `superset` is the one it was in (supersetIdsOf): the card goes
 * back between those of them that are still there, wherever they stand now. Without any it stands alone at the
 * place it had, or after the superset that place is inside of now.
 */
export const withCardBack = (
  blocks: Blocks,
  card: StandingCard,
  superset: readonly string[],
): Blocks => {
  const others = superset.filter((id) => id !== card.id);
  const home = blocks.find((block) => block.some(({ id }) => others.includes(id)));
  if (home !== undefined) {
    const own = superset.indexOf(card.id);
    const next = home.findIndex(({ id }) => superset.indexOf(id) > own);
    const at = next < 0 ? home.length : next;
    return blocks.map((block) =>
      block === home ? [...block.slice(0, at), card, ...block.slice(at)] : block,
    );
  }
  const starts = blocks.map((_, at) => blocks.slice(0, at).flat().length);
  const next = starts.findIndex((start) => start >= card.position);
  const at = next < 0 ? blocks.length : next;
  return [...blocks.slice(0, at), [card], ...blocks.slice(at)];
};

/**
 * Two exercises in one superset (requirements 5.6): one comes to the end of the superset the other is in, and
 * of two that stand alone the later one comes to the earlier. One that is in another superset leaves it.
 * Null: they are together already, or one of them is not there.
 */
export const joinedBlocks = (
  blocks: Blocks,
  id: string,
  withId: string,
): { readonly blocks: Blocks; readonly moved: StandingCard } | null => {
  const [own, other] = [blockWith(blocks, id), blockWith(blocks, withId)];
  const card = own.find((one) => one.id === id);
  const withCard = other.find((one) => one.id === withId);
  if (card === undefined || withCard === undefined || own === other) return null;
  const isOwnLater = !isSuperset(own) && card.position > withCard.position;
  const [moved, home] = isSuperset(other) || isOwnLater ? [card, other] : [withCard, own];
  return {
    moved,
    blocks: blocks.flatMap((block): Blocks => {
      if (block === home) return [[...block, moved]];
      return withoutCards([block], (one) => one.id === moved.id);
    }),
  };
};

/** An exercise out of its superset, right after it. */
export const leftBlocks = (blocks: Blocks, card: StandingCard): Blocks =>
  blocks.flatMap((block) =>
    block.some(({ id }) => id === card.id) && isSuperset(block)
      ? [...withoutCards([block], ({ id }) => id === card.id), [card]]
      : [block],
  );
