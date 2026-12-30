import { TABLE_NAME, EXERCISE_LIST_TEST_ID, WORKOUT_TEST_ID } from '@setvik/shared/model';
import {
  DEADLIFT,
  makeCatalog,
  makeSettings,
  makeWorkout,
  PLANK,
  SQUAT,
  TEST_NOW,
} from '@setvik/shared/testing';
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { PART_TEST_ID, TOAST_TEST_ID } from '@/components/ui';
import { DOUBLE_TAP_MS } from '@/components/ui/use-one-at-a-time';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { layOut } from '@/testing/layout';
import { mountWithToasts } from '@/testing/mount-with-toasts';
import type { Mounted } from '@/testing/render-harness';
import { gesturesOn } from '@/testing/screen-gestures';
import { seedCard, seedSuperset } from '@/testing/workout-cards';

import { forgetWorkoutUi, openCard } from '../hooks/workout-ui-store';
import { WorkoutScreen } from './workout-screen';

// An exercise dragged onto another, and a superset dragged whole (requirements 5.6), over the real dispatcher
// and SQLite. A closed exercise is 60 high here, a closed superset 160, and the open exercise, the last, 400.
// Where a finger means which: sortable-column.test.tsx.

vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));

const { DropTarget, SupersetHead, card, handle } = EXERCISE_LIST_TEST_ID;
const { Set: SET } = WORKOUT_TEST_ID;
const [LOW, SUPERSET, OPEN] = [60, 160, 400];
const SETS = [[80, 8]] as const;

let app: AppHarness;
let m: Mounted;
let ids: Record<'a' | 'b' | 'c' | 'd', string>;
const { find, byTestId, tap, drag } = gesturesOn(() => document.body);
const pass = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};
const open = () => {
  openCard(ids.d);
  m = mountWithToasts(<WorkoutScreen />);
  pass(1);
};
/** The exercises in their order, those of a superset with a plus before them. */
const stored = () =>
  app
    .rows(TABLE_NAME.WorkoutExercises)
    .toSorted((one, other) => (one.position ?? 0) - (other.position ?? 0))
    .map(({ id, isWithPrevious }) => {
      const [name] = Object.entries(ids).find(([, own]) => own === id) ?? ['?'];
      return `${isWithPrevious ? '+' : ''}${name}`;
    })
    .join(' ');
const said = () => find(TOAST_TEST_ID)?.textContent ?? '';

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse(TEST_NOW) });
  layOut((element) => {
    const isOfOne = element.querySelectorAll('[data-testid^="exercises-handle-"]').length === 1;
    const has = (id: string) => element.querySelector(`[data-testid="${id}"]`) !== null;
    if (!isOfOne) return { width: 300, height: 0 };
    return { width: 300, height: has(SupersetHead) ? SUPERSET : has(SET) ? OPEN : LOW };
  });
  forgetWorkoutUi();
  app = startAppHarness(makeCatalog(1, SQUAT, DEADLIFT, PLANK));
  app.seed({
    [TABLE_NAME.UserSettings]: [makeSettings()],
    [TABLE_NAME.Workouts]: [makeWorkout()],
  });
  ids = {
    a: seedCard(app, 0, SQUAT.slug, SETS),
    b: seedCard(app, 1, DEADLIFT.slug, SETS),
    c: seedCard(app, 2, SQUAT.slug, SETS),
    d: seedCard(app, 3, DEADLIFT.slug, SETS),
  };
});
afterEach(() => {
  m.unmount();
  app.stop();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it('an exercise held over the middle of another shows «Суперсет», joins it and opens its first', () => {
  open();
  const finger = drag(handle(0));
  expect(find(DropTarget)).toBeNull();
  finger.by(0, 61);
  expect(byTestId(DropTarget).textContent).toBe('Суперсет');
  finger.up();
  pass(DOUBLE_TAP_MS);
  expect(find(DropTarget)).toBeNull();
  expect(stored()).toBe('a +b c d');
  expect(said()).toContain('Суперсет: Присед + Становая тяга');
  expect(byTestId(card(0)).contains(byTestId(SET))).toBe(true);
  tap(PART_TEST_ID.action(TOAST_TEST_ID));
  expect(stored()).toBe('a b c d');
});

it('over a superset it comes to the end of that one', () => {
  seedSuperset(app, [ids.a, ids.b]);
  open();
  const finger = drag(handle(2));
  finger.by(0, -110);
  expect(find(DropTarget)).not.toBeNull();
  finger.up();
  expect(stored()).toBe('a +b +c d');
});

it('a superset is dragged whole by its head, stays one, and joins nothing on its way', () => {
  seedSuperset(app, [ids.a, ids.b]);
  open();
  const finger = drag(handle(0));
  for (let moved = 0; moved < 60; moved += 1) {
    finger.by(0, 1);
    expect(find(DropTarget)).toBeNull();
  }
  finger.up();
  expect(stored()).toBe('c a +b d');
  // Before a set is done it opens only at the first place.
  expect(byTestId(card(3)).contains(byTestId(SET))).toBe(true);
});

it.each([
  ['opens there at its first exercise before a set is done', false, 0],
  ['leaves the open exercise as it is after one', true, 3],
])('a superset dragged to the first place %s', (_name, isAnyDone, opened) => {
  if (isAnyDone)
    seedCard(
      app,
      0,
      SQUAT.slug,
      [
        [80, 8],
        [80, 8],
      ],
      [0],
    );
  seedSuperset(app, [ids.b, ids.c]);
  open();
  const finger = drag(handle(1));
  finger.by(0, -500);
  finger.up();
  pass(DOUBLE_TAP_MS);
  expect(stored()).toBe('b +c a d');
  expect(byTestId(card(opened)).contains(byTestId(SET))).toBe(true);
});
