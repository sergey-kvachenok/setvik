import { COMMAND_KIND } from '@setvik/shared/commands';
import { EMPTY_SET_VALUES } from '@setvik/shared/exercise';
import { namedExerciseOf, type SetTimerMode } from '@setvik/shared/model';
import { PLANK, TEST_DAY, TEST_ID, testIsoAt, testUuid } from '@setvik/shared/testing';
import { expect, it } from 'vitest';

import { expectKept, expectUndone } from './testing/expect-kept';
import { type StartedApp, startApp } from './testing/start-app';

// The set that runs after the app was killed and started again right after each gesture (requirements 5.4).
// Its time begins at testIsoAt(5), and its plan is 0:20.

const CARD = testUuid(210);
const [FIRST, SECOND] = [testUuid(221), testUuid(222)];

const start = (app: StartedApp, id: string, at: number) =>
  app.run({ kind: COMMAND_KIND.StartTimedSet, payload: { id, startedAt: testIsoAt(at) } });
const end = (app: StartedApp, id: string, at: number) =>
  app.run({ kind: COMMAND_KIND.EndTimedSet, payload: { id, endedAt: testIsoAt(at) } });
const switchTo = (app: StartedApp, timerMode: SetTimerMode, at: number) =>
  app.run({
    kind: COMMAND_KIND.ChangeWorkoutTimerMode,
    payload: { id: CARD, timerMode, changedAt: testIsoAt(at) },
  });

/** A running workout of a plank, 2 × 0:20, whose first set runs. */
const begin = (): StartedApp => {
  const app = startApp();
  app.run({
    kind: COMMAND_KIND.StartWorkout,
    payload: { id: TEST_ID.Workout, startedAt: testIsoAt(0), localDay: TEST_DAY },
  });
  app.run({
    kind: COMMAND_KIND.AddWorkoutExercise,
    payload: {
      id: CARD,
      workoutId: TEST_ID.Workout,
      ...namedExerciseOf(PLANK.slug, false),
      numbersFrom: null,
      warmUp: [],
      sets: [FIRST, SECOND].map((id) => ({ id, ...EMPTY_SET_VALUES, timeSec: 20 })),
    },
  });
  start(app, FIRST, 0);
  return app;
};
const runs = (setId: string, at: number) => ({
  currentTimer: { setId, setStartsAt: testIsoAt(at) },
});
const done = (id: string, timeSec: number, at: number) => ({
  workoutSets: { [id]: { timeSec, doneAt: testIsoAt(at) } },
});

it('goes on from the same instant, and an hour later the planned set is what it was at 0', () => {
  let app = expectKept(begin(), runs(FIRST, 5));
  end(app, FIRST, 3600);
  app = expectKept(app, {
    ...done(FIRST, 20, 25),
    currentTimer: { setId: FIRST, restEndsAt: testIsoAt(115) },
  });
  // The rest it began is recorded exactly with the next one, also when the app was killed in between.
  start(app, SECOND, 3700);
  app = expectKept(app, runs(SECOND, 3705));
  end(app, SECOND, 3725);
  expectKept(app, {
    currentTimer: null,
    workoutSets: { [SECOND]: { restBeforeSec: 3675, isRestApproximate: false } },
  });
});

it('in «До остановки» runs on past the plan until «Стоп»', () => {
  let app = begin();
  switchTo(app, 'until_stopped', 6);
  app = expectKept(app, runs(FIRST, 5));
  end(app, FIRST, 61);
  expectKept(app, done(FIRST, 56, 61));
});

it('switched to «По таймеру» past the plan is written in the one gesture', () => {
  const app = begin();
  switchTo(app, 'until_stopped', 6);
  switchTo(app, 'planned', 31);
  const again = expectKept(app, done(FIRST, 26, 31));
  expect(again.state().workoutExercises[CARD]?.timerMode).toBe('planned');
});

it('comes back with the cancelled workout', () => {
  const app = begin();
  expectUndone(app, () =>
    app.run({ kind: COMMAND_KIND.CancelWorkout, payload: { id: TEST_ID.Workout } }),
  );
  expectKept(app, runs(FIRST, 5));
});
