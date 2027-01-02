import { COMMAND_KIND } from '@setvik/shared/commands';
import { TABLE_NAME, EXERCISE_LIST_TEST_ID, WORKOUT_TEST_ID } from '@setvik/shared/model';
import {
  DEADLIFT,
  makeCatalog,
  makeRestTimer,
  makeSettings,
  makeSetTimer,
  makeWorkout,
  PLANK,
  SQUAT,
  TEST_ID,
  TEST_NOW,
  testIsoAt,
} from '@setvik/shared/testing';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DOUBLE_TAP_MS } from '@/components/ui/use-one-at-a-time';
import { failingDb } from '@/lib/db/testing/failing-db';
import { attachRenderSink } from '@/lib/perf/render-probe';
import { systemClock } from '@/lib/runtime/system-clock';
import { openSettingsDb } from '@/lib/store/testing/harness';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { layOut } from '@/testing/layout';
import { mountWithToasts } from '@/testing/mount-with-toasts';
import type { Mounted } from '@/testing/render-harness';
import { gesturesOn, labelOf } from '@/testing/screen-gestures';
import { seedCard, seedTimedCard, setId } from '@/testing/workout-cards';

import { forgetWorkoutUi, openCard } from '../hooks/workout-ui-store';
import { TimerZero } from './timer-zero';
import { WorkoutScreen } from './workout-screen';

// The exercises of the running workout in another order, dragged by ⠿ (requirements 5.2), over the real
// dispatcher and SQLite. The open one is 400 high here and the others 60. How a finger meets the scroll view
// of the phone, a device says.

vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));
vi.mock('@/lib/timer-signal/timer-signal-module', () => ({
  timerSignal: { hasSounded: () => true, stop: () => undefined, follow: () => undefined },
}));
vi.mock('expo-router', async () => {
  const { useFocusEffect } = await import('@/testing/screen-focus');
  return { useFocusEffect, router: { dismissTo: () => undefined }, Redirect: () => null };
});

const { Menu, card, handle } = EXERCISE_LIST_TEST_ID;
const { Set: SET, Complete, Rest, RestOpen, RestTime, RunningTime } = WORKOUT_TEST_ID;
const [OPEN, LOW] = [400, 60];
const CATALOG = makeCatalog(1, SQUAT, DEADLIFT, PLANK);
const THREE = [
  [80, 8],
  [80, 8],
  [80, 8],
] as const;

let app: AppHarness;
let disk: ReturnType<typeof failingDb>;
let m: Mounted;
let squat: string;
let deadlift: string;
let plank: string;
const { find, byTestId, all, tap, typeIn, drag } = gesturesOn(() => document.body);

const pass = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};
const start = () => {
  app = startAppHarness(CATALOG, disk, systemClock);
};
const open = () => {
  m = mountWithToasts(
    <>
      <WorkoutScreen />
      <TimerZero />
    </>,
  );
  // The heights are told in a later task.
  pass(1);
};
/** The exercises as they stand on the screen: the open one in capitals. */
const shown = () =>
  all('exercises-card-').map((element) => {
    const isOpen = element.querySelector(`[data-testid="${Menu}"]`) !== null;
    const name = ['Присед', 'Становая', 'Планка'].find((one) =>
      (isOpen ? element.textContent : (labelOf(element) ?? '')).includes(one),
    );
    return isOpen ? name?.toUpperCase() : name;
  });
/** The same as the database has it. */
const stored = () =>
  app
    .rows(TABLE_NAME.WorkoutExercises)
    .toSorted((a, b) => (a.position ?? 9) - (b.position ?? 9))
    .map(({ id, position }) => [id, position]);
