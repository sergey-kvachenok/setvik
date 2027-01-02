import type { ReadModel } from '@setvik/shared/commands';
import {
  isStanding,
  TABLE_NAME,
  type TableName,
  type WorkoutExercise,
  type WorkoutSet,
} from '@setvik/shared/model';

import type { AppState } from './app-state';
import { readAgain, readWhole, withIds } from './read-again';
import { reuseRow, type RowsById } from './stable-rows';
import { type TouchedRow, touchesWorkout } from './touched-rows';

// The slices of the running workout, of its cards, of their sets and of its timers. They are read whole when a workout
// begins, ends or comes back; its other gestures read back what they wrote, of the workout itself its one row.

export type WorkoutSlices = Pick<
  AppState,
  | 'runningWorkout'
  | 'workoutExercises'
  | 'workoutExerciseIds'
  | 'workoutSets'
  | 'workoutSetIds'
  | 'currentTimer'
  | 'endedRest'
>;

type Rows = Pick<WorkoutSlices, 'runningWorkout' | 'currentTimer' | 'endedRest'> & {
  readonly cards: RowsById<WorkoutExercise>;
  readonly sets: RowsById<WorkoutSet>;
};

const slicesOf = (
  previous: WorkoutSlices,
  { runningWorkout, currentTimer, endedRest, ...rows }: Rows,
): WorkoutSlices => {
  // One that was taken out of the workout is there for its done sets, and in no list.
  const cards = withIds(rows.cards, (card) => (isStanding(card) ? card.workoutId : null), {
    rows: previous.workoutExercises,
    ids: previous.workoutExerciseIds,
  });
  const sets = withIds(rows.sets, ({ workoutExerciseId }) => workoutExerciseId, {
    rows: previous.workoutSets,
    ids: previous.workoutSetIds,
  });
  return {
    runningWorkout,
    workoutExercises: cards.rows,
    workoutExerciseIds: cards.ids,
    workoutSets: sets.rows,
    workoutSetIds: sets.ids,
    currentTimer,
    endedRest,
  };
};

const workoutRow = (model: ReadModel, previous: WorkoutSlices): WorkoutSlices['runningWorkout'] =>
  reuseRow(previous.runningWorkout, model.getRunningWorkout());

const timerRow = (model: ReadModel, previous: WorkoutSlices): WorkoutSlices['currentTimer'] =>
  reuseRow(previous.currentTimer, model.getCurrentTimer());

const endedRestRow = (model: ReadModel, previous: WorkoutSlices): WorkoutSlices['endedRest'] =>
  reuseRow(previous.endedRest, model.getEndedRest());

const runningRows = (model: ReadModel, previous: WorkoutSlices): Rows => {
  const runningWorkout = workoutRow(model, previous);
  const cards = runningWorkout === null ? [] : model.getWorkoutExercises(runningWorkout.id);
  const sets = cards.length === 0 ? [] : model.getWorkoutSets(cards.map(({ id }) => id));
  return {
    runningWorkout,
    cards: readWhole(previous.workoutExercises, cards),
    sets: readWhole(previous.workoutSets, sets),
    currentTimer: timerRow(model, previous),
    endedRest: endedRestRow(model, previous),
  };
};

/** What is read again of them; a row of a workout of the history is none of the slices. */
const touchedRows = (
  model: ReadModel,
  previous: WorkoutSlices,
  touched: readonly TouchedRow[],
): Rows => {
  const isTouched = (table: TableName): boolean => touched.some((row) => row.table === table);
  const runningWorkout = isTouched(TABLE_NAME.Workouts)
    ? workoutRow(model, previous)
    : previous.runningWorkout;
  const { WorkoutExercises, WorkoutSets } = TABLE_NAME;
  const cards = readAgain(
    model,
    WorkoutExercises,
    previous.workoutExercises,
    touched,
    ({ workoutId }) => workoutId === runningWorkout?.id,
  );
  const isOfCards = ({ workoutExerciseId }: WorkoutSet): boolean =>
    cards[workoutExerciseId] !== undefined;
  return {
    runningWorkout,
    cards,
    sets: readAgain(model, WorkoutSets, previous.workoutSets, touched, isOfCards),
    currentTimer: isTouched(TABLE_NAME.CurrentTimer)
      ? timerRow(model, previous)
      : previous.currentTimer,
    endedRest: isTouched(TABLE_NAME.EndedRest) ? endedRestRow(model, previous) : previous.endedRest,
  };
};

/** The slices after the `touched` rows were written; without them, read from the start. */
export const workoutSlices = (
  model: ReadModel,
  previous: WorkoutSlices,
  touched?: readonly TouchedRow[],
): WorkoutSlices =>
  slicesOf(
    previous,
    touched === undefined || touchesWorkout(touched)
      ? runningRows(model, previous)
      : touchedRows(model, previous, touched),
  );
