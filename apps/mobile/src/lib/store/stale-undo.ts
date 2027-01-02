import { type Command, COMMAND_KIND, ROW_CHANGE_OP, type RowChange } from '@setvik/shared/commands';
import { isRunning, TABLE_NAME } from '@setvik/shared/model';

import type { AppState } from './app-state';
import { dismissToast, hasUndo, type ToastStore } from './toast-store';

// An «Отменить» on the screen that can no longer do what it says. That of a finish brings every set back as it was then
// (RestoreWorkout), so once one of them was corrected, added or deleted in the history it would undo that too, without a word. One
// of a workout that runs again since (ReopenWorkout) would only be refused.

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

/** The exercises of the workout that runs: the store holds those of no other. */
type Held = Pick<AppState, 'workoutExercises'>;

/** The finished or past workout the command is of; null: it is of none. */
const pastIdOf = (inverse: Command, { workoutExercises }: Held): string | null => {
  switch (inverse.kind) {
    case COMMAND_KIND.RestoreWorkout:
      return inverse.payload.id;
    case COMMAND_KIND.RestorePastExercise:
      return inverse.payload.card.workoutId;
    case COMMAND_KIND.RestorePastSet:
      return workoutExercises[inverse.payload.workoutExerciseId]?.workoutId ?? null;
    default:
      return null;
  }
};

/** Whether the workout the command is of came back from the history and runs. */
const isOfReopened = (inverse: Command, changes: readonly RowChange[], held: Held): boolean =>
  changes.some(
    (change) =>
      change.table === TABLE_NAME.Workouts &&
      change.op === ROW_CHANGE_OP.Upsert &&
      isRunning(change.row) &&
      change.id === pastIdOf(inverse, held),
  );

/**
 * Takes a message away once its «Отменить» is stale by the `changes`; any other stays. `held`: the store, which shows them
 * already.
 */
export const dropStaleUndo = (
  store: ToastStore,
  changes: readonly RowChange[],
  held: Held,
): void => {
  const { current } = store.getState();
  if (current === null || !hasUndo(current)) return;
  const isStale = (inverse: Command): boolean =>
    writesOver(inverse, changes) || isOfReopened(inverse, changes, held);
  if (current.inverses.some(isStale)) dismissToast(store, current);
};
