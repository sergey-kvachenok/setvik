import { TABLE_NAME, EXERCISE_LIST_TEST_ID, WORKOUT_TEST_ID } from '@setvik/shared/model';
import {
  DEADLIFT,
  makeCatalog,
  makeSettings,
  makeWorkout,
  SQUAT,
  TEST_NOW,
} from '@setvik/shared/testing';
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { PART_TEST_ID, TOAST_TEST_ID } from '@/components/ui';
import { DOUBLE_TAP_MS } from '@/components/ui/use-one-at-a-time';
import { openSettingsDb } from '@/lib/store/testing/harness';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { restartIds } from '@/testing/counted-ids';
import { mountWithToasts } from '@/testing/mount-with-toasts';
import type { Mounted } from '@/testing/render-harness';
import { gesturesOn, labelOf } from '@/testing/screen-gestures';
import { seedCard, seedSuperset, type SetRow } from '@/testing/workout-cards';

import { forgetWorkoutUi } from '../hooks/workout-ui-store';
import { WorkoutScreen } from './workout-screen';

// The warm-up of an exercise on the screen (requirements «5.2а»). What the commands do with it: apply-warm-up.test.ts.

vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));

const { Set: SET, Complete, Line, Rows, PagesBefore, PagesAfter, AddWarmUp } = WORKOUT_TEST_ID;
const { card, Menu, within } = EXERCISE_LIST_TEST_ID;
const LINE = PART_TEST_ID.toggle(Line);
const ADD = PART_TEST_ID.add(Rows);
const DELETE = PART_TEST_ID.delete(SET);
const HUNDRED: readonly SetRow[] = [
  [100, 5],
  [100, 5],
  [100, 5],
];

let app: AppHarness;
let m: Mounted;
const { find, byTestId, tap, typeIn } = gesturesOn(() => document.body);
const tapSlowly = (id: string) => {
  tap(id);
  act(() => {
    vi.advanceTimersByTime(DOUBLE_TAP_MS);
  });
};
const open = () => {
  m = mountWithToasts(<WorkoutScreen />);
};
const title = () =>
  /(Подход|Разминка) \d( из \d)?/.exec(byTestId(SET).textContent)?.[0] ?? 'no title';
const line = () => byTestId(Line).textContent;
const message = () => find(TOAST_TEST_ID)?.textContent;
const dots = () =>
  byTestId(card(0)).querySelector('[aria-label^="сделан"]')?.getAttribute('aria-label');

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse(TEST_NOW) });
  restartIds();
  forgetWorkoutUi();
  app = startAppHarness(makeCatalog(1, SQUAT, DEADLIFT), openSettingsDb());
  app.seed({
    [TABLE_NAME.UserSettings]: [makeSettings()],
    [TABLE_NAME.Workouts]: [makeWorkout()],
  });
});
afterEach(() => {
  m.unmount();
  app.stop();
  vi.useRealTimers();
});

it('«+ Разминка» stands beside «+ Подход» under the spread sets, opens its first set and is gone then', () => {
  seedCard(app, 0, SQUAT.slug, HUNDRED);
  open();
  expect(find(AddWarmUp)).toBeNull();
  tapSlowly(LINE);
  expect([find(ADD), find(AddWarmUp)]).not.toContain(null);
  tapSlowly(AddWarmUp);
  expect([title(), find(AddWarmUp)]).toEqual(['Разминка 1', null]);
  const row = (at: number) => byTestId(PART_TEST_ID.row(Rows, at));
  expect([1, 2, 3, 4].map((at) => row(at).textContent)).toEqual([
    'Р755',
    '11005',
    '21005',
    '31005',
  ]);
  expect(labelOf(row(1))).toMatch(/^Разминка 2: /);
  expect(labelOf(row(2))).toMatch(/^Подход 1: /);
});

it('in the stack each warm-up is a page and a part of the line, and no dot', () => {
  seedCard(app, 0, SQUAT.slug, [[100, 5]]);
  open();
  tapSlowly(AddWarmUp);
  expect([title(), line()]).toEqual(['Разминка 1', 'Р 50×10 · Р 75×5 · 100×5']);
  expect(byTestId(PagesAfter).childElementCount).toBe(2);
  expect(dots()).toBe('сделано 0 из 1 подхода');
  tapSlowly(Complete);
  expect([title(), byTestId(PagesBefore).childElementCount]).toEqual(['Разминка 2', 1]);
  expect(labelOf(byTestId(LINE))).toMatch(
    /^Все подходы: Разминка 1, сделана: 50×10; Разминка 2: 75×5; Подход 1: 100×5$/,
  );
  tapSlowly(Complete);
  expect([title(), dots()]).toEqual(['Подход 1', 'сделано 0 из 1 подхода']);
  // The only working set stays, whatever stands before it.
  expect(find(DELETE)).toBeNull();
});

