import { inPlaceOrder } from '@setvik/shared/exercise';
import {
  EXERCISE_TYPE,
  type SetNumbers,
  TABLE_NAME,
  type WorkoutExercise,
} from '@setvik/shared/model';
import {
  makeWorkoutExercise,
  makeWorkoutSet,
  PLANK,
  TEST_NOW,
  testUuid,
} from '@setvik/shared/testing';

import type { AppHarness } from './app-harness';

// Tests only: the exercises of the running workout.

export type SetRow = readonly [weight: number | null, reps: number | null];

const cardId = (place: number): string => testUuid(700 + place * 10);
export const setId = (place: number, position: number): string =>
  testUuid(701 + place * 10 + position);

/** A card of an exercise of the catalog with these sets, those at the places `done` done. */
export const seedCard = (
  app: AppHarness,
  place: number,
  exerciseSlug: string,
  sets: readonly SetRow[],
  done: readonly number[] = [],
): string => {
  const id = cardId(place);
  app.seed({
    [TABLE_NAME.WorkoutExercises]: [
      makeWorkoutExercise({ id, position: place, exerciseSlug, exerciseId: null }),
    ],
    [TABLE_NAME.WorkoutSets]: sets.map(([weight, reps], position) =>
      makeWorkoutSet({
        id: setId(place, position),
        workoutExerciseId: id,
        position,
        weight,
        reps,
        doneAt: done.includes(position) ? TEST_NOW : null,
      }),
    ),
  });
  return id;
};

/** The numbers of a set of an exercise with a time; `isDone` at TEST_NOW. */
export type TimedRow = Partial<SetNumbers> & { readonly isDone?: boolean };

/** A card of an exercise with a time, the plank unless `card` says another. */
export const seedTimedCard = (
  app: AppHarness,
  place: number,
  sets: readonly TimedRow[],
  card: Partial<WorkoutExercise> = {},
): string => {
  const id = cardId(place);
  app.seed({
    [TABLE_NAME.WorkoutExercises]: [
      makeWorkoutExercise({
        id,
        position: place,
        exerciseId: null,
        exerciseSlug: PLANK.slug,
        type: EXERCISE_TYPE.Time,
        ...card,
      }),
    ],
    [TABLE_NAME.WorkoutSets]: sets.map(({ isDone = false, ...numbers }, position) =>
      makeWorkoutSet({
        weight: null,
        reps: null,
        ...numbers,
        id: setId(place, position),
        workoutExerciseId: id,
        position,
        doneAt: isDone ? TEST_NOW : null,
      }),
    ),
  });
  return id;
};

/** The weight and the repetitions of each set of a card (the first one) as they are stored, in their order: «80×8 · —×6». */
export const setsStored = (app: AppHarness, id = cardId(0)): string =>
  app
    .rows(TABLE_NAME.WorkoutSets)
    .filter(({ workoutExerciseId }) => workoutExerciseId === id)
    .toSorted(inPlaceOrder)
    .map(({ weight, reps }) => `${String(weight ?? '—')}×${String(reps ?? '—')}`)
    .join(' · ');

/** Makes one superset of neighbours, given in their order. */
export const seedSuperset = (app: AppHarness, ids: readonly string[]): void => {
  const cards = app.rows(TABLE_NAME.WorkoutExercises);
  app.seed({
    [TABLE_NAME.WorkoutExercises]: ids.slice(1).map((id) => {
      const card = cards.find((row) => row.id === id);
      if (card === undefined) throw new Error(`no card ${id}`);
      return { ...card, isWithPrevious: true };
    }),
  });
};
