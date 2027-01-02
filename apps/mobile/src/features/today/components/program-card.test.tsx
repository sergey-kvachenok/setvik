import { COMMAND_KIND } from '@setvik/shared/commands';
import {
  APP_ROUTES,
  EXERCISE_LIST_TEST_ID,
  LOCALE,
  type Locale,
  TABLE_NAME,
  TODAY_TEST_ID,
  WORKOUT_TEST_ID,
} from '@setvik/shared/model';
import {
  DEADLIFT,
  makeCatalog,
  makeHistory,
  makeProgramExercise,
  makeProgramExerciseSet,
  makeSettings,
  type PastCard,
  pastWorkoutId,
  PLANK,
  SQUAT,
  testUuid,
} from '@setvik/shared/testing';
import { router } from 'expo-router';
import { act } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PART_TEST_ID, TOAST_TEST_ID } from '@/components/ui';
import { DOUBLE_TAP_MS } from '@/components/ui/use-one-at-a-time';
import { WorkoutScreen } from '@/features/workout';
import { countingDb } from '@/lib/db/testing/counting-db';
import { failingDb } from '@/lib/db/testing/failing-db';
import { openSettingsDb } from '@/lib/store/testing/harness';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { restartIds } from '@/testing/counted-ids';
import { mountWithToasts } from '@/testing/mount-with-toasts';
import { stopPhoneTime } from '@/testing/phone-time';
import type { Mounted } from '@/testing/render-harness';
import { gesturesOn, labelOf } from '@/testing/screen-gestures';
import { FULL_BODY, seedPrograms, SPLIT, SPLIT_WORKOUTS } from '@/testing/seed-programs';

import { TodayScreen } from './today-screen';

// The workout of the active program on «Сегодня» (requirements 5.1, 3.2), over the real dispatcher and SQLite. The
// active program has four workouts and «Верх А», the second one, is next; «Верх Б» has no exercises.

const reportError = vi.hoisted(() => vi.fn());
vi.mock('@/lib/errors/error-sink', async (original) => ({
  ...(await original<object>()),
  reportError,
}));
vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));

const { Program, Label, Name, Back, Exercises, Last, Start, AddExercises, day } = TODAY_TEST_ID;
const [LEGS_A = '', UPPER_A = '', LEGS_B = '', UPPER_B = ''] = SPLIT_WORKOUTS.map(({ id }) => id);
/** The squats of «Верх А» and of «Ноги А», and what stands after them in «Верх А». */
const [ROW, OTHER_ROW, SECOND_ROW] = [testUuid(500), testUuid(501), testUuid(502)];

let counted: ReturnType<typeof countingDb>;
let disk: ReturnType<typeof failingDb>;
let app: AppHarness;
let m: Mounted | null;
let returned: (() => void)[];
const { find, byTestId, tap, tapTwice } = gesturesOn(() => document.body);
const textOf = (id: string) => find(id)?.textContent ?? null;
const shown = () => [textOf(Label), textOf(Name)];
const pass = (ms = DOUBLE_TAP_MS) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};
const tapSlowly = (id: string) => {
  tap(id);
  pass();
};
const open = () => {
  m?.unmount();
  m = mountWithToasts(<TodayScreen />);
};
const run = (input: Parameters<AppHarness['dispatch']>[0]) => {
  act(() => {
    expect(app.dispatch(input).ok).toBe(true);
  });
};
/** The app comes back to the front as many hours later. */
const comeBack = (hours: number) => {
  act(() => {
    vi.setSystemTime(Date.now() + hours * 3_600_000);
    for (const tell of returned) tell();
  });
};

const kg = (weight: number, reps: number) => ({ weight, weightUnit: 'kg' as const, reps });
/** `count` sets of its own for a row, all alike. */
const ownSets = (rowId: string, first: number, count: number, set: object) =>
  Array.from({ length: count }, (_, position) =>
    makeProgramExerciseSet({
      id: testUuid(first + position),
      programExerciseId: rowId,
      position,
      ...set,
    }),
  );