it('a warm-up that is done is corrected as a set, and named as what it is', () => {
  seedCard(app, 0, SQUAT.slug, HUNDRED);
  open();
  tapSlowly(LINE);
  tapSlowly(AddWarmUp);
  tapSlowly(Complete);
  tapSlowly(LINE);
  tapSlowly(PART_TEST_ID.row(Rows, 0));
  tapSlowly(Complete);
  expect(message()).toBe('Разминка 1 сохранена');
  tapSlowly(LINE);
  tapSlowly(PART_TEST_ID.row(Rows, 3));
  expect(title()).toBe('Подход 2');
});

it('both warm-ups are deleted, and the button is there again', () => {
  seedCard(app, 0, SQUAT.slug, [[100, 5]]);
  open();
  tapSlowly(AddWarmUp);
  tapSlowly(DELETE);
  expect([title(), line()]).toEqual(['Разминка 1', 'Р 75×5 · 100×5']);
  tapSlowly(DELETE);
  expect([title(), find(AddWarmUp) === null, find(DELETE)]).toEqual(['Подход 1', false, null]);
});

it('without a weight, or with one too small, the button is inactive and says why', () => {
  seedCard(app, 0, SQUAT.slug, [[null, null]]);
  open();
  const state = () => [
    byTestId(AddWarmUp).getAttribute('aria-disabled') === 'true',
    labelOf(byTestId(AddWarmUp)),
  ];
  expect(state()).toEqual([true, 'Добавить разминку. Сначала впишите вес']);
  expect(byTestId(card(0)).textContent).toContain('Сначала впишите вес');
  const weigh = (weight: string) => {
    typeIn(`${SET}-weight-field`, weight);
    act(() => {
      (document.activeElement as HTMLElement | null)?.blur();
    });
  };
  weigh('2,5');
  expect(state()).toEqual([true, 'Добавить разминку. Вес слишком маленький для разминки']);
  // As «Готово», it counts the number that is still being typed, and takes it.
  typeIn(`${SET}-weight-field`, '100');
  expect(state()).toEqual([false, 'Добавить разминку']);
  tapSlowly(AddWarmUp);
  expect(line()).toBe('Р 50×10 · Р 75×5 · 100×—');
});

it('in a superset it counts its own, and its rest has the name of its exercise', () => {
  const squat = seedCard(app, 0, SQUAT.slug, HUNDRED);
  const deadlift = seedCard(app, 1, DEADLIFT.slug, HUNDRED);
  seedCard(app, 2, SQUAT.slug, HUNDRED);
  seedSuperset(app, [squat, deadlift]);
  open();
  tapSlowly(LINE);
  // Both have the button while the sets of both are spread.
  tapSlowly(card(1));
  expect(find(within(1, AddWarmUp))).not.toBeNull();
  tapSlowly(AddWarmUp);
  expect(title()).toBe('Разминка 1 из 2');
  tapSlowly(Complete);
  expect(title()).toBe('Разминка 2 из 2');
  expect(byTestId(WORKOUT_TEST_ID.RestOpen).textContent).toBe('Отдых · Присед');
  tapSlowly(card(2));
  expect(byTestId(WORKOUT_TEST_ID.Locked).textContent).toMatch(/^Отдых · Присед\./);
  tapSlowly(WORKOUT_TEST_ID.ToTimer);
  tapSlowly(Complete);
  expect(title()).toBe('Подход 1 из 3');
});

it('an exercise with only its warm-up done says so as it is taken out', () => {
  seedCard(app, 0, SQUAT.slug, [[100, 5]]);
  seedCard(app, 1, DEADLIFT.slug, HUNDRED);
  open();
  tapSlowly(AddWarmUp);
  tapSlowly(Complete);
  tapSlowly(Menu);
  tapSlowly(EXERCISE_LIST_TEST_ID.Remove);
  expect(message()).toContain('Убрано: Присед · разминка сохранится в истории');
});
