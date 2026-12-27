import {
  EXERCISE_TYPE,
  SET_TIMER_MODE,
  type SetNumbers,
  TABLE_NAME,
  WORKOUT_TEST_ID,
  type WorkoutExercise,
} from '@tally/shared/model';
import {
  JUMP_ROPE,
  makeCatalog,
  makeCurrentRest,
  makeSettings,
  makeWorkout,
  makeWorkoutExercise,
  makeWorkoutSet,
  PLANK,
  SQUAT,
  TEST_NOW,
  testUuid,
} from '@tally/shared/testing';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PART_TEST_ID } from '@/components/ui';
import { DOUBLE_TAP_MS } from '@/components/ui/use-one-at-a-time';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { restartIds } from '@/testing/counted-ids';
import { mountWithToasts } from '@/testing/mount-with-toasts';
import type { Mounted } from '@/testing/render-harness';
import { gesturesOn } from '@/testing/screen-gestures';
import { seedCard, setId } from '@/testing/workout-cards';

import { forgetWorkoutUi } from '../hooks/workout-ui-store';
import { WorkoutScreen } from './workout-screen';

// The open set of an exercise with a time, before it is done and after (requirements 5.4), over the real
// dispatcher and SQLite.

vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));

const { Set: SET, Complete, Line, Rows, TimerMode, Locked } = WORKOUT_TEST_ID;
const DELETE = PART_TEST_ID.delete(SET);
const TIME = `${SET}-timeSec`;
const DISTANCE = `${SET}-distance`;
const REPS = `${SET}-reps`;
const mode = (value: string) => `${TimerMode}-${value}`;

type Timed = Partial<SetNumbers> & { readonly isDone?: boolean };

let app: AppHarness;
let m: Mounted;
const { find, byTestId, tap, enter } = gesturesOn(() => document.body);
const seedTimed = (card: Partial<WorkoutExercise>, sets: readonly Timed[], place = 0) => {
  const id = testUuid(600 + place);
  app.seed({
    [TABLE_NAME.WorkoutExercises]: [
      makeWorkoutExercise({
        id,
        position: place,
        exerciseId: null,
        exerciseSlug: PLANK.slug,
        type: EXERCISE_TYPE.Time,
        ...card,
      }),
    ],
    [TABLE_NAME.WorkoutSets]: sets.map(({ isDone = false, ...numbers }, position) =>
      makeWorkoutSet({
        weight: null,
        reps: null,
        ...numbers,
        id: testUuid(610 + position),
        workoutExerciseId: id,
        position,
        doneAt: isDone ? TEST_NOW : null,
      }),
    ),
  });
};
const seedCardio = (...sets: readonly Timed[]) => {
  seedTimed(
    {
      exerciseSlug: JUMP_ROPE.slug,
      type: EXERCISE_TYPE.Cardio,
      recordsDistance: true,
      recordsTime: true,
    },
    sets,
  );
};
const open = () => {
  m = mountWithToasts(<WorkoutScreen />);
};
const stored = () =>
  [...app.rows(TABLE_NAME.WorkoutSets)]
    .sort((a, b) => a.position - b.position)
    .map(({ timeSec, distance, doneAt }) => [timeSec, distance, doneAt !== null]);
const isChosen = (value: string) => byTestId(mode(value)).getAttribute('aria-selected') === 'true';
const isInactive = (id: string) => byTestId(id).getAttribute('aria-disabled') === 'true';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  restartIds();
  forgetWorkoutUi();
  app = startAppHarness(makeCatalog(1, SQUAT, PLANK, JUMP_ROPE));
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

