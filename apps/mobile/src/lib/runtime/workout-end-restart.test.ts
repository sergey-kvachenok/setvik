import { COMMAND_KIND } from '@setvik/shared/commands';
import { EMPTY_SET_VALUES, newSet, weightIn } from '@setvik/shared/exercise';
import { namedExerciseOf } from '@setvik/shared/model';
import { makeExercise, makeExerciseForm, SQUAT, TEST_ID, testUuid } from '@setvik/shared/testing';
import type { ZoneOffset } from '@setvik/shared/workout';
import { describe, expect, it } from 'vitest';

import { readPastTimes, readWorkoutCount } from '../store/history-reader';
import { expectAsItWas, expectKept, expectUndone } from './testing/expect-kept';
import { type StartedApp, startApp } from './testing/start-app';

// How a workout ends, after the app was killed and started again right after each gesture; and the day it
// stands in, by the clock and the zone of the phone.

const OWN = TEST_ID.Exercise;
const [FIRST, SECOND] = [testUuid(210), testUuid(211)];
const [FIRST_SET, SECOND_SET] = [testUuid(220), testUuid(221)];

const startNow = (app: StartedApp, id: string = TEST_ID.Workout) =>
  app.run({
    kind: COMMAND_KIND.StartWorkout,
    payload: ({ now, today }) => ({ id, startedAt: now, localDay: today() }),
  });

type Card = readonly [id: string, exercise: ReturnType<typeof namedExerciseOf>, setId: string];

/** Each exercise with one set. */
const addTo = (app: StartedApp, workoutId: string, cards: readonly Card[]) => {
  for (const [id, exercise, setId] of cards) {
    const sets = [{ id: setId, ...EMPTY_SET_VALUES, ...weightIn(60, 'kg'), reps: 8 }];
    app.run({
      kind: COMMAND_KIND.AddWorkoutExercise,
      payload: { id, workoutId, ...exercise, numbersFrom: null, warmUp: [], sets },
    });
  }
};

/** A workout with an own exercise and one of the catalog, a set each. */
const begin = (app: StartedApp): StartedApp => {
  const sets = [newSet(testUuid(170))];
  app.run({ kind: COMMAND_KIND.CreateExercise, payload: makeExerciseForm({ sets }) });
  startNow(app);
  addTo(app, TEST_ID.Workout, [
    [FIRST, namedExerciseOf(OWN, true), FIRST_SET],
    [SECOND, namedExerciseOf(SQUAT.slug, false), SECOND_SET],
  ]);
  return app;
};
const complete = (app: StartedApp, id: string) =>
  app.run({
    kind: COMMAND_KIND.CompleteWorkoutSet,
    payload: ({ now }) => ({ id, doneAt: now }),
  });
/** «Начать подход», which ends the rest after that set. */
const beginSet = (app: StartedApp, setId: string) =>
  app.run({
    kind: COMMAND_KIND.EndRest,
    payload: ({ now }) => ({ setId, endedAt: now, goesOn: true }),
  });
const finish = (app: StartedApp, id: string = TEST_ID.Workout) =>
  app.run({
    kind: COMMAND_KIND.FinishWorkout,
    payload: ({ now }) => ({ id, finishedAt: now, isLeft: false, lineup: null }),
  });
const cancel = (app: StartedApp) =>
  app.run({ kind: COMMAND_KIND.CancelWorkout, payload: { id: TEST_ID.Workout } });

const NONE = { runningWorkout: null, workoutExercises: {}, workoutSets: {} };

