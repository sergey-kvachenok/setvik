import { COMMAND_KIND } from '@setvik/shared/commands';
import {
  EXERCISE_TYPE,
  LOCALE,
  namedExerciseOf,
  TABLE_NAME,
  WEIGHT_UNIT,
  EXERCISE_LIST_TEST_ID,
  WORKOUT_TEST_ID,
} from '@setvik/shared/model';
import {
  makeCatalog,
  makeExercise,
  makeHistory,
  makeProgram,
  makeProgramExercise,
  makeProgramWorkout,
  makeSettings,
  makeWorkout,
  makeWorkoutExercise,
  makeWorkoutSet,
  type PastCard,
  pastWorkoutId,
  SQUAT,
  testUuid,
} from '@setvik/shared/testing';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PART_TEST_ID, TOAST_TEST_ID } from '@/components/ui';
import { DOUBLE_TAP_MS } from '@/components/ui/use-one-at-a-time';
import { TodayScreen } from '@/features/today';
import { createSqliteReadModel } from '@/lib/db/sqlite-read-model';
import { failingDb } from '@/lib/db/testing/failing-db';
import { registerHistory } from '@/lib/store/history-reader';
import { openSettingsDb } from '@/lib/store/testing/harness';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { restartIds } from '@/testing/counted-ids';
import { mountWithToasts } from '@/testing/mount-with-toasts';
import type { Mounted } from '@/testing/render-harness';
import { gesturesOn } from '@/testing/screen-gestures';
import { stopPhoneTime } from '@/testing/phone-time';

import { forgetWorkoutUi } from '../hooks/workout-ui-store';
import { WorkoutScreen } from './workout-screen';

// «Прошлый раз» on the open card (requirements 3.2, 5.2), over the real dispatcher and SQLite.

const reportError = vi.hoisted(() => vi.fn());
vi.mock('@/lib/errors/error-sink', async (original) => ({
  ...(await original<object>()),
  reportError,
}));
vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));

const { LastTime, Maximum, Foot, Rows, Complete } = WORKOUT_TEST_ID;
const { Exercises, UserSettings, WorkoutExercises, WorkoutSets, Workouts } = TABLE_NAME;
const OWN = makeExercise({ weightUnit: WEIGHT_UNIT.Kg });
const SECOND = testUuid(710);
const CARD = makeWorkoutExercise({ weightUnit: WEIGHT_UNIT.Kg });

let app: AppHarness;
let disk: ReturnType<typeof failingDb>;
/** Every query of the history, in order. */
let asked: string[];
let m: Mounted | null;
const { find, byTestId, tap, touch, enter } = gesturesOn(() => document.body);
const WEIGHT = `${WORKOUT_TEST_ID.Set}-weight`;
const BUBBLE = PART_TEST_ID.bubble(LastTime);
const line = () => find(LastTime)?.textContent ?? null;
const shown = () => find(BUBBLE)?.textContent ?? null;
/** What the hint says, opened when it was not. */
const lastTime = () => {
  if (find(BUBBLE) === null) tapSlowly(LastTime);
  return [line(), shown()];
};

const later = () => {
  act(() => {
    vi.advanceTimersByTime(DOUBLE_TAP_MS);
  });
};
const tapSlowly = (id: string) => {
  tap(id);
  later();
};
const show = (screen = <WorkoutScreen />) => {
  m?.unmount();
  m = mountWithToasts(screen);
};
const spread = () => {
  tapSlowly(PART_TEST_ID.toggle(Foot));
};
const past = (localDay: string, sets: PastCard['sets'], settings: PastCard['settings'] = {}) => ({
  workout: { localDay },
  cards: [
    { key: OWN.id, isOwn: true, sets, settings: { weightUnit: WEIGHT_UNIT.Kg, ...settings } },
  ],
});