/** A finished workout from one of the program, with the squats of a row there. */
const past = (
  localDay: string,
  programWorkoutId: string,
  programExerciseId: string,
  sets: PastCard['sets'],
) => ({
  workout: {
    localDay,
    programWorkoutId,
    programWorkoutName: 'Верх А',
    programName: 'Мой сплит',
  },
  cards: [{ key: SQUAT.slug, sets, settings: { programExerciseId } }],
});
/** The sets of the running workout, by the exercises and their places. */
const begun = () => {
  const now = app.rows(TABLE_NAME.Workouts).find(({ state }) => state === 'running');
  const cards = app
    .rows(TABLE_NAME.WorkoutExercises)
    .filter(({ workoutId }) => workoutId === now?.id)
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  const sets = [...app.rows(TABLE_NAME.WorkoutSets)].sort((a, b) => a.position - b.position);
  return cards.map(({ id, numbersFrom }) => [
    numbersFrom,
    ...sets
      .filter(({ workoutExerciseId }) => workoutExerciseId === id)
      .map(({ weight, reps, timeSec }) => timeSec ?? `${String(weight)}×${String(reps)}`),
  ]);
};
const speak = (locale: Locale) => {
  app.seed({ [TABLE_NAME.UserSettings]: [makeSettings({ locale })] });
};

