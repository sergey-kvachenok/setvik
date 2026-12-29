import { PROGRAM_TEST_ID, TABLE_NAME } from '@tally/shared/model';
import { testUuid } from '@tally/shared/testing';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TOAST_TEST_ID } from '@/components/ui';
import { DOUBLE_TAP_MS } from '@/components/ui/use-one-at-a-time';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { restartIds } from '@/testing/counted-ids';
import { layOut } from '@/testing/layout';
import { mountWithToasts } from '@/testing/mount-with-toasts';
import type { Mounted } from '@/testing/render-harness';
import { gesturesOn, labelOf } from '@/testing/screen-gestures';
import { seedPrograms, SPLIT, SPLIT_WORKOUTS } from '@/testing/seed-programs';

import { ProgramScreen } from './program-screen';

// The workouts of a program, added and dragged by ⠿ (requirements 6.1), over the real dispatcher and SQLite.
// Each is 80 high here.

vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));

const { AddWorkout, handle, workout } = PROGRAM_TEST_ID;
const HIGH = 80;
const [LEGS_A = '', UPPER_A = '', LEGS_B = '', UPPER_B = ''] = SPLIT_WORKOUTS.map(({ id }) => id);

let app: AppHarness;
let m: Mounted;
const { byTestId, all, tap, tapTwice, drag, find } = gesturesOn(() => m.container);
const shown = () => all('program-workout-').map(labelOf);
const stored = () =>
  app
    .rows(TABLE_NAME.ProgramWorkouts)
    .filter(({ programId }) => programId === SPLIT.id)
    .toSorted((a, b) => a.position - b.position)
    .map(({ name, isNext }) => (isNext ? `${name} *` : name));
const pass = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};
/** Drags a workout by its handle and lets it go. */
const move = (id: string, by: number) => {
  const finger = drag(handle(id));
  finger.by(0, by);
  finger.up();
  pass(DOUBLE_TAP_MS);
};

beforeEach(() => {
  vi.useFakeTimers();
  layOut((element) => {
    const isOfOne = element.querySelectorAll('[data-testid^="program-handle-"]').length === 1;
    return { width: 300, height: isOfOne ? HIGH : 0 };
  });
  restartIds();
  app = startAppHarness();
  seedPrograms(app);
  m = mountWithToasts(<ProgramScreen />);
  // The heights are told in a later task.
  pass(1);
});
afterEach(() => {
  m.unmount();
  app.stop();
  vi.useRealTimers();
});

it('a workout says all of itself to TalkBack, is no button, and its handle has a name', () => {
  expect(shown()).toEqual([
    'Ноги А, Пусто',
    'Следующая, Верх А, Пусто',
    'Ноги Б, Пусто',
    'Верх Б, Пусто',
  ]);
  expect(byTestId(workout(LEGS_A)).getAttribute('role')).toBeNull();
  expect(labelOf(byTestId(handle(LEGS_A)))).toBe('Перетащить');
});

describe('a drag by ⠿', () => {
  it('stores the new order, and «Следующая» stays with its workout', () => {
    move(UPPER_A, 1000);
    expect(stored()).toEqual(['Ноги А', 'Ноги Б', 'Верх Б', 'Верх А *']);
    move(UPPER_B, -1000);
    expect(stored()).toEqual(['Верх Б', 'Ноги А', 'Ноги Б', 'Верх А *']);
    expect(shown().at(-1)).toBe('Следующая, Верх А, Пусто');
    expect(find(TOAST_TEST_ID)).toBeNull();
  });

  it('back to its own place is no command', () => {
    const before = app.store.getState();
    move(LEGS_B, 10);
    expect(app.store.getState()).toBe(before);
  });
});

describe('«+ Тренировка»', () => {
  it('adds one empty workout at the end for two fast taps, and draws no other again', () => {
    m.reset();
    tapTwice(AddWorkout);
    expect(stored()).toEqual(['Ноги А', 'Верх А *', 'Ноги Б', 'Верх Б', 'Тренировка 5']);
    expect(shown().at(-1)).toBe('Тренировка 5, Пусто');
    expect(m.renders.get('ProgramWorkoutCard')).toBe(1);
    expect(byTestId(PROGRAM_TEST_ID.Circle).textContent).toBe(
      '5 тренировок по кругу · ещё 1 программа',
    );
    pass(DOUBLE_TAP_MS);
    tap(AddWorkout);
    expect(stored().at(-1)).toBe('Тренировка 6');
    expect(byTestId(workout(testUuid(602)))).toBeTruthy();
  });
});