beforeEach(() => {
  stopPhoneTime();
  reportError.mockReset();
  restartIds();
  forgetWorkoutUi();
  const db = openSettingsDb();
  asked = [];
  disk = failingDb({
    ...db,
    all: (sql, values) => {
      if (/JOIN|EXISTS/.test(sql)) asked.push(sql);
      return db.all(sql, values);
    },
  });
  app = startAppHarness(makeCatalog(1, SQUAT), disk);
  m = null;
  app.seed({
    [UserSettings]: [makeSettings()],
    [Workouts]: [makeWorkout()],
    [Exercises]: [OWN],
    [WorkoutExercises]: [CARD],
    [WorkoutSets]: [0, 1, 2].map((position) =>
      makeWorkoutSet({ id: testUuid(701 + position), position, weight: 60, reps: 8 }),
    ),
  });
});
afterEach(() => {
  m?.unmount();
  app.stop();
  vi.useRealTimers();
});

describe('what the line says', () => {
  it('is the last finished workout, over the spread sets only', () => {
    const times = [
      past('2026-01-03', [
        { weight: 100, reps: 5 },
        { weight: 90, reps: 8 },
      ]),
      past('2026-01-01', [{ weight: 140, reps: 5 }]),
    ];
    app.seed(makeHistory(times));
    show();
    expect(line()).toBeNull();
    spread();
    expect(lastTime()).toEqual(['Прошлый раз, 3 янв', '100×5 · 90×8']);
  });

  it('is the last time of this workout of the program for an exercise it was made of', () => {
    const [LEGS, ROW] = [testUuid(410), testUuid(500)];
    const ofLegs = {
      programWorkoutId: LEGS,
      programWorkoutName: 'Ноги А',
      programName: 'Мой сплит',
    };
    const there = past('2026-01-02', [{ weight: 100, reps: 5 }], { programExerciseId: ROW });
    app.seed(
      makeHistory([
        { ...there, workout: { ...there.workout, ...ofLegs } },
        past('2026-01-04', [{ weight: 140, reps: 5 }]),
      ]),
    );
    app.seed({
      [Workouts]: [makeWorkout(ofLegs)],
      [TABLE_NAME.Programs]: [makeProgram()],
      [TABLE_NAME.ProgramWorkouts]: [makeProgramWorkout({ id: LEGS })],
      [TABLE_NAME.ProgramExercises]: [
        makeProgramExercise({ id: ROW, programWorkoutId: LEGS, exerciseId: OWN.id }),
      ],
      [WorkoutExercises]: [{ ...CARD, programExerciseId: ROW }],
    });
    show();
    spread();
    expect(lastTime()).toEqual(['Прошлый раз, 2 янв', '100×5']);
    // Put in by hand, it is an exercise of any workout.
    act(() => {
      app.seed({ [WorkoutExercises]: [CARD] });
    });
    expect(lastTime()).toEqual(['Прошлый раз, 4 янв', '140×5']);
  });

  it('is in the units of the card, of another year with its year, and «—» for a set not done', () => {
    app.seed(
      makeHistory([
        past(
          '2025-11-05',
          [
            { weight: 1, reps: 1, doneAt: null },
            { weight: 225, reps: 5 },
            null,
            { weight: 220, reps: 4 },
          ],
          {
            weightUnit: WEIGHT_UNIT.Lb,
          },
        ),
      ]),
    );
    show();
    spread();
    // By the step of 2.5 kg.
    expect(lastTime()).toEqual(['Прошлый раз, 5 ноя 2025', '— · 102,5×5 · — · 100×4']);
    act(() => {
      app.seed({ [UserSettings]: [makeSettings({ locale: LOCALE.En })] });
    });
    expect(lastTime()).toEqual(['Last time, Nov 5, 2025', '— · 102.5×5 · — · 100×4']);
  });

  it('is not drawn again by a number that changes under it', () => {
    app.seed(makeHistory([past('2026-01-03', [{ weight: 100, reps: 5 }])]));
    show();
    spread();
    m?.reset();
    tapSlowly(PART_TEST_ID.more(WEIGHT));
    expect(m?.renders.get('WorkoutCard')).toBe(1);
    expect(m?.renders.get('LastTime')).toBeUndefined();
  });

  it('shows its sets by a tap; another tap, or a touch anywhere, closes them, and that touch does what it does', () => {
    app.seed(makeHistory([past('2026-01-03', [{ weight: 100, reps: 5 }])]));
    show();
    spread();
    /** With the finger, which the tap of `gesturesOn` leaves out. */
    const press = (id: string) => {
      touch(id, 'touchstart');
      touch(id, 'touchend');
      tapSlowly(id);
    };
    const isExpanded = () => byTestId(LastTime).getAttribute('aria-expanded');
    expect([shown(), isExpanded()]).toEqual([null, 'false']);
    m?.reset();
    press(LastTime);
    expect([shown(), isExpanded()]).toEqual(['100×5', 'true']);
    expect(m?.renders.size).toBe(0);
    press(LastTime);
    expect([shown(), isExpanded()]).toEqual([null, 'false']);
    press(LastTime);
    touch(BUBBLE, 'touchstart');
    expect(shown()).toBeNull();
    press(LastTime);
    expect(shown()).toBe('100×5');
    press(PART_TEST_ID.more(WEIGHT));
    expect(shown()).toBeNull();
    expect(byTestId(`${WEIGHT}-field`).getAttribute('value')).toBe('62,5');
  });

  it('is not there without a finished workout, or with one of another type only', () => {
    app.seed(
      makeHistory([
        past('2026-01-03', [{ weight: 10, reps: 5 }], { type: EXERCISE_TYPE.Bodyweight }),
      ]),
    );
    show();
    spread();
    expect(find(Rows)).not.toBeNull();
    expect(line()).toBeNull();
  });
});

