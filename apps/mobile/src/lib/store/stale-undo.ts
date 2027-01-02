import { type Command, COMMAND_KIND, ROW_CHANGE_OP, type RowChange } from '@setvik/shared/commands';
import { TABLE_NAME } from '@setvik/shared/model';

import { dismissToast, hasUndo, type ToastStore } from './toast-store';

// The «Отменить» of a finish brings every set back as it was then (RestoreWorkout), so once one of them was corrected,
// added or deleted in the history it would undo that too, without a word.

/**
 * Whether the changes wrote a set of an exercise that the command would write over, or deleted a set of it. An exercise goes
 * with its sets, each a change of its own.
 */
const writesOver = (inverse: Command, changes: readonly RowChange[]): boolean => {
  if (inverse.kind !== COMMAND_KIND.RestoreWorkout) return false;
  const { cards } = inverse.payload;
  const cardIds = new Set(cards.map(({ id }) => id));
  const setIds = new Set(cards.flatMap(({ sets }) => sets.map(({ id }) => id)));
  return changes.some((change) => {
    if (change.table !== TABLE_NAME.WorkoutSets) return false;
    return change.op === ROW_CHANGE_OP.Delete
      ? setIds.has(change.id)
      : cardIds.has(change.row.workoutExerciseId);
  });
};

/** Takes the message of a finish away once the changes corrected its workout; any other message stays. */
export const dropStaleUndo = (store: ToastStore, changes: readonly RowChange[]): void => {
  const { current } = store.getState();
  if (current === null || !hasUndo(current)) return;
  if (current.inverses.some((inverse) => writesOver(inverse, changes)))
    dismissToast(store, current);
};
