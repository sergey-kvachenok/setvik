import { TABLE_NAME, EXERCISE_LIST_TEST_ID, WORKOUT_TEST_ID } from '@setvik/shared/model';
import {
  DEADLIFT,
  makeCatalog,
  makeRestTimer,
  makeSettings,
  makeWorkout,
  PLANK,
  SQUAT,
  TEST_NOW,
  testIsoAt,
} from '@setvik/shared/testing';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PART_TEST_ID, TOAST_TEST_ID } from '@/components/ui';
import { DOUBLE_TAP_MS } from '@/components/ui/use-one-at-a-time';
import { failingDb } from '@/lib/db/testing/failing-db';
import { attachRenderSink } from '@/lib/perf/render-probe';
import { systemClock } from '@/lib/runtime/system-clock';
import { openSettingsDb } from '@/lib/store/testing/harness';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { restartIds } from '@/testing/counted-ids';
import { mountWithToasts } from '@/testing/mount-with-toasts';
import type { Mounted } from '@/testing/render-harness';
import { gesturesOn, labelOf } from '@/testing/screen-gestures';
import { seedCard, seedSuperset, seedTimedCard, setId } from '@/testing/workout-cards';

import { forgetWorkoutUi, openCard } from '../hooks/workout-ui-store';
import { TimerZero } from './timer-zero';
import { WorkoutScreen } from './workout-screen';

// A superset on the screen (requirements 5.6), over the real dispatcher and SQLite. Whose turn it is in every
// sequence: superset.test.ts of the shared package. How it is made and taken apart: superset-menu.test.tsx.

vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));
vi.mock('@/lib/timer-signal/timer-signal-module', () => ({
  timerSignal: { hasSounded: () => true, stop: () => undefined, follow: () => undefined },
}));
vi.mock('expo-router', async () => {
  const { useFocusEffect } = await import('@/testing/screen-focus');
  return { useFocusEffect, router: {}, Redirect: () => null };
});

const { Menu, SupersetHead, SupersetWith, partner, card, handle, superset, within } =
  EXERCISE_LIST_TEST_ID;
const {
  Set: SET,
  Complete,
  Rest,
  RestOpen,
  RestEnd,
  Rows,
  Locked,
  TakeExercise,
  ToTimer,
  StartTimer,
  StopTimer,
  RunningTime,
} = WORKOUT_TEST_ID;
const SETS = [
  [80, 8],
  [80, 8],
  [80, 8],
] as const;

let app: AppHarness;
let disk: ReturnType<typeof failingDb>;
let m: Mounted;
const { find, byTestId, all, tap } = gesturesOn(() => document.body);

