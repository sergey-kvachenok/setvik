import { COMMAND_KIND, type ImplementedKind, REFUSAL_REASON } from '@setvik/shared/commands';
import { EMPTY_SET_VALUES, newSet, weightIn } from '@setvik/shared/exercise';
import { EXERCISE_TYPE, namedExerciseOf, NUMBERS_FROM } from '@setvik/shared/model';
import {
  DEADLIFT,
  makeCatalog,
  makeExerciseForm,
  PLANK,
  SQUAT,
  TEST_DAY,
  TEST_ID,
  TEST_NOW,
  testUuid,
} from '@setvik/shared/testing';

import { storeShippedCatalog } from '../../db/catalog-store';
import { createSqliteReadModel } from '../../db/sqlite-read-model';
import { createDispatchGroup } from '../dispatch-group';
import type { DispatchInput } from '../dispatch-types';
import { projectInto } from '../store-writes';
import { createHarness, openSettingsDb } from './harness';

// Tests only: the store over a database with a running workout, and the gestures that fill it.

export const EXERCISES = [testUuid(160), testUuid(161)] as const;
export const SLUGS = [SQUAT.slug, DEADLIFT.slug] as const;

/** What a timer refuses of the gestures on what it is not of, and on the set that runs. */
const BY_TIMER: ReadonlySet<string> = new Set([
  REFUSAL_REASON.WorkoutCardLocked,
  REFUSAL_REASON.WorkoutSetLocked,
  REFUSAL_REASON.WorkoutSetRuns,
]);

/** An app with two own exercises, three of the catalog and a running workout. */
export const runningApp = (db = openSettingsDb()) => {
  storeShippedCatalog(db, makeCatalog(1, SQUAT, DEADLIFT, PLANK));
  const h = createHarness(db);
  projectInto(h.store, createSqliteReadModel(db));
  const run = <K extends ImplementedKind>(kind: K, payload: DispatchInput<K>['payload']) => {
    const result = h.dispatch({ kind, payload });
    if (!result.ok) throw new Error(`not applied: ${JSON.stringify(result)}`);
    return result;
  };
  let locked = 0;
  /** A gesture in one card, which the timer may refuse: then it changes nothing. */
  const runInCard = <K extends ImplementedKind>(kind: K, payload: DispatchInput<K>['payload']) => {
    const before = h.store.getState();
    const result = h.dispatch({ kind, payload });
    if (result.ok) return result.inverse;
    if (!('refusal' in result) || !BY_TIMER.has(result.refusal)) {
      throw new Error(`not applied: ${JSON.stringify(result)}`);
    }
    if (h.store.getState() !== before) throw new Error('a refused gesture changed the store');
    locked += 1;
    return null;
  };
  for (const [n, id] of EXERCISES.entries()) {
    const sets = [newSet(testUuid(170 + n))];
    run(COMMAND_KIND.CreateExercise, makeExerciseForm({ id, name: `Жим ${String(n)}`, sets }));
  }
  run(COMMAND_KIND.StartWorkout, { id: TEST_ID.Workout, startedAt: TEST_NOW, localDay: TEST_DAY });
  const filled = (n: number, sets: number, isTimed = false) =>
    Array.from({ length: sets }, (_, at) => ({
      id: testUuid(n + 1 + at),
      ...EMPTY_SET_VALUES,
      ...(isTimed ? { timeSec: 20 } : { ...weightIn(60, 'kg'), reps: 5 }),
    }));
  const cardOf = (n: number, exercise: string, sets: number, workoutId: string) => {
    const isTimed = exercise === PLANK.slug;
    const isOwn = !isTimed && !SLUGS.some((slug) => slug === exercise);
    return {
      id: testUuid(n),
      workoutId,
      ...namedExerciseOf(exercise, isOwn),
      numbersFrom: null,
      warmUp: [],
      sets: filled(n, sets, isTimed),
    };
  };
  /** A card with its sets, the ids of all from `n`. */
  const add = (n: number, exercise: string, sets: number, workoutId: string = TEST_ID.Workout) => {
    run(COMMAND_KIND.AddWorkoutExercise, cardOf(n, exercise, sets, workoutId));
  };
  /** The same instead of a card; gives its «Отменить». */
  const replace = (n: number, replacedId: string, exercise: string, sets: number) =>
    run(COMMAND_KIND.ReplaceWorkoutExercise, {
      ...cardOf(n, exercise, sets, TEST_ID.Workout),
      replacedId,
    }).inverse;
  /** The numbers of so many sets of the last time for a card, which the timer may refuse. */
  const takeNumbers = (n: number, id: string, sets: number) =>
    runInCard(COMMAND_KIND.TakeWorkoutNumbers, {
      id,
      numbersFrom: NUMBERS_FROM.Last,
      sets: filled(n, sets, h.store.getState().workoutExercises[id]?.type === EXERCISE_TYPE.Time),
    });
  const group = createDispatchGroup({ ...h, report: () => undefined });
  /** An exercise created and added in one gesture, its ids from `n` too; whether it was. */
  const create = (n: number, sets: number, workoutId: string = TEST_ID.Workout): boolean => {
    const id = testUuid(n + 5_000_000);
    const inForm = filled(n + 5_000_000, sets).map((set) => ({ ...newSet(set.id), ...set }));
    const results = group(
      [
        { kind: COMMAND_KIND.CreateExercise, payload: makeExerciseForm({ id, sets: inForm }) },
        {
          kind: COMMAND_KIND.AddWorkoutExercise,
          payload: {
            id: testUuid(n),
            workoutId,
            ...namedExerciseOf(id, true),
            numbersFrom: null,
            warmUp: [],
            sets: filled(n, sets),
          },
        },
      ],
      { undoable: false },
    );
    return results.every(({ ok }) => ok);
  };
  return { ...h, run, runInCard, locked: () => locked, add, replace, takeNumbers, create };
};