describe('a set to be timed', () => {
  it('shows its time, stepped by 5 seconds and never under 5, and nothing to type it or be done with', () => {
    seedTimed({}, [{ timeSec: 20 }, { timeSec: 30 }]);
    open();
    expect(byTestId(SET).textContent).toContain('Подход 1');
    expect(byTestId(TIME).getAttribute('aria-label')).toBe('Время: 0:20');
    for (const id of [`${TIME}-field`, Complete, DELETE]) expect(find(id)).toBeNull();
    tap(PART_TEST_ID.more(TIME));
    expect(byTestId(TIME).textContent).toBe('0:25');
    for (let taps = 0; taps < 6; taps += 1) tap(PART_TEST_ID.less(TIME));
    // Only that set changed.
    expect(stored()).toEqual([
      [5, null, false],
      [30, null, false],
    ]);
  });

  it('without a time shows 0:00', () => {
    seedTimed({}, [{ timeSec: null }]);
    open();
    expect(byTestId(TIME).textContent).toBe('0:00');
  });

  it('switches what its timer does for that exercise of this workout only', () => {
    seedTimed({}, [{ timeSec: 20 }]);
    open();
    expect([isChosen(SET_TIMER_MODE.Planned), isChosen(SET_TIMER_MODE.UntilStopped)]).toEqual([
      true,
      false,
    ]);
    tap(mode(SET_TIMER_MODE.UntilStopped));
    expect(isChosen(SET_TIMER_MODE.UntilStopped)).toBe(true);
    expect(app.rows(TABLE_NAME.WorkoutExercises)).toMatchObject([{ timerMode: 'until_stopped' }]);
    expect(app.rows(TABLE_NAME.ExerciseEdits)).toEqual([]);
  });

  it('of cardio has its other numbers in rows, typed or stepped, and its time by a minute', () => {
    seedCardio({ timeSec: 600 });
    open();
    tap(PART_TEST_ID.more(TIME));
    enter(`${DISTANCE}-field`, '2,5');
    expect(stored()).toEqual([[660, 2.5, false]]);
    // A set that is not done may lose it again.
    enter(`${DISTANCE}-field`, '');
    expect(stored()).toEqual([[660, null, false]]);
    expect(find(REPS)).toBeNull();
  });

  it('is only looked at while another exercise rests', () => {
    seedCard(app, 0, SQUAT.slug, [[80, 8]], [0]);
    seedTimed({}, [{ timeSec: 20 }], 1);
    app.seed({ [TABLE_NAME.CurrentRest]: [makeCurrentRest({ setId: setId(0, 0) })] });
    open();
    tap(WORKOUT_TEST_ID.card(1));
    expect(find(Locked)).not.toBeNull();
    expect(find(TimerMode)).toBeNull();
    expect((byTestId(`${TIME}-field`) as HTMLInputElement).value).toBe('0:20');
  });
});

describe('a timed set that is done', () => {
  const openFirst = () => {
    for (const id of [PART_TEST_ID.toggle(Line), PART_TEST_ID.row(Rows, 0)]) {
      tap(id);
      act(() => {
        vi.advanceTimersByTime(DOUBLE_TAP_MS);
      });
    }
  };

  it('is corrected as any other, with «Сохранить» and nothing to time it again', () => {
    seedTimed({}, [{ timeSec: 20, isDone: true }, { timeSec: 30 }]);
    open();
    openFirst();
    expect(byTestId(Complete).textContent).toBe('Сохранить');
    expect(find(TimerMode)).toBeNull();
    expect(find(DELETE)).not.toBeNull();
    tap(PART_TEST_ID.more(TIME));
    enter(`${TIME}-field`, '');
    expect(stored()).toEqual([
      [25, null, true],
      [30, null, false],
    ]);
  });

  it('of cardio without its distance waits for it: its time is corrected, «Сохранить» is inactive', () => {
    seedCardio({ timeSec: 600, isDone: true }, { timeSec: 600 });
    open();
    openFirst();
    expect(isInactive(Complete)).toBe(true);
    tap(PART_TEST_ID.less(TIME));
    expect(stored()[0]).toEqual([540, null, true]);
    enter(`${DISTANCE}-field`, '2');
    expect(isInactive(Complete)).toBe(false);
    // Now that it is there it stays.
    enter(`${DISTANCE}-field`, '');
    expect(stored()[0]).toEqual([540, 2, true]);
  });
});
