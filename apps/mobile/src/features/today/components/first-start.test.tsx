import {
  APP_ROUTES,
  PROGRAM_TEST_ID,
  TABLE_NAME,
  TODAY_TEST_ID,
  WORKOUT_TEST_ID,
  PROGRAM_STATUS,
} from '@setvik/shared/model';
import { makeProgram, makeProgramWorkout, makeSettings } from '@setvik/shared/testing';
import { router } from 'expo-router';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PART_TEST_ID, TOAST_TEST_ID } from '@/components/ui';
import { DOUBLE_TAP_MS } from '@/components/ui/use-one-at-a-time';
import { WorkoutScreen } from '@/features/workout';
import { SHIPPED_CATALOG } from '@/lib/db/shipped-catalog';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { restartIds } from '@/testing/counted-ids';
import { mountWithToasts } from '@/testing/mount-with-toasts';
import { stopPhoneTime } from '@/testing/phone-time';
import type { Mounted } from '@/testing/render-harness';
import { gesturesOn, labelOf } from '@/testing/screen-gestures';

import { TodayScreen } from './today-screen';

// The first start: «Сегодня» while there is no program (requirements 5.1), and the first workout of a ready program,
// over the real dispatcher, SQLite and catalog.

vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));

const { ChooseReady, CreateFirst, Ready, ready } = PROGRAM_TEST_ID;
const { First, Program, Start: StartProgram } = TODAY_TEST_ID;
const { Start, Complete, Set: SET } = WORKOUT_TEST_ID;

let app: AppHarness;
let m: Mounted;
const { find, byTestId, tap, tapTwice, typeIn } = gesturesOn(() => document.body);
const tapSlowly = (id: string) => {
  tap(id);
  act(() => {
    vi.advanceTimersByTime(DOUBLE_TAP_MS);
  });
};
const isInactive = () => byTestId(Complete).getAttribute('aria-disabled') === 'true';

beforeEach(() => {
  stopPhoneTime();
  restartIds();
  router.navigate = vi.fn();
  app = startAppHarness(SHIPPED_CATALOG);
  app.seed({ [TABLE_NAME.UserSettings]: [makeSettings()] });
  m = mountWithToasts(<TodayScreen />);
});
afterEach(() => {
  m.unmount();
  app.stop();
  vi.useRealTimers();
  vi.mocked(router.push).mockReset();
});

describe('«С чего начнём?»', () => {
  it('has the three ways, and stands only while there is no program', () => {
    const buttons = [...byTestId(First).querySelectorAll('[role="button"], button')];
    expect(buttons.map(labelOf)).toEqual([
      'Выбрать готовую программу',
      'Собрать свою программу',
      'Просто начать тренировку',
    ]);
    expect(document.body.textContent).not.toContain('Пустая тренировка');
    act(() => {
      app.seed({
        [TABLE_NAME.Programs]: [makeProgram()],
        [TABLE_NAME.ProgramWorkouts]: [makeProgramWorkout()],
      });
    });
    expect(find(First)).toBeNull();
    expect(document.body.textContent).toContain('Пустая тренировка');
  });

  it('a ready program is taken once for two fast taps and is the workout of today; «Отменить»', () => {
    tapSlowly(ChooseReady);
    tapTwice(ready('full-body-3x5'));
    expect(app.rows(TABLE_NAME.Programs)).toMatchObject([{ status: PROGRAM_STATUS.Active }]);
    expect([find(Ready), find(First)]).toEqual([null, null]);
    expect(find(Program)).not.toBeNull();
    tap(PART_TEST_ID.action(TOAST_TEST_ID));
    expect(app.rows(TABLE_NAME.Programs)).toEqual([]);
    expect(find(First)).not.toBeNull();
  });

  it('«Собрать свою программу» makes one, and opens it in its tab with its name to type, once', () => {
    tapTwice(CreateFirst);
    const [program, ...others] = app.rows(TABLE_NAME.Programs);
    expect([program?.name, others]).toEqual(['Программа 1', []]);
    expect(vi.mocked(router.navigate).mock.calls).toEqual([
      [APP_ROUTES.newProgram(program?.id ?? '')],
    ]);
  });
});

describe('the first workout of a ready program', () => {
  const startOf = (slug: string) => {
    tapSlowly(ChooseReady);
    tapSlowly(ready(slug));
    tapSlowly(StartProgram);
    m.unmount();
    m = mountWithToasts(<WorkoutScreen />);
  };

  it('has the sets without a weight, and «Готово» waits for it', () => {
    startOf('full-body-3x5');
    expect(find(Start)).toBeNull();
    const [first] = app.rows(TABLE_NAME.WorkoutSets);
    expect(first).toMatchObject({ weight: null, reps: 5 });
    expect(isInactive()).toBe(true);
    typeIn(`${SET}-weight-field`, '60');
    expect(isInactive()).toBe(false);
  });

  it('waits for no added weight in an exercise with the own weight of the body', () => {
    startOf('full-body-bodyweight');
    expect(app.rows(TABLE_NAME.WorkoutExercises)).toContainEqual(
      expect.objectContaining({ position: 0, type: 'bodyweight' }),
    );
    expect(isInactive()).toBe(false);
  });
});