describe('after a restart', () => {
  it('a finished workout runs no more, its history is there, and another one begins', () => {
    const app = begin(startApp());
    complete(app, FIRST_SET);
    finish(app);
    const again = expectKept(app, NONE);
    expect(again.rows()).toMatchObject({
      workouts: [{ id: TEST_ID.Workout, state: 'finished' }],
      workout_exercises: [{ id: FIRST, position: 0, exerciseId: OWN }],
      workout_sets: [{ id: FIRST_SET }],
    });
    startNow(again, testUuid(299));
    expectKept(again, { runningWorkout: { id: testUuid(299) }, workoutExercises: {} });
    expect(again.rows().workouts).toHaveLength(2);
  });

  // Requirements 3.2, 4.7.
  it('each finished workout is one more of the exercises done in it, and the last time of them', () => {
    const app = begin(startApp());
    const seen = () => [readWorkoutCount(OWN), readWorkoutCount(SQUAT.slug)];
    const lastWeights = (key: string) =>
      readPastTimes(key, makeExercise()).last?.sets.map(({ weight }) => weight) ?? null;
    complete(app, FIRST_SET);
    expect(seen()).toEqual([0, 0]);
    finish(app);
    app.restart();
    expect(seen()).toEqual([1, 0]);
    expect([lastWeights(OWN), lastWeights(SQUAT.slug)]).toEqual([[60], null]);
    startNow(app, testUuid(299));
    addTo(app, testUuid(299), [
      [testUuid(212), namedExerciseOf(OWN, true), testUuid(222)],
      [testUuid(213), namedExerciseOf(SQUAT.slug, false), testUuid(223)],
    ]);
    complete(app, testUuid(222));
    beginSet(app, testUuid(222));
    complete(app, testUuid(223));
    finish(app, testUuid(299));
    app.restart();
    expect(seen()).toEqual([2, 1]);
    expect(lastWeights(SQUAT.slug)).toEqual([60]);
  });

  it('a finished workout is back by its «Отменить» with every row, from a paused one too, for good', () => {
    let now = '2026-01-05T19:20:00.000Z';
    const app = begin(startApp(undefined, { clock: () => new Date(now) }));
    complete(app, FIRST_SET);
    for (const later of ['2026-01-05T19:21:00.000Z', '2026-01-05T21:00:00.000Z']) {
      now = later;
      const again = app.restart();
      expect(again.rows()).toMatchObject({ current_timer: [{ setId: FIRST_SET }] });
      expectAsItWas(again, () => finish(again));
      expect(readWorkoutCount(OWN)).toBe(0);
    }
    expectKept(app.restart(), { runningWorkout: { id: TEST_ID.Workout, pausedSec: 0 } });
  });

  it('is there when the app was killed before the «Отменить» was tapped: nothing of it is lost', () => {
    const app = begin(startApp());
    complete(app, FIRST_SET);
    const { inverse } = finish(app);
    const again = app.restart();
    // The message went with the app. What it would have done still holds.
    expect(again.toasts.getState().current).toBeNull();
    if (inverse === null) throw new Error('no «Отменить»');
    again.run(inverse);
    expectKept(again, { runningWorkout: { id: TEST_ID.Workout } });
    expect(again.rows()).toMatchObject({
      workout_exercises: [{ id: FIRST }, { id: SECOND }],
      workout_sets: [{ id: FIRST_SET }, { id: SECOND_SET, doneAt: null }],
    });
  });

  it('a cancelled workout is not there, and its «Отменить» brings the same rows, for good', () => {
    const app = begin(startApp());
    expectUndone(app, () => cancel(app));
    cancel(app);
    const again = expectKept(app, NONE);
    expect(again.rows()).toMatchObject({ workouts: [], workout_exercises: [], workout_sets: [] });
  });

  it('an own exercise of the history goes to the archive and comes back, and its workout keeps it', () => {
    const app = begin(startApp());
    complete(app, FIRST_SET);
    finish(app);
    const archive = {
      kind: COMMAND_KIND.ArchiveExercise,
      payload: { id: testUuid(230), ...namedExerciseOf(OWN, true), editsId: testUuid(231) },
    } as const;
    expectUndone(app, () => app.run(archive));
    app.run(archive);
    const again = expectKept(app, { archivedExercises: { [testUuid(230)]: { exerciseId: OWN } } });
    expect(again.rows()).toMatchObject({ workout_exercises: [{ exerciseId: OWN }] });
  });
});

// Requirements 5.8, with the app killed before each gesture: nothing had to run while the workout was forgotten.
describe('a forgotten workout', () => {
  it('goes on without its pause, is paused again, and ends at its last action', () => {
    const at = (time: string) => `2026-01-05T${time}:00.000Z`;
    let now = at('19:20');
    let app = begin(startApp(undefined, { clock: () => new Date(now) }));
    const openAt = (time: string) => {
      now = at(time);
      app = app.restart();
      return app;
    };
    const workout = () => app.rows().workouts;
    complete(openAt('19:42'), FIRST_SET);
    openAt('20:40').run({
      kind: COMMAND_KIND.ResumeWorkout,
      payload: ({ now: resumedAt }) => ({ id: TEST_ID.Workout, resumedAt }),
    });
    expect(workout()).toMatchObject([{ lastActionAt: at('20:40'), pausedSec: 3_480 }]);
    complete(openAt('20:50'), SECOND_SET);
    finish(openAt('23:00'));
    openAt('23:01');
    expect(workout()).toMatchObject([
      { state: 'finished', finishedAt: at('20:50'), pausedSec: 3_480, lastActionAt: null },
    ]);
  });
});

describe('the day of a workout', () => {
  const [EAST, WEST] = [180, -300];

  it.each([
    ['ten to midnight, three hours ahead', '2026-12-26T20:50:00.000Z', EAST, WEST, '2026-12-26'],
    ['ten past midnight, three hours ahead', '2026-12-26T21:10:00.000Z', EAST, WEST, '2026-12-27'],
    ['ten to midnight, five hours behind', '2026-12-27T04:50:00.000Z', WEST, EAST, '2026-12-26'],
    ['ten past midnight, five hours behind', '2026-12-27T05:10:00.000Z', WEST, EAST, '2026-12-27'],
  ])(
    'is that of «Начать» at %s, though it ends half an hour later in another zone',
    (_name, startedAt, ahead, later, day) => {
      let now = startedAt;
      let zone = ahead;
      const readZone: ZoneOffset = () => zone;
      const app = begin(startApp(undefined, { clock: () => new Date(now), zone: readZone }));
      const workout = { id: TEST_ID.Workout, startedAt, localDay: day };
      expect(app.rows()).toMatchObject({ workouts: [{ ...workout, state: 'running' }] });
      zone = later;
      now = new Date(Date.parse(startedAt) + 1_800_000).toISOString();
      const again = app.restart();
      complete(again, FIRST_SET);
      finish(again);
      const finished = { ...workout, state: 'finished', finishedAt: now };
      expect(again.restart().rows()).toMatchObject({ workouts: [finished] });
    },
  );
});
