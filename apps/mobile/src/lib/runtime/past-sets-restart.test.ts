import { COMMAND_KIND } from '@setvik/shared/commands';
import { EMPTY_SET_VALUES, weightIn } from '@setvik/shared/exercise';
import { namedExerciseOf, NUMBERS_FROM } from '@setvik/shared/model';
import { DEADLIFT, SQUAT, TEST_ID, testUuid } from '@setvik/shared/testing';
import { expect, it } from 'vitest';

import { expectAsItWas, expectKept } from './testing/expect-kept';
import { type StartedApp, startApp } from './testing/start-app';

// A past workout corrected, continued and repeated, after the app was killed and started again (requirements 7.1, 3.2).

const CARDS = [testUuid(210), testUuid(211)] as const;
const SETS = [testUuid(220), testUuid(221)] as const;
const ADDED = testUuid(230);

/** A finished workout of two exercises, a done set each. */
const finished = (): StartedApp => {
  const app = startApp();
  app.run({
    kind: COMMAND_KIND.StartWorkout,
    payload: ({ now, today }) => ({ id: TEST_ID.Workout, startedAt: now, localDay: today() }),
  });
  for (const [at, { slug }] of [SQUAT, DEADLIFT].entries()) {
    const id = SETS[at] ?? '';
    app.run({
      kind: COMMAND_KIND.AddWorkoutExercise,
      payload: {
        id: CARDS[at] ?? '',
        workoutId: TEST_ID.Workout,
        ...namedExerciseOf(slug, false),
        numbersFrom: null,
        warmUp: [],
        sets: [{ id, ...EMPTY_SET_VALUES, ...weightIn(60, 'kg'), reps: 8 }],
      },
    });
    app.run({
      kind: COMMAND_KIND.CompleteWorkoutSet,
      payload: ({ now }) => ({ id, doneAt: now }),
    });
  }
  app.run({
    kind: COMMAND_KIND.FinishWorkout,
    payload: ({ now }) => ({ id: TEST_ID.Workout, finishedAt: now, isLeft: false, lineup: null }),
  });
  return app;
};
const remove = (app: StartedApp, id: string) =>
  app.run({ kind: COMMAND_KIND.DeletePastSet, payload: { id } });

it('a number, a set added and every delete stand after a restart, and so does each «Отменить»', () => {
  let app = finished();
  app.run({ kind: COMMAND_KIND.EditPastSet, payload: { id: SETS[0], reps: 9 } });
  app.run({
    kind: COMMAND_KIND.AddPastSet,
    payload: { id: ADDED, workoutExerciseId: CARDS[0] },
  });
  app = expectKept(app, { runningWorkout: null, workoutExercises: {}, workoutSets: {} });
  expect(app.rows().workout_sets).toMatchObject([
    { id: SETS[0], reps: 9, isDone: true, doneAt: expect.any(String) as string },
    { id: SETS[1], reps: 8 },
    { id: ADDED, reps: 9, isDone: true, doneAt: null },
  ]);
  // A set, then its exercise, then the workout with the last one.
  for (const id of [SETS[0], ADDED, SETS[1]]) {
    expectAsItWas(app, () => remove(app, id));
    remove(app, id);
    app = expectKept(app, { runningWorkout: null });
  }
  expect(app.rows()).toMatchObject({ workouts: [], workout_exercises: [], workout_sets: [] });
});

it('a workout that runs again is the same after a restart, with its exercises and sets on the screen', () => {
  let app = finished();
  app.run({
    kind: COMMAND_KIND.AddPastSet,
    payload: { id: ADDED, workoutExerciseId: CARDS[0] },
  });
  const sets = app.rows().workout_sets;
  app.run({
    kind: COMMAND_KIND.ReopenWorkout,
    payload: ({ now }) => ({ id: TEST_ID.Workout, reopenedAt: now }),
  });
  app = expectKept(app, {
    runningWorkout: { id: TEST_ID.Workout, finishedAt: null },
    workoutExerciseIds: { [TEST_ID.Workout]: CARDS },
    currentTimer: null,
  });
  expect(app.rows().workout_sets).toEqual(sets);
  // It goes on as any other.
  app.run({
    kind: COMMAND_KIND.FinishWorkout,
    payload: ({ now }) => ({ id: TEST_ID.Workout, finishedAt: now, isLeft: false, lineup: null }),
  });
  expectKept(app, { runningWorkout: null, workoutExercises: {} });
});

it('a repeated workout stands after a restart, with its name and its own rows', () => {
  let app = finished();
  const id = testUuid(300);
  app.run({
    kind: COMMAND_KIND.RepeatWorkout,
    payload: ({ now, today }) => ({
      id,
      startedAt: now,
      localDay: today(),
      pastWorkoutId: TEST_ID.Workout,
      cards: CARDS.map((pastCardId, at) => ({
        id: testUuid(301 + at),
        pastCardId,
        numbersFrom: NUMBERS_FROM.Last,
        warmUp: [],
        sets: [{ id: testUuid(311 + at), ...EMPTY_SET_VALUES, ...weightIn(60, 'kg'), reps: 8 }],
      })),
    }),
  });
  app = expectKept(app, { runningWorkout: { id, name: null, programWorkoutId: null } });
  expect(app.rows().workouts).toHaveLength(2);
  expect(app.rows().workout_exercises).toHaveLength(4);
});