const pass = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};
const tapSlowly = (id: string) => {
  tap(id);
  pass(DOUBLE_TAP_MS);
};
const start = () => {
  app = startAppHarness(makeCatalog(1, SQUAT, DEADLIFT, PLANK), disk, systemClock);
};
const open = () => {
  m = mountWithToasts(
    <>
      <WorkoutScreen />
      <TimerZero />
    </>,
  );
};
/** The app was killed: only what the database has is left. */
const restart = () => {
  m.unmount();
  app.stop();
  forgetWorkoutUi();
  start();
  app.seed({});
  open();
};
/** The open set: its exercise and what it is called. */
const openSet = () => {
  const own = all('exercises-card-').find((element) =>
    element.querySelector(`[data-testid="${SET}"]`),
  );
  // Its name stands first; what waits for a rest names another one after it.
  const [name] = /Присед|Становая|Планка/.exec(own?.textContent ?? '') ?? [];
  const [title] = /Подход \d( из \d)?/.exec(byTestId(SET).textContent) ?? [];
  return `${name ?? ''}: ${title ?? ''}`;
};
const complete = () => {
  tapSlowly(Complete);
};
const head = () => labelOf(byTestId(SupersetHead));

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse(TEST_NOW) });
  restartIds();
  forgetWorkoutUi();
  disk = failingDb(openSettingsDb());
  start();
  app.seed({
    [TABLE_NAME.UserSettings]: [makeSettings()],
    [TABLE_NAME.Workouts]: [makeWorkout()],
  });
});
afterEach(() => {
  m.unmount();
  app.stop();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('a superset of two with three sets, before another exercise', () => {
  let squat: string;
  let deadlift: string;
  let plank: string;
  beforeEach(() => {
    squat = seedCard(app, 0, SQUAT.slug, SETS);
    deadlift = seedCard(app, 1, DEADLIFT.slug, SETS);
    plank = seedTimedCard(app, 2, [{ timeSec: 20 }]);
    seedSuperset(app, [squat, deadlift]);
  });

  it('closed, is one card with a row for each exercise and one handle', () => {
    openCard(plank);
    open();
    expect(head()).toBe('Суперсет, осталось 3 круга');
    expect(byTestId(superset(0)).contains(byTestId(card(1)))).toBe(true);
    expect([0, 1].map((place) => labelOf(byTestId(card(place))))).toEqual([
      'А. Присед, сделано 0 из 3 подходов',
      'Б. Становая тяга, сделано 0 из 3 подходов',
    ]);
    expect([handle(0), handle(1)].map((id) => find(id) === null)).toEqual([false, true]);
  });

  it('closed, opens by its head where a row of it does: at the turn, also in the middle of a round', () => {
    openCard(plank);
    open();
    tapSlowly(SupersetHead);
    expect(openSet()).toBe('Присед: Подход 1 из 3');
    complete();
    tapSlowly(card(2));
    expect(openSet()).toBe('Планка: Подход 1');
    tapSlowly(SupersetHead);
    expect(openSet()).toBe('Становая: Подход 1 из 3');
  });

  it('open, does nothing at a tap on its head, which is a heading', () => {
    openCard(squat);
    open();
    complete();
    // Not at the turn: opened again it would go there.
    tapSlowly(card(0));
    tapSlowly(PART_TEST_ID.row(within(0, Rows), 2));
    expect(byTestId(SupersetHead).getAttribute('role')).toBe('heading');
    tapSlowly(SupersetHead);
    expect(openSet()).toBe('Присед: Подход 3 из 3');
  });

  it('closed, does not open at a tap on ⠿', () => {
    openCard(plank);
    open();
    tapSlowly(handle(0));
    expect(openSet()).toBe('Планка: Подход 1');
  });

  it('goes in turns, and the rest comes after a round', () => {
    openCard(plank);
    open();
    // A tap on any row of it opens the exercise whose turn it is.
    tapSlowly(card(1));
    expect(openSet()).toBe('Присед: Подход 1 из 3');
    complete();
    expect(openSet()).toBe('Становая: Подход 1 из 3');
    expect(find(Rest)).toBeNull();
    complete();
    expect(openSet()).toBe('Присед: Подход 2 из 3');
    expect(byTestId(RestOpen).textContent).toBe('Отдых после круга');
    expect(head()).toBe('Суперсет, осталось 2 круга');
    // Its own rest stops nothing in it, and stops the others.
    expect(find(Locked)).toBeNull();
    tapSlowly(card(2));
    expect(byTestId(Locked).textContent).toBe(
      'Отдых после круга.Перейти к этому упражнениюК отдыху',
    );
    tapSlowly(ToTimer);
    expect(openSet()).toBe('Присед: Подход 2 из 3');
    for (let set = 0; set < 4; set += 1) complete();
    expect(head()).toBe('Суперсет');
    expect(openSet()).toBe('Планка: Подход 1');
  });

  it('is left in the rest after a round for another exercise, which is done then', () => {
    openCard(squat);
    open();
    complete();
    complete();
    tapSlowly(card(2));
    tapSlowly(TakeExercise);
    expect([find(Rest), find(Locked)]).toEqual([null, null]);
    expect(openSet()).toBe('Планка: Подход 1');
    expect(find(StartTimer)).not.toBeNull();
    pass(200_000);
    expect(app.rows(TABLE_NAME.CurrentTimer)).toEqual([]);
    tapSlowly(card(0));
    expect(openSet()).toBe('Присед: Подход 2 из 3');
  });

  it('taken in the rest of another exercise, opens at its turn and not where it was looked at', () => {
    openCard(squat);
    open();
    complete();
    app.seed({
      [TABLE_NAME.WorkoutSets]: app
        .rows(TABLE_NAME.WorkoutSets)
        .filter(({ workoutExerciseId }) => workoutExerciseId === plank)
        .map((set) => ({ ...set, isDone: true, doneAt: TEST_NOW })),
      [TABLE_NAME.CurrentTimer]: [makeRestTimer({ setId: setId(2, 0), restEndsAt: testIsoAt(90) })],
    });
    tapSlowly(card(0));
    tapSlowly(PART_TEST_ID.row(within(0, Rows), 2));
    expect(openSet()).toBe('Присед: Подход 3 из 3');
    tapSlowly(TakeExercise);
    expect(openSet()).toBe('Становая: Подход 1 из 3');
    expect(find(Complete)).not.toBeNull();
  });

  it('closed and then opened again, goes on with the turn and not where it was left', () => {
    openCard(squat);
    open();
    complete();
    tapSlowly(card(0));
    tapSlowly(PART_TEST_ID.row(within(0, Rows), 2));
    expect(openSet()).toBe('Присед: Подход 3 из 3');
    tapSlowly(card(2));
    tapSlowly(card(0));
    expect(openSet()).toBe('Становая: Подход 1 из 3');
  });

  it('another exercise of it is a line, which spreads out beside the open set and folds again', () => {
    openCard(squat);
    open();
    expect(labelOf(byTestId(card(1)))).toBe(
      'Б. Становая тяга, сделано 0 из 3 подходов. Все подходы: Подход 1: 80×8; Подход 2: 80×8; Подход 3: 80×8',
    );
    tapSlowly(card(1));
    expect(openSet()).toBe('Присед: Подход 1 из 3');
    expect(byTestId(card(1)).contains(byTestId(within(1, Rows)))).toBe(true);
    expect(find(within(1, Menu))).not.toBeNull();
    tapSlowly(PART_TEST_ID.toggle(within(1, Rows)));
    expect(find(within(1, Rows))).toBeNull();
    expect(openSet()).toBe('Присед: Подход 1 из 3');
  });

  it('a set of the one that is spread opens it, and so does one more', () => {
    openCard(squat);
    open();
    tapSlowly(card(1));
    tapSlowly(PART_TEST_ID.row(within(1, Rows), 1));
    expect(openSet()).toBe('Становая: Подход 2 из 3');
    tapSlowly(card(0));
    tapSlowly(PART_TEST_ID.add(within(0, Rows)));
    expect(openSet()).toBe('Присед: Подход 1 из 4');
    expect(head()).toBe('Суперсет, осталось 4 круга');
  });

  it('a finished exercise is a line too, while the other goes on', () => {
    app.seed({
      [TABLE_NAME.WorkoutSets]: app
        .rows(TABLE_NAME.WorkoutSets)
        .filter(({ workoutExerciseId }) => workoutExerciseId === squat)
        .map((set) => ({ ...set, isDone: true, doneAt: TEST_NOW })),
    });
    open();
    expect(openSet()).toBe('Становая: Подход 1 из 3');
    expect(labelOf(byTestId(card(0)))).toContain('А. Присед, сделано 3 из 3 подходов');
    complete();
    expect(openSet()).toBe('Становая: Подход 2 из 3');
    expect(byTestId(RestOpen).textContent).toBe('Отдых после круга');
  });

  it('after a start of the app goes on with half a round done, and with the rest after one', () => {
    openCard(squat);
    open();
    complete();
    restart();
    expect(openSet()).toBe('Становая: Подход 1 из 3');
    complete();
    restart();
    expect(openSet()).toBe('Присед: Подход 2 из 3');
    expect(byTestId(RestOpen).textContent).toBe('Отдых после круга');
    tapSlowly(RestEnd);
    complete();
    expect(openSet()).toBe('Становая: Подход 2 из 3');
    expect(find(Rest)).toBeNull();
  });

  it('a number that changes draws its own exercise only', () => {
    openCard(squat);
    open();
    const rendered: string[] = [];
    const detach = attachRenderSink((name) => rendered.push(name));
    tap(`${SET}-reps-more`);
    detach();
    expect(rendered.filter((name) => /Card|Member/.test(name))).toEqual(['SupersetMember']);
  });
});

describe('a superset made of an exercise that is begun, two sets of its four done', () => {
  beforeEach(() => {
    openCard(seedCard(app, 0, SQUAT.slug, [...SETS, [80, 8]]));
    seedCard(app, 1, DEADLIFT.slug, SETS);
    seedTimedCard(app, 2, [{ timeSec: 20 }]);
    open();
    complete();
    complete();
  });
  const join = () => {
    tapSlowly(Menu);
    tapSlowly(SupersetWith);
    tapSlowly(partner(1));
    expect(openSet()).toBe('Присед: Подход 3 из 4');
  };

  it('goes on with it after another exercise was looked at, and rests only after the round', () => {
    tapSlowly(RestEnd);
    join();
    tapSlowly(card(2));
    expect(openSet()).toBe('Планка: Подход 1');
    tapSlowly(card(0));
    expect(openSet()).toBe('Присед: Подход 3 из 4');
    restart();
    expect(openSet()).toBe('Присед: Подход 3 из 4');
    complete();
    expect(openSet()).toBe('Становая: Подход 1 из 3');
    expect(find(Rest)).toBeNull();
    // In the middle of a round it is the other one's turn, wherever the user looked.
    tapSlowly(card(2));
    tapSlowly(card(0));
    expect(openSet()).toBe('Становая: Подход 1 из 3');
    restart();
    expect(openSet()).toBe('Становая: Подход 1 из 3');
    complete();
    expect(byTestId(RestOpen).textContent).toBe('Отдых после круга');
    expect(openSet()).toBe('Присед: Подход 4 из 4');
  });

  it('while its rest runs the bar of the rest leads to it too', () => {
    join();
    tapSlowly(card(2));
    tapSlowly(RestOpen);
    expect(openSet()).toBe('Присед: Подход 3 из 4');
    restart();
    expect(openSet()).toBe('Присед: Подход 3 из 4');
  });

  it('nor does a set of another exercise done since move the turn', () => {
    tapSlowly(RestEnd);
    tapSlowly(card(1));
    complete();
    tapSlowly(RestEnd);
    tapSlowly(card(0));
    tapSlowly(Menu);
    tapSlowly(SupersetWith);
    tapSlowly(partner(2));
    tapSlowly(card(2));
    tapSlowly(card(0));
    expect(openSet()).toBe('Присед: Подход 3 из 4');
  });
});

describe('a superset of two exercises with a time', () => {
  beforeEach(() => {
    const plank = seedTimedCard(app, 0, [{ timeSec: 20 }, { timeSec: 20 }]);
    const second = seedTimedCard(app, 1, [{ timeSec: 20 }, { timeSec: 20 }]);
    seedSuperset(app, [plank, second]);
  });

  it('begins nothing by itself: after a set, after a round, and with one exercise left', () => {
    open();
    for (const [done, opened, rests] of [
      ['Планка: Подход 1 из 2', 1, false],
      ['Планка: Подход 1 из 2', 0, true],
      ['Планка: Подход 2 из 2', 1, false],
    ] as const) {
      expect(openSet()).toBe(done);
      tapSlowly(StartTimer);
      pass(30_000);
      expect(find(RunningTime)).toBeNull();
      expect(byTestId(card(opened)).contains(byTestId(StartTimer))).toBe(true);
      expect(find(Rest) !== null).toBe(rests);
      if (rests) {
        // The end of the rest leads to nothing either.
        pass(200_000);
        expect(byTestId(RestOpen).textContent).toBe('Отдых окончен');
        expect(find(RunningTime)).toBeNull();
      }
    }
  });

  it('one that runs keeps the other waiting, whose numbers may be set', () => {
    open();
    tapSlowly(StartTimer);
    tapSlowly(card(1));
    tapSlowly(PART_TEST_ID.row(within(1, Rows), 0));
    expect(find(StartTimer)).toBeNull();
    expect(byTestId(Locked).textContent).toContain('Идёт подход · Планка');
    tap(`${SET}-timeSec-more`);
    expect(app.rows(TABLE_NAME.WorkoutSets).find(({ id }) => id === setId(1, 0))?.timeSec).toBe(25);
    tapSlowly(ToTimer);
    expect(byTestId(card(0)).contains(byTestId(StopTimer))).toBe(true);
  });

  it('after a start of the app the one that runs is open', () => {
    open();
    tapSlowly(StartTimer);
    pass(30_000);
    tapSlowly(StartTimer);
    pass(6000);
    restart();
    expect(byTestId(card(1)).contains(byTestId(RunningTime))).toBe(true);
  });
});

it('the rest is called after the round only while its exercise is in a superset', () => {
  const squat = seedCard(app, 0, SQUAT.slug, SETS, [0]);
  const deadlift = seedCard(app, 1, DEADLIFT.slug, SETS, [0]);
  seedSuperset(app, [squat, deadlift]);
  app.seed({
    [TABLE_NAME.CurrentTimer]: [makeRestTimer({ setId: setId(1, 0), restEndsAt: testIsoAt(90) })],
  });
  open();
  expect(byTestId(RestOpen).textContent).toBe('Отдых после круга');
  expect(labelOf(byTestId(RestOpen))).toBe('Отдых после круга. Открыть: Становая тяга');
  tapSlowly(Menu);
  tapSlowly(EXERCISE_LIST_TEST_ID.Remove);
  expect(find(TOAST_TEST_ID)?.textContent).toContain('Убрано: Присед');
  expect(byTestId(RestOpen).textContent).toBe('Отдых · Становая тяга');
  tapSlowly(PART_TEST_ID.action(TOAST_TEST_ID));
  expect(byTestId(RestOpen).textContent).toBe('Отдых после круга');
});