describe('the history', () => {
  const gestures = () => {
    spread();
    tapSlowly(Complete);
    enter(`${WORKOUT_TEST_ID.Set}-weight-field`, '65');
    spread();
    tapSlowly(PART_TEST_ID.add(Rows));
  };

  it('is read once for each exercise after a start of the app, as its card first opens', () => {
    const ofSquat = { workout: {}, cards: [{ key: SQUAT.slug, sets: [{ weight: 120, reps: 3 }] }] };
    app.seed(makeHistory([past('2026-01-03', [{ weight: 100, reps: 5 }]), ofSquat]));
    app.seed({
      [WorkoutExercises]: [
        makeWorkoutExercise({
          id: SECOND,
          position: 1,
          ...namedExerciseOf(SQUAT.slug, false),
          weightUnit: WEIGHT_UNIT.Kg,
        }),
      ],
      [WorkoutSets]: [
        makeWorkoutSet({ id: testUuid(711), workoutExerciseId: SECOND, weight: 60, reps: 8 }),
      ],
    });
    asked.length = 0;
    // Its times and its strongest set: one statement each.
    const [first, both] = [2, 4];
    const openBoth = () => {
      show();
      expect(asked).toHaveLength(first);
      gestures();
      expect(lastTime()).toEqual(['Прошлый раз, 3 янв', '100×5']);
      expect(asked).toHaveLength(first);
      tapSlowly(EXERCISE_LIST_TEST_ID.card(1));
      expect(asked).toHaveLength(both);
      tapSlowly(EXERCISE_LIST_TEST_ID.card(0));
      tapSlowly(EXERCISE_LIST_TEST_ID.card(1));
      tapSlowly(PART_TEST_ID.more(WEIGHT));
      expect(asked).toHaveLength(both);
    };
    openBoth();
    // The app was killed: nothing of it is left but the database.
    m?.unmount();
    m = null;
    forgetWorkoutUi();
    registerHistory(createSqliteReadModel(disk));
    asked.length = 0;
    openBoth();
  });

  it('is read again after «Завершить», and after a change of the history', () => {
    app.seed(makeHistory([past('2026-01-03', [{ weight: 100, reps: 5 }])]));
    show();
    spread();
    expect(lastTime()).toEqual(['Прошлый раз, 3 янв', '100×5']);
    tapSlowly(Complete);
    tapSlowly(WORKOUT_TEST_ID.Finish);
    tapSlowly(PART_TEST_ID.action(WORKOUT_TEST_ID.FinishSheet));
    show(<TodayScreen />);
    tapSlowly(WORKOUT_TEST_ID.Start);
    show();
    tapSlowly(EXERCISE_LIST_TEST_ID.Add);
    tapSlowly(EXERCISE_LIST_TEST_ID.FoldAll);
    tapSlowly(EXERCISE_LIST_TEST_ID.offered(OWN.id));
    // It starts from the best time, one set, and the last one is what was just finished.
    tapSlowly(Complete);
    expect(lastTime()).toEqual(['Прошлый раз, 5 янв', '60×8']);
    // Rows that come from no command: a restore from a file.
    act(() => {
      app.seed(makeHistory([past('2026-01-06', [{ weight: 70, reps: 5 }])], 5));
    });
    m?.unmount();
    show();
    expect(lastTime()).toEqual(['Прошлый раз, 6 янв', '70×5']);
  });

  it('follows a correction of a past set on the open card, and one that is added and deleted there', () => {
    app.seed(makeHistory([past('2026-01-03', [{ weight: 100, reps: 5 }])]));
    // The ids makeHistory gives them.
    const [cardId, setId] = [testUuid(8_000_100), testUuid(8_000_101)];
    const shownNow = () => [find(Maximum)?.textContent, lastTime()];
    show();
    spread();
    expect(shownNow()).toEqual(['Расч. максимум 112,5 кг', ['Прошлый раз, 3 янв', '100×5']]);
    act(() => {
      app.dispatch({
        kind: COMMAND_KIND.EditPastSet,
        payload: { id: setId, weight: 104 },
      });
      app.dispatch({
        kind: COMMAND_KIND.AddPastSet,
        payload: ({ newId }) => ({ id: newId(), workoutExerciseId: cardId }),
      });
    });
    expect(shownNow()).toEqual(['Расч. максимум 117 кг', ['Прошлый раз, 3 янв', '104×5 · 104×5']]);
    act(() => {
      app.dispatch({
        kind: COMMAND_KIND.DeletePastSet,
        payload: { id: setId },
      });
    });
    expect(shownNow()).toEqual(['Расч. максимум 117 кг', ['Прошлый раз, 3 янв', '104×5']]);
  });

  it('follows a delete of a past workout on the open card, and its «Отменить»', () => {
    app.seed(
      makeHistory([
        past('2026-01-03', [{ weight: 100, reps: 5 }]),
        past('2026-01-01', [{ weight: 90, reps: 8 }]),
      ]),
    );
    show();
    spread();
    const shownNow = () => [line(), find(Maximum)?.textContent];
    const withBoth = ['Прошлый раз, 3 янв', 'Расч. максимум 112,5 кг'];
    expect(shownNow()).toEqual(withBoth);
    m?.reset();
    act(() => {
      app.dispatch({ kind: COMMAND_KIND.DeleteWorkout, payload: { id: pastWorkoutId(0) } });
    });
    expect(shownNow()).toEqual(['Прошлый раз, 1 янв', 'Расч. максимум 111,5 кг']);
    // Besides the message, the open card alone follows it, and none of its sets.
    expect(m?.renders).toEqual(
      new Map([
        ['LastTime', 1],
        ['MaximumLine', 1],
        ['ToastHost', 1],
      ]),
    );
    tapSlowly(PART_TEST_ID.action(TOAST_TEST_ID));
    expect(shownNow()).toEqual(withBoth);
  });

  it('that cannot be read is said once, and the workout goes on without the line', () => {
    app.seed(makeHistory([past('2026-01-03', [{ weight: 100, reps: 5 }])]));
    disk.failOnce('JOIN');
    show();
    spread();
    expect(line()).toBeNull();
    tapSlowly(Complete);
    spread();
    expect(find(Rows)).not.toBeNull();
    expect(line()).toBeNull();
    expect(reportError).toHaveBeenCalledExactlyOnceWith(
      'history_read',
      expect.any(String),
      expect.any(Error),
    );
  });
});