const timer = () => app.rows(TABLE_NAME.CurrentTimer);
/** A set of the workout is done. */
const beginPlank = () => {
  seedTimedCard(app, 2, [{ timeSec: 20, isDone: true }, { timeSec: 20 }]);
};
/** Drags the exercise at a place by its handle and lets it go. */
const move = (place: number, by: number) => {
  const finger = drag(handle(place));
  finger.by(0, by);
  finger.up();
  pass(DOUBLE_TAP_MS);
};

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse(TEST_NOW) });
  layOut((element) => {
    const isOfOne = element.querySelectorAll('[data-testid^="exercises-handle-"]').length === 1;
    const isOpen = element.querySelector(`[data-testid="${Menu}"]`) !== null;
    return { width: 300, height: isOfOne ? (isOpen ? OPEN : LOW) : 0 };
  });
  forgetWorkoutUi();
  disk = failingDb(openSettingsDb());
  start();
  app.seed({
    [TABLE_NAME.UserSettings]: [makeSettings()],
    [TABLE_NAME.Workouts]: [makeWorkout()],
  });
  squat = seedCard(app, 0, SQUAT.slug, THREE);
  deadlift = seedCard(app, 1, DEADLIFT.slug, THREE);
  plank = seedTimedCard(app, 2, [{ timeSec: 20 }, { timeSec: 20 }]);
});
afterEach(() => {
  m.unmount();
  app.stop();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('a drag by ⠿', () => {
  it('puts the first last, the last first and a neighbour beside it, and each order is saved', () => {
    beginPlank();
    openCard(plank);
    open();
    expect(shown()).toEqual(['Присед', 'Становая', 'ПЛАНКА']);
    move(0, 1000);
    expect(shown()).toEqual(['Становая', 'ПЛАНКА', 'Присед']);
    expect(stored()).toEqual([
      [deadlift, 0],
      [plank, 1],
      [squat, 2],
    ]);
    move(2, -1000);
    expect(shown()).toEqual(['Присед', 'Становая', 'ПЛАНКА']);
    // Past the middle of the neighbour, where it would be joined with it (superset-drag.test.tsx).
    move(0, 80);
    expect(shown()).toEqual(['Становая', 'Присед', 'ПЛАНКА']);
    expect(stored()).toEqual([
      [deadlift, 0],
      [squat, 1],
      [plank, 2],
    ]);
  });

  it('back to its own place is no command', () => {
    open();
    const before = app.store.getState();
    move(1, 20);
    const finger = drag(handle(1));
    finger.by(0, 500);
    finger.by(0, -500);
    finger.up();
    expect(app.store.getState()).toBe(before);
    expect(shown()).toEqual(['ПРИСЕД', 'Становая', 'Планка']);
  });

  it('a finger beside the handle drags nothing, and the handle opens nothing', () => {
    openCard(plank);
    open();
    const finger = drag(card(0));
    finger.by(0, 1000);
    finger.up();
    tap(handle(0));
    expect(shown()).toEqual(['Присед', 'Становая', 'ПЛАНКА']);
  });

  it('has a name for TalkBack, open and closed, and the exercise is said as before', () => {
    open();
    expect([0, 1, 2].map((place) => labelOf(byTestId(handle(place))))).toEqual([
      'Перетащить',
      'Перетащить',
      'Перетащить',
    ]);
    expect(labelOf(byTestId(card(1)))).toBe('Становая тяга, сделано 0 из 3 подходов');
  });

  it('passes one that was taken out with done sets by', () => {
    app.dispatch({
      kind: COMMAND_KIND.CompleteWorkoutSet,
      payload: { id: setId(1, 0), doneAt: TEST_NOW },
    });
    openCard(squat);
    app.dispatch({ kind: COMMAND_KIND.RemoveWorkoutExercise, payload: { id: deadlift } });
    open();
    expect(shown()).toEqual(['ПРИСЕД', 'Планка']);
    move(1, -1000);
    expect(shown()).toEqual(['Планка', 'ПРИСЕД']);
    expect(stored()).toEqual([
      [plank, 0],
      [squat, 1],
      [deadlift, null],
    ]);
  });

  it('that cannot be saved goes back, and it is said', () => {
    open();
    disk.failOnce(`INTO ${TABLE_NAME.WorkoutExercises}`);
    move(0, 1000);
    expect(shown()).toEqual(['ПРИСЕД', 'Становая', 'Планка']);
    expect(document.body.textContent).toContain('Не получилось, ничего не изменено');
  });

  it('stands after a restart of the app', () => {
    open();
    move(0, 1000);
    m.unmount();
    app.stop();
    forgetWorkoutUi();
    start();
    open();
    expect(shown().map((name) => name?.toLowerCase())).toEqual(['становая', 'планка', 'присед']);
  });

  it('draws no exercise per move of the finger, and only the dragged one as it is lifted', () => {
    open();
    const drawn: string[] = [];
    const detach = attachRenderSink((name) => drawn.push(name));
    const finger = drag(handle(1));
    expect(drawn).toEqual(['WorkoutCard']);
    drawn.length = 0;
    // 60 moves, over the open exercise and back over the last one.
    for (let step = 0; step < 30; step += 1) finger.by(0, -10);
    for (let step = 0; step < 30; step += 1) finger.by(0, 12);
    expect(drawn).toEqual([]);
    finger.cancel();
    detach();
  });
});

describe('before a set is done', () => {
  it('the exercise dragged to the first place opens, whichever is open', () => {
    openCard(squat);
    open();
    move(2, -1000);
    expect(shown()).toEqual(['ПЛАНКА', 'Присед', 'Становая']);
    // To the first place from right under it too.
    move(1, -1000);
    expect(shown()).toEqual(['ПРИСЕД', 'Планка', 'Становая']);
  });

  it('no other drag opens one: the first dragged down, or one to a place further on', () => {
    openCard(plank);
    open();
    // Past the next one, which is the first then.
    move(0, 80);
    expect(shown()).toEqual(['Становая', 'Присед', 'ПЛАНКА']);
    move(1, 1000);
    expect(shown()).toEqual(['Становая', 'ПЛАНКА', 'Присед']);
  });

  it('none opens while a set runs, nor when the order was not saved', () => {
    app.seed({ [TABLE_NAME.CurrentTimer]: [makeSetTimer({ setId: setId(2, 0) })] });
    openCard(plank);
    open();
    move(1, -1000);
    expect(shown()).toEqual(['Становая', 'Присед', 'ПЛАНКА']);
    m.unmount();
    app.dispatch({ kind: COMMAND_KIND.DropTimedSet, payload: { id: setId(2, 0) } });
    open();
    disk.failOnce(`INTO ${TABLE_NAME.WorkoutExercises}`);
    move(1, -1000);
    expect(shown()).toEqual(['Становая', 'Присед', 'ПЛАНКА']);
  });
});

describe('what a drag leaves with its exercise', () => {
  it('the open one stays open with its set, dragged itself or passed by another', () => {
    openCard(deadlift);
    open();
    tap(Complete);
    pass(DOUBLE_TAP_MS);
    const page = () => byTestId(SET).firstElementChild?.textContent;
    const before = page();
    move(1, -1000);
    expect(shown()).toEqual(['СТАНОВАЯ', 'Присед', 'Планка']);
    move(2, -1000);
    expect(shown()).toEqual(['Планка', 'СТАНОВАЯ', 'Присед']);
    expect(page()).toBe(before);
  });

  it('the one that is open because the turn is in it stays open when another gets before it', () => {
    seedCard(app, 0, SQUAT.slug, THREE, [0]);
    open();
    expect(shown()).toEqual(['ПРИСЕД', 'Становая', 'Планка']);
    move(1, -1000);
    expect(shown()).toEqual(['Становая', 'ПРИСЕД', 'Планка']);
  });

  it('a number that is being typed is taken', () => {
    open();
    typeIn(`${SET}-weight-field`, '85');
    move(0, 1000);
    expect(app.store.getState().workoutSets[setId(0, 0)]?.weight).toBe(85);
    expect(shown()).toEqual(['Становая', 'Планка', 'ПРИСЕД']);
  });

  it('a rest goes on: the same row, and its bar with the same time', () => {
    const [set] = app.rows(TABLE_NAME.WorkoutSets).filter(({ id }) => id === setId(0, 0));
    if (set === undefined) throw new Error('no set');
    app.seed({
      [TABLE_NAME.WorkoutSets]: [{ ...set, isDone: true, doneAt: TEST_NOW }],
      [TABLE_NAME.CurrentTimer]: [makeRestTimer({ setId: setId(0, 0), restEndsAt: testIsoAt(90) })],
    });
    open();
    const row = timer();
    const before = [byTestId(RestOpen).textContent, byTestId(RestTime).textContent];
    const finger = drag(handle(0));
    finger.by(0, 1000);
    finger.up();
    expect(timer()).toEqual(row);
    expect([byTestId(RestOpen).textContent, byTestId(RestTime).textContent]).toEqual(before);
    pass(30_000);
    expect(byTestId(RestTime).textContent).toBe('1:00');
  });

  it('after its last set the turn goes on in the new order', () => {
    app.seed({ [TABLE_NAME.UserSettings]: [makeSettings({ restTimerEnabled: false })] });
    openCard(squat);
    open();
    // The deadlift goes last: after the squat comes the plank.
    move(1, 1000);
    THREE.forEach(() => {
      tap(Complete);
      pass(DOUBLE_TAP_MS);
    });
    expect(shown()).toEqual(['Присед', 'ПЛАНКА', 'Становая']);
  });
});

describe('a set that runs', () => {
  const startAt = (sec: number) => {
    app.seed({
      [TABLE_NAME.CurrentTimer]: [
        makeSetTimer({ setId: setId(2, 0), setStartsAt: testIsoAt(sec) }),
      ],
    });
  };
  const doneSets = () =>
    app
      .rows(TABLE_NAME.WorkoutSets)
      .filter(({ doneAt }) => doneAt !== null)
      .map(({ id, timeSec, doneAt }) => [id, timeSec, doneAt]);

  it('runs on through a drag of its exercise', () => {
    startAt(0);
    openCard(plank);
    open();
    const row = timer();
    move(2, -1000);
    expect(shown()).toEqual(['ПЛАНКА', 'Присед', 'Становая']);
    expect(timer()).toEqual(row);
    expect(find(RunningTime)).not.toBeNull();
  });

  it('that closes its exercise at 0 ends the drag of it: nothing stays lifted, and the order as it was', () => {
    app.dispatch({ kind: COMMAND_KIND.DeleteWorkoutSet, payload: { id: setId(2, 1) } });
    startAt(0);
    openCard(plank);
    open();
    const finger = drag(handle(2));
    finger.by(0, -1000);
    expect(shown()).toEqual(['Присед', 'Становая', 'ПЛАНКА']);
    pass(21_000);
    expect(doneSets()).toEqual([[setId(2, 0), 20, testIsoAt(20)]]);
    expect(shown()).toEqual(['ПРИСЕД', 'Становая', 'Планка']);
    expect(byTestId(card(0)).style.borderStyle).toBe('solid');
    move(2, -1000);
    expect(shown()).toEqual(['Планка', 'ПРИСЕД', 'Становая']);
  });

  it('that opens another exercise at 0 ends the drag of that one: its ⠿ is another from then on', () => {
    app.dispatch({ kind: COMMAND_KIND.DeleteWorkoutSet, payload: { id: setId(2, 1) } });
    startAt(0);
    openCard(plank);
    open();
    const finger = drag(handle(0));
    finger.by(0, 1000);
    expect(shown()).toEqual(['Присед', 'Становая', 'ПЛАНКА']);
    pass(21_000);
    expect(doneSets()).toEqual([[setId(2, 0), 20, testIsoAt(20)]]);
    finger.by(0, 100);
    finger.up();
    expect(shown()).toEqual(['ПРИСЕД', 'Становая', 'Планка']);
    expect(stored()).toEqual([
      [squat, 0],
      [deadlift, 1],
      [plank, 2],
    ]);
    // Nothing is held any more: the next drag is one of its own.
    move(2, -1000);
    expect(shown()).toEqual(['Планка', 'ПРИСЕД', 'Становая']);
  });

  it.each([
    ['its own exercise', 2, -1000, ['ПЛАНКА', 'Присед', 'Становая']],
    ['another one', 0, 1000, ['Становая', 'ПЛАНКА', 'Присед']],
  ])('is recorded at 0 while the finger holds %s, and the drag goes on', (_, place, by, after) => {
    startAt(0);
    openCard(plank);
    open();
    const finger = drag(handle(place));
    finger.by(0, by / 2);
    pass(21_000);
    expect(doneSets()).toEqual([[setId(2, 0), 20, testIsoAt(20)]]);
    expect(find(Rest)).not.toBeNull();
    finger.by(0, by / 2);
    finger.up();
    expect(shown()).toEqual(after);
    expect(doneSets()).toHaveLength(1);
    expect(app.rows(TABLE_NAME.Workouts)).toMatchObject([{ id: TEST_ID.Workout }]);
  });
});
