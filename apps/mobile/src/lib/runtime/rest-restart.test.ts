import { COMMAND_KIND } from '@tally/shared/commands';
import { EMPTY_SET_VALUES, weightIn } from '@tally/shared/exercise';
import { namedExerciseOf } from '@tally/shared/model';
import { SQUAT, TEST_DAY, TEST_ID, testIsoAt, testUuid } from '@tally/shared/testing';
import { it } from 'vitest';

import { expectKept, expectUndone } from './testing/expect-kept';
import { type StartedApp, startApp } from './testing/start-app';

// The rest after the app was killed and started again right after each gesture (requirements 5.1, 5.3).

const [FIRST, SECOND, THIRD] = [testUuid(221), testUuid(222), testUuid(223)];

const begin = (): StartedApp => {
  const app = startApp();
  app.run({
    kind: COMMAND_KIND.StartWorkout,
    payload: { id: TEST_ID.Workout, startedAt: testIsoAt(0), localDay: TEST_DAY },
  });
  const sets = [FIRST, SECOND, THIRD].map((id) => ({
    id,
    ...EMPTY_SET_VALUES,
    ...weightIn(60, 'kg'),
    reps: 8,
  }));
  app.run({
    kind: COMMAND_KIND.AddWorkoutExercise,
    payload: {
      id: testUuid(210),
      workoutId: TEST_ID.Workout,
      ...namedExerciseOf(SQUAT.slug, false),
      sets,
    },
  });
  return app;
};
const complete = (app: StartedApp, id: string, at: number) =>
  app.run({ kind: COMMAND_KIND.CompleteWorkoutSet, payload: { id, doneAt: testIsoAt(at) } });
const rest = (setId: string, endsAt: number, endedAt: number | null = null) => ({
  currentRest: {
    setId,
    endsAt: testIsoAt(endsAt),
    endedAt: endedAt === null ? null : testIsoAt(endedAt),
  },
});

it('runs on with the same end, moved too, and is recorded exactly after «Начать подход»', () => {
  let app = begin();
  complete(app, FIRST, 10);
  app = expectKept(app, rest(FIRST, 100));
  app.run({ kind: COMMAND_KIND.MoveRestEnd, payload: { setId: FIRST, bySec: 15 } });
  app = expectKept(app, rest(FIRST, 115));
  app.run({ kind: COMMAND_KIND.EndRest, payload: { setId: FIRST, endedAt: testIsoAt(140) } });
  app = expectKept(app, rest(FIRST, 115, 140));
  complete(app, SECOND, 200);
  app = expectKept(app, {
    ...rest(SECOND, 290),
    workoutSets: { [SECOND]: { restBeforeSec: 130, isRestApproximate: false } },
  });
  complete(app, THIRD, 390);
  expectKept(app, {
    currentRest: null,
    workoutSets: { [THIRD]: { restBeforeSec: 190, isRestApproximate: true } },
  });
});

it('comes back with the deleted set it follows, and stays away once the timer is off', () => {
  const app = begin();
  complete(app, FIRST, 10);
  const remove = { kind: COMMAND_KIND.DeleteWorkoutSet, payload: { id: FIRST } } as const;
  expectUndone(app, () => app.run(remove));
  app.run(remove);
  expectKept(app, { currentRest: null });
  complete(app, SECOND, 20);
  app.run({ kind: COMMAND_KIND.UpdateSettings, payload: { restTimerEnabled: false } });
  expectKept(app, { currentRest: null });
});
