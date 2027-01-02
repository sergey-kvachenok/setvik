import { type Command, COMMAND_KIND, type RowChange } from '@setvik/shared/commands';
import { TABLE_NAME } from '@setvik/shared/model';

import { dismissToast, hasUndo, type ToastStore } from './toast-store';

// The «Отменить» of a finish brings every set back as it was then (RestoreWorkout), so once one of them was corrected in
// the history it would undo that too, without a word.

/** Whether the changes wrote a set of an exercise that the command would write over. */
const writesOver = (inverse: Command, changes: readonly RowChange[]): boolean => {
  if (inverse.kind !== COMMAND_KIND.RestoreWorkout) return false;
  const cardIds = new Set(inverse.payload.cards.map(({ id }) => id));
  return changes.some(
    (change) =>
      change.table === TABLE_NAME.WorkoutSets &&
      'row' in change &&
      cardIds.has(change.row.workoutExerciseId),
  );
};

/** Takes the message of a finish away once the changes corrected its workout; any other message stays. */
export const dropStaleUndo = (store: ToastStore, changes: readonly RowChange[]): void => {
  const { current } = store.getState();
  if (current === null || !hasUndo(current)) return;
  if (current.inverses.some((inverse) => writesOver(inverse, changes)))
    dismissToast(store, current);
};
