import { blocksOf, isSuperset } from '../../workout/superset';
import { REFUSAL_REASON, type RefusalReason } from '../refusal';
import type { Found } from './apply-result';
import {
  type Blocks,
  joinedBlocks,
  type PlacedRow,
  rowsInBlocks,
  supersetIdsOf,
  withCardBack,
  withoutCards,
} from './block-changes';
import { partialOrder } from './partial-order';
import { refuse } from './row-change-builders';

// What a drag and the menu do to the exercises of one list, a workout or a workout of a program (requirements
// 5.2, 5.6, 6.2): which of its rows are to be written, or why the gesture is refused.

type Moved<C> = { readonly moved: readonly C[] };

/** What the «Отменить» of a joined superset carries: who moved, from where and out of which superset. */
type JoinUndo = {
  readonly id: string;
  readonly position: number;
  readonly superset: string[];
};

/** «Суперсет с…», and one exercise dragged onto another. */
export const rowsJoined = <C extends PlacedRow>(
  blocks: Blocks<C>,
  id: string,
  withId: string,
): Found<Moved<C> & { readonly undo: JoinUndo }> => {
  const joined = joinedBlocks(blocks, id, withId);
  if (joined === null) return refuse(REFUSAL_REASON.ExercisesTogether);
  const { moved } = joined;
  const superset = [...supersetIdsOf(blocks, moved.id)];
  return {
    ok: true,
    moved: rowsInBlocks(joined.blocks),
    undo: { id: moved.id, position: moved.position, superset },
  };
};

/** The «Отменить» of that: only the exercise that moved goes back, so all that was done since stays. */
export const rowsUnjoined = <C extends PlacedRow>(
  blocks: Blocks<C>,
  row: C,
  { id, position, superset }: JoinUndo,
): readonly C[] => {
  const others = withoutCards(blocks, (one) => one.id === id);
  // The row as it is; only where it is to stand is of the «Отменить».
  const back = withCardBack(others, { ...row, position }, superset);
  return rowsInBlocks(back.map((block) => block.map((one) => (one.id === id ? row : one))));
};

/** «Убрать из суперсета»: right after it. */
export const rowsLeft = <C extends PlacedRow>(blocks: Blocks<C>, row: C): Found<Moved<C>> => {
  if (supersetIdsOf(blocks, row.id).length === 0) return refuse(REFUSAL_REASON.ExerciseAlone);
  const left = blocks.flatMap((block): Blocks<C> => {
    const isIt = ({ id }: C) => id === row.id;
    return isSuperset(block) && block.some(isIt)
      ? [...withoutCards([block], isIt), [row]]
      : [block];
  });
  return { ok: true, moved: rowsInBlocks(left) };
};

/**
 * The exercises of a list in the order of a drag, which names each of them once and moves a superset as a whole.
 * One that is not of the list is refused as `notFound`.
 */
export const rowsOrdered = <C extends PlacedRow>(
  rows: readonly C[],
  order: readonly string[],
  notFound: RefusalReason,
): Found<Moved<C>> => {
  const byId = new Map(rows.map((row) => [row.id, row]));
  const named = order.flatMap((id) => byId.get(id) ?? []);
  if (named.length < order.length) return refuse(notFound);
  const partial = partialOrder(order, rows.length);
  if (partial !== null) return partial;
  const isTorn = named.some(
    ({ isWithPrevious, position }, at) =>
      isWithPrevious && named[at - 1]?.id !== rows[position - 1]?.id,
  );
  return isTorn
    ? refuse(REFUSAL_REASON.OrderTearsSuperset)
    : { ok: true, moved: rowsInBlocks(blocksOf(named)) };
};