beforeEach(() => {
  stopPhoneTime();
  reportError.mockReset();
  restartIds();
  returned = [];
  let state: AppStateStatus = 'active';
  vi.spyOn(AppState, 'currentState', 'get').mockImplementation(() => state);
  vi.spyOn(AppState, 'addEventListener').mockImplementation((_event, listener) => {
    const tell = () => {
      for (const next of ['background', 'active'] as const) {
        state = next;
        (listener as (now: AppStateStatus) => void)(next);
      }
    };
    returned.push(tell);
    return { remove: () => (returned = returned.filter((one) => one !== tell)) };
  });
  counted = countingDb(openSettingsDb());
  disk = failingDb(counted);
  app = startAppHarness(makeCatalog(1, SQUAT, DEADLIFT, PLANK), disk);
  m = null;
  seedPrograms(app);
  const row = (id: string, programWorkoutId: string, slug: string, position = 0) =>
    makeProgramExercise({
      id,
      programWorkoutId,
      position,
      exerciseSlug: slug,
      exerciseId: null,
    });
  app.seed({
    [TABLE_NAME.ProgramExercises]: [
      row(ROW, UPPER_A, SQUAT.slug),
      row(SECOND_ROW, UPPER_A, PLANK.slug, 1),
      row(OTHER_ROW, LEGS_A, SQUAT.slug),
      row(testUuid(503), LEGS_B, DEADLIFT.slug),
    ],
    [TABLE_NAME.ProgramExerciseSets]: [
      ...ownSets(ROW, 510, 5, kg(100, 5)),
      ...ownSets(SECOND_ROW, 520, 2, { timeSec: 60 }),
      ...ownSets(OTHER_ROW, 530, 3, kg(60, 12)),
    ],
  });
});
afterEach(() => {
  m?.unmount();
  app.stop();
  vi.mocked(router.push).mockReset();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('the workout of the active program', () => {
  it('is the next one: its name, its exercises in short and «Начать», over «Пустая тренировка»', () => {
    open();
    expect(shown()).toEqual(['Программа «Мой сплит» · по плану', 'Верх А']);
    const names = [...byTestId(Exercises).querySelectorAll('[aria-label]')].map(labelOf);
    expect(names).toEqual(['Присед, 5 × 100×5', 'Планка, 2 × 1:00']);
    expect(byTestId(Program).textContent).toContain('Выберите другой день программы');
    expect(textOf(Start)).toBe('Начать');
    // Nothing was done yet, so there is no line of the last time.
    expect([find(Last), find(AddExercises)]).toEqual([null, null]);
    expect(find(WORKOUT_TEST_ID.Start)).not.toBeNull();
  });

  it('offers no other day in a program of one workout, until it has another', () => {
    run({ kind: COMMAND_KIND.DeleteProgramWorkout, payload: { id: testUuid(421) } });
    open();
    run({ kind: COMMAND_KIND.ActivateProgram, payload: { id: FULL_BODY.id } });
    expect(shown()).toEqual(['Программа «Фулбади» · по плану', 'Фулбади А']);
    expect(find(day(testUuid(420)))).not.toBeNull();
    expect(byTestId(Program).textContent).not.toContain('Выберите другой день программы');
    run({
      kind: COMMAND_KIND.AddProgramWorkout,
      payload: { id: testUuid(422), programId: FULL_BODY.id, name: 'Фулбади Б' },
    });
    expect(byTestId(Program).textContent).toContain('Выберите другой день программы');
  });

  it('is of the program that became active once the active one went to the archive', () => {
    open();
    run({ kind: COMMAND_KIND.ArchiveProgram, payload: { id: SPLIT.id } });
    expect(shown()).toEqual(['Программа «Фулбади» · по плану', 'Фулбади А']);
    expect(textOf(Program)).not.toContain('Мой сплит');
  });

  it('stands in a strip of the round, each of which says in words what its colour does', () => {
    app.seed({
      [TABLE_NAME.ProgramWorkouts]: SPLIT_WORKOUTS.map((row, at) => ({
        ...row,
        isNext: at === 2,
        isDoneInRound: at === 0,
      })),
    });
    open();
    const segments = SPLIT_WORKOUTS.map(({ id }) => byTestId(day(id)));
    expect(segments.map(labelOf)).toEqual([
      'Ноги А, сделана в этом круге',
      'Верх А, пропущена в этом круге',
      'Ноги Б, следующая',
      'Верх Б, впереди',
    ]);
    expect(segments.map((one) => one.getAttribute('aria-selected'))).toEqual([
      'false',
      'false',
      'true',
      'false',
    ]);
  });

  it.each([
    [LOCALE.En, ['Program “Мой сплит” · as planned', 'Start', 'Empty workout', 'Верх А, next']],
    [
      LOCALE.Pl,
      ['Program „Мой сплит” · zgodnie z planem', 'Zacznij', 'Pusty trening', 'Верх А, następny'],
    ],
  ])('speaks the language of the app: %s', (locale, said) => {
    speak(locale);
    open();
    const empty = labelOf(byTestId(WORKOUT_TEST_ID.Start));
    expect([textOf(Label), textOf(Start), empty, labelOf(byTestId(day(UPPER_A)))]).toEqual(said);
  });

  it('has no exercises: it says so, and opens it in the tab «Программа» over the program, once', () => {
    open();
    tapSlowly(day(UPPER_B));
    expect(textOf(Exercises)).toBe('В этой тренировке пока нет упражнений.');
    expect(find(Start)).toBeNull();
    expect(textOf(AddExercises)).toBe('Добавить упражнения');
    tapTwice(AddExercises);
    expect(vi.mocked(router.push).mock.calls).toEqual([
      [APP_ROUTES.programWorkout(UPPER_B), { withAnchor: true }],
    ]);
  });

  it('is not there while a workout runs', () => {
    open();
    tapSlowly(WORKOUT_TEST_ID.Start);
    expect([find(Program), find(WORKOUT_TEST_ID.Start)]).toEqual([null, null]);
    expect(find(WORKOUT_TEST_ID.Running)).not.toBeNull();
  });
});

describe('another workout of the program for today', () => {
  it('is chosen in the strip, and «Вернуть» or a tap on the next one gives that one back', () => {
    open();
    for (const back of [Back, day(UPPER_A)]) {
      tapSlowly(day(LEGS_A));
      expect(shown()).toEqual(['Программа «Мой сплит» · выбрана на сегодня', 'Ноги А']);
      expect(byTestId(day(LEGS_A)).getAttribute('aria-selected')).toBe('true');
      expect(byTestId(Program).textContent).toContain('По плану «Верх А»');
      expect(labelOf(byTestId(Back))).toBe('Вернуть «Верх А»');
      tapSlowly(back);
      expect(shown()).toEqual(['Программа «Мой сплит» · по плану', 'Верх А']);
    }
    // It is only shown: no command.
    expect(app.applied()).toBe(0);
  });

  it('begins, the round goes on after it, and the choice is forgotten', () => {
    open();
    tapSlowly(day(LEGS_B));
    tapTwice(Start);
    pass();
    expect(app.rows(TABLE_NAME.Workouts)).toMatchObject([
      { state: 'running', programWorkoutId: LEGS_B, programWorkoutName: 'Ноги Б' },
    ]);
    expect(vi.mocked(router.push).mock.calls).toEqual([[APP_ROUTES.workout()]]);
    const [workout] = app.rows(TABLE_NAME.Workouts);
    run({ kind: COMMAND_KIND.CancelWorkout, payload: { id: workout!.id } });
    expect(shown()).toEqual(['Программа «Мой сплит» · по плану', 'Верх А']);
  });

  it('is forgotten on another day, and not on the same one', () => {
    open();
    tapSlowly(day(LEGS_B));
    comeBack(0);
    expect(textOf(Name)).toBe('Ноги Б');
    comeBack(24);
    expect(textOf(Name)).toBe('Верх А');
  });

  it('is of the day of the tap, also when midnight has passed with the screen in front', () => {
    open();
    vi.setSystemTime(Date.now() + 24 * 3_600_000);
    tapSlowly(day(LEGS_B));
    expect(textOf(Name)).toBe('Ноги Б');
    comeBack(0);
    expect(textOf(Name)).toBe('Ноги Б');
    comeBack(24);
    expect(textOf(Name)).toBe('Верх А');
  });

  it('draws the two segments that changed and no exercise, and asks for the zone once a tap', () => {
    open();
    const zone = vi.spyOn(Intl, 'DateTimeFormat');
    for (const id of [LEGS_A, LEGS_B, UPPER_A]) {
      m?.reset();
      zone.mockClear();
      tapSlowly(day(id));
      expect(m?.renders).toEqual(
        new Map([
          ['RoundSegment', 2],
          ['DayExercises', 2],
        ]),
      );
      expect(zone).toHaveBeenCalledTimes(1);
    }
    // A render that no tap asked for does not ask for it.
    zone.mockClear();
    run({
      kind: COMMAND_KIND.MakeProgramWorkoutNext,
      payload: { id: LEGS_A },
    });
    expect(textOf(Name)).toBe('Ноги А');
    expect(zone).not.toHaveBeenCalled();
  });

  it('is forgotten once another program was active, and by a new start of the screen', () => {
    const activate = (id: string) => {
      run({ kind: COMMAND_KIND.ActivateProgram, payload: { id } });
    };
    open();
    tapSlowly(day(LEGS_B));
    activate(FULL_BODY.id);
    expect(shown()).toEqual(['Программа «Фулбади» · по плану', 'Фулбади А']);
    activate(SPLIT.id);
    expect(textOf(Name)).toBe('Верх А');
    tapSlowly(day(LEGS_B));
    open();
    expect(textOf(Name)).toBe('Верх А');
  });

  it('is forgotten when it is gone, also when it comes back, and when it became the next one', () => {
    open();
    tapSlowly(day(LEGS_B));
    act(() => {
      app.dispatch({ kind: COMMAND_KIND.DeleteProgramWorkout, payload: { id: LEGS_B } });
    });
    expect(shown()).toEqual(['Программа «Мой сплит» · по плану', 'Верх А']);
    tapSlowly(PART_TEST_ID.action(TOAST_TEST_ID));
    expect(find(day(LEGS_B))).not.toBeNull();
    expect(textOf(Name)).toBe('Верх А');
    tapSlowly(day(LEGS_A));
    const makeNext = (id: string) => {
      run({ kind: COMMAND_KIND.MakeProgramWorkoutNext, payload: { id } });
    };
    makeNext(LEGS_A);
    expect(shown()).toEqual(['Программа «Мой сплит» · по плану', 'Ноги А']);
    makeNext(UPPER_A);
    expect(textOf(Name)).toBe('Верх А');
  });
});

describe('the numbers of the last time', () => {
  /** The third of the five sets of «Верх А» was done on the third of January, and six squats elsewhere later. */
  const seedPast = () => {
    app.seed(
      makeHistory([
        past('2026-01-03', UPPER_A, ROW, [null, null, kg(110, 3)]),
        past('2026-01-01', UPPER_A, ROW, [kg(140, 5)]),
        past('2026-01-04', LEGS_A, OTHER_ROW, [kg(70, 12)]),
      ]),
    );
  };

  it('are named with their day, each workout with its own', () => {
    seedPast();
    open();
    expect(textOf(Last)).toBe('Начнём со значений прошлого раза, 3 янв');
    tapSlowly(day(LEGS_A));
    expect(textOf(Last)).toBe('Начнём со значений прошлого раза, 4 янв');
    tapSlowly(day(LEGS_B));
    expect(find(Last)).toBeNull();
  });

  it('are of the time before when a past workout is deleted, until «Отменить»', () => {
    seedPast();
    app.seed(makeHistory([past('2026-01-05', UPPER_A, ROW, [kg(120, 1)])], 10));
    open();
    expect(textOf(Last)).toBe('Начнём со значений прошлого раза, 5 янв');
    run({ kind: COMMAND_KIND.DeleteWorkout, payload: { id: pastWorkoutId(10) } });
    expect(textOf(Last)).toBe('Начнём со значений прошлого раза, 3 янв');
    tapSlowly(PART_TEST_ID.action(TOAST_TEST_ID));
    expect(textOf(Last)).toBe('Начнём со значений прошлого раза, 5 янв');
  });

  it('stand at their places among those of the program, which are as many as it has; never the best', () => {
    seedPast();
    open();
    tap(Start);
    expect(begun()).toEqual([
      ['last', '100×5', '100×5', '110×3', '100×5', '100×5'],
      [null, 60, 60],
    ]);
  });

  it('are of the last time it was done there, also when it was left out since', () => {
    seedPast();
    app.seed(
      makeHistory(
        [
          {
            ...past('2026-01-04', UPPER_A, ROW, []),
            cards: [{ key: PLANK.slug, sets: [{ timeSec: 75 }], settings: { type: 'time' } }],
          },
        ],
        3,
      ),
    );
    open();
    tap(Start);
    expect(begun()).toEqual([
      ['last', '100×5', '100×5', '110×3', '100×5', '100×5'],
      ['last', 75, 60],
    ]);
  });

  it('are read once: the days for the screen, and the sets by one start of all the exercises', () => {
    seedPast();
    counted.reset();
    open();
    expect(counted.byOp()).toEqual({ 'select workouts': 1 });
    for (const id of [LEGS_A, LEGS_B, UPPER_A]) tapSlowly(day(id));
    expect(counted.statements()).toBe(1);
    const asked = vi.spyOn(disk, 'all');
    tap(Start);
    expect(begun()).toHaveLength(2);
    // The two exercises and all their sets of every time there was.
    const ofProgram = () =>
      asked.mock.calls.filter(
        ([sql]) => sql.includes('JOIN') && sql.includes('program_workout_id = '),
      );
    expect(ofProgram()).toHaveLength(1);
    // The screen that opens has them: the workout that began is none of the past.
    m?.unmount();
    m = mountWithToasts(<WorkoutScreen />);
    tapSlowly(PART_TEST_ID.toggle(WORKOUT_TEST_ID.Foot));
    expect(textOf(WORKOUT_TEST_ID.LastTime)).toBe('Прошлый раз, 3 янв');
    tapSlowly(WORKOUT_TEST_ID.LastTime);
    expect(textOf(PART_TEST_ID.bubble(WORKOUT_TEST_ID.LastTime))).toBe('— · — · 110×3');
    tapSlowly(EXERCISE_LIST_TEST_ID.card(1));
    expect(ofProgram()).toHaveLength(1);
  });

  it('that cannot be read are not named, which is reported once, and nothing begins', () => {
    seedPast();
    disk.failOnce('DISTINCT');
    open();
    tapSlowly(day(LEGS_A));
    expect(find(Last)).toBeNull();
    expect(reportError).toHaveBeenCalledTimes(1);
    tapSlowly(day(UPPER_A));
    disk.failOnce('JOIN');
    tapSlowly(Start);
    expect(app.rows(TABLE_NAME.Workouts).filter(({ state }) => state === 'running')).toEqual([]);
    expect(router.push).not.toHaveBeenCalled();
    expect(textOf(TOAST_TEST_ID)).toContain('Не получилось, ничего не изменено');
    // The next tap reads it again.
    tapSlowly(Start);
    expect(begun()[0]?.[0]).toBe('last');
  });
});
