import { COMMAND_KIND } from '@setvik/shared/commands';
import {
  EXERCISE_TYPE,
  TABLE_NAME,
  WEIGHT_UNIT,
  EXERCISE_LIST_TEST_ID,
  WORKOUT_TEST_ID,
  type WorkoutExercise,
} from '@setvik/shared/model';
import {
  DEADLIFT,
  makeCatalog,
  makeExerciseEdits,
  makeHistory,
  makeProgram,
  makeProgramExercise,
  makeProgramExerciseSet,
  makeProgramWorkout,
  makeRestTimer,
  makeSetTimer,
  makeSettings,
  makeWorkout,
  makeWorkoutExercise,
  type PastCard,
  pastWorkoutId,
  PLANK,
  SQUAT,
  testIsoAt,
  testUuid,
} from '@setvik/shared/testing';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PART_TEST_ID, TOAST_TEST_ID } from '@/components/ui';
import { DOUBLE_TAP_MS } from '@/components/ui/use-one-at-a-time';
import { countingDb } from '@/lib/db/testing/counting-db';
import { failingDb } from '@/lib/db/testing/failing-db';
import { openSettingsDb } from '@/lib/store/testing/harness';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { restartIds } from '@/testing/counted-ids';
import { mountWithToasts } from '@/testing/mount-with-toasts';
import type { Mounted } from '@/testing/render-harness';
import { gesturesOn, labelOf } from '@/testing/screen-gestures';
import { seedCard, seedSuperset, seedTimedCard, setId, setsStored } from '@/testing/workout-cards';
import { stopPhoneTime } from '@/testing/phone-time';

import { forgetWorkoutUi, openCard } from '../hooks/workout-ui-store';
import { WorkoutScreen } from './workout-screen';

// «⋯» of an exercise in the running workout (requirements 3.2, 5.5), over the real dispatcher and SQLite.

vi.mock('@/lib/errors/error-sink', async (original) => ({
  ...(await original<object>()),
  reportError: vi.fn(),
}));
vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));

const { Menu, MenuSheet, Remove, card } = EXERCISE_LIST_TEST_ID;
const { MenuNote, MenuLocked, numbers } = WORKOUT_TEST_ID;
const LAST = numbers('last');
const BEST = numbers('best');
const PLAN = numbers(null);
const UNDO = PART_TEST_ID.action(TOAST_TEST_ID);
const NEVER = 'Ещё не было тренировок с этим упражнением';

let counted: ReturnType<typeof countingDb>;
let disk: ReturnType<typeof failingDb>;
let app: AppHarness;
let m: Mounted | null;
const { find, byTestId, tap, tapTwice } = gesturesOn(() => document.body);
const later = () => {
  act(() => {
    vi.advanceTimersByTime(DOUBLE_TAP_MS);
  });
};
const tapSlowly = (id: string) => {
  tap(id);
  later();
};
/** Opens «⋯» of the exercise that is open on a screen just opened. */
const openMenu = () => {
  m = mountWithToasts(<WorkoutScreen />);
  tapSlowly(Menu);
};
const toast = () => find(TOAST_TEST_ID)?.textContent ?? '';
const undo = () => {
  tapSlowly(UNDO);
};
const isInactive = (id: string) => byTestId(id).getAttribute('aria-disabled') === 'true';
const isChosen = (id: string) => byTestId(id).getAttribute('aria-selected') === 'true';

const past = (localDay: string, sets: PastCard['sets']) => ({
  workout: { localDay },
  cards: [{ key: SQUAT.slug, sets, settings: { weightUnit: WEIGHT_UNIT.Kg } }],
});
/** The best time is of the third of January and the last one of the fifth. */
const seedPast = () => {
  app.seed(
    makeHistory([
      past('2026-01-05', [
        { weight: 90, reps: 5 },
        { weight: 90, reps: 5 },
        { weight: 90, reps: 4 },
      ]),
      past('2026-01-03', [
        { weight: 95, reps: 5 },
        { weight: 100, reps: 5 },
      ]),
    ]),
  );
};

beforeEach(() => {
  stopPhoneTime();
  restartIds();
  forgetWorkoutUi();
  counted = countingDb(openSettingsDb());
  disk = failingDb(counted);
  app = startAppHarness(makeCatalog(1, SQUAT, DEADLIFT, PLANK), disk);
  m = null;
  app.seed({
    [TABLE_NAME.UserSettings]: [makeSettings()],
    [TABLE_NAME.Workouts]: [makeWorkout()],
  });
});
afterEach(() => {
  m?.unmount();
  app.stop();
  vi.useRealTimers();
});

describe('what the sheet says', () => {
  it('the name, the note, both times with their days and sets, and the measure of the best', () => {
    app.seed({
      [TABLE_NAME.ExerciseEdits]: [
        makeExerciseEdits({ exerciseSlug: SQUAT.slug, note: 'Колени наружу' }),
      ],
    });
    seedPast();
    seedCard(app, 0, SQUAT.slug, [[80, 8]]);
    openMenu();
    expect(byTestId(MenuSheet).textContent).toContain('Присед');
    expect(byTestId(MenuNote).textContent).toBe('Колени наружу');
    expect(labelOf(byTestId(LAST))).toBe('Как в прошлый раз, 5 янв. 90×5 · 90×5 · 90×4');
    expect(labelOf(byTestId(BEST))).toBe('Как в лучший раз, 3 янв. 95×5 · 100×5');
    expect([LAST, BEST].map(isInactive)).toEqual([false, false]);
    expect(byTestId(MenuSheet).textContent).toContain(
      'Лучший раз — тренировка с лучшим подходом (расчётный максимум).',
    );
  });

  it('an exercise never done has both inactive with the reason, no mark and no note', () => {
    seedTimedCard(app, 0, [{ timeSec: 60 }]);
    openMenu();
    expect([LAST, BEST].map(isInactive)).toEqual([true, true]);
    expect([LAST, BEST].map(isChosen)).toEqual([false, false]);
    expect(labelOf(byTestId(LAST))).toBe(`Как в прошлый раз. ${NEVER}`);
    expect(find(MenuNote)).toBeNull();
    expect(byTestId(MenuSheet).textContent).toContain('(самый долгий подход)');
  });

  it('a time without the main measure is a last one and no best one', () => {
    app.seed(
      makeHistory([
        {
          cards: [{ key: SQUAT.slug, sets: [{ weight: null, reps: 5 }] }],
        },
      ]),
    );
    seedCard(app, 0, SQUAT.slug, [[80, 8]]);
    openMenu();
    expect([LAST, BEST].map(isInactive)).toEqual([false, true]);
    expect(labelOf(byTestId(BEST))).toBe(`Как в лучший раз. ${NEVER}`);
  });

  it('a history that cannot be read is not said to be empty', () => {
    seedPast();
    seedCard(app, 0, SQUAT.slug, [[80, 8]]);
    disk.failOnce('JOIN');
    openMenu();
    expect([LAST, BEST].map(isInactive)).toEqual([true, true]);
    expect(labelOf(byTestId(LAST))).toBe('Как в прошлый раз. Что-то пошло не так');
  });

  it('follows a past workout that is deleted, and its «Отменить»', () => {
    seedPast();
    seedCard(app, 0, SQUAT.slug, [[80, 8]]);
    openMenu();
    act(() => {
      app.dispatch({ kind: COMMAND_KIND.DeleteWorkout, payload: { id: pastWorkoutId(0) } });
    });
    expect(labelOf(byTestId(LAST))).toBe('Как в прошлый раз, 3 янв. 95×5 · 100×5');
    undo();
    expect(labelOf(byTestId(LAST))).toBe('Как в прошлый раз, 5 янв. 90×5 · 90×5 · 90×4');
  });

  it('opening it reads nothing and draws no exercise again', () => {
    seedPast();
    seedCard(app, 0, SQUAT.slug, [[80, 8]]);
    seedCard(app, 1, DEADLIFT.slug, [[80, 8]]);
    m = mountWithToasts(<WorkoutScreen />);
    counted.reset();
    m.reset();
    tapSlowly(Menu);
    expect(counted.statements()).toBe(0);
    expect(m.renders.get('WorkoutCard')).toBeUndefined();
  });
});

describe('the numbers of an exercise of a program (requirements 3.2, 5.5)', () => {
  const [LEGS, ROW, WORKOUT] = [testUuid(410), testUuid(500), makeWorkout()];
  const OF_LEGS = {
    programWorkoutId: LEGS,
    programWorkoutName: 'Ноги А',
    programName: 'Мой сплит',
  };
  const NOT_THERE = 'Упражнения нет в этой тренировке программы';
  const kg = (weight: number, reps: number) => ({ weight, weightUnit: WEIGHT_UNIT.Kg, reps });
  /** The squats of «Ноги А», three sets of 70 × 10 there, are open; what `card` says of them is theirs. */
  const seedOfProgram = (settings: Partial<WorkoutExercise> = {}) => {
    app.seed({
      [TABLE_NAME.Workouts]: [{ ...WORKOUT, ...OF_LEGS }],
      [TABLE_NAME.Programs]: [makeProgram()],
      [TABLE_NAME.ProgramWorkouts]: [makeProgramWorkout({ id: LEGS })],
      [TABLE_NAME.ProgramExercises]: [
        makeProgramExercise({
          id: ROW,
          programWorkoutId: LEGS,
          exerciseSlug: SQUAT.slug,
          exerciseId: null,
        }),
      ],
      [TABLE_NAME.ProgramExerciseSets]: [0, 1, 2].map((position) =>
        makeProgramExerciseSet({
          id: testUuid(510 + position),
          programExerciseId: ROW,
          position,
          ...kg(70, 10),
        }),
      ),
    });
    const id = seedCard(
      app,
      0,
      SQUAT.slug,
      [
        [80, 8],
        [80, 8],
        [80, 8],
      ],
      [0],
    );
    app.seed({
      [TABLE_NAME.WorkoutExercises]: [
        makeWorkoutExercise({
          id,
          exerciseSlug: SQUAT.slug,
          exerciseId: null,
          programExerciseId: ROW,
          ...settings,
        }),
      ],
    });
  };
  /** Two times of this workout of the program, and a later and better one that is of none. */
  const seedTimes = () => {
    const of = (localDay: string, sets: PastCard['sets']) => {
      const [one] = [past(localDay, sets)];
      return {
        workout: { ...one.workout, ...OF_LEGS },
        cards: one.cards.map((card) => ({
          ...card,
          settings: { ...card.settings, programExerciseId: ROW },
        })),
      };
    };
    app.seed(
      makeHistory([
        of('2026-01-03', [null, { weight: 90, reps: 5 }]),
        of('2026-01-01', [
          { weight: 100, reps: 5 },
          { weight: 100, reps: 5 },
          { weight: 100, reps: 5 },
          { weight: 100, reps: 4 },
        ]),
        past('2026-01-04', [{ weight: 150, reps: 1 }]),
      ]),
    );
  };
  const numbersNow = () =>
    [...app.rows(TABLE_NAME.WorkoutSets)]
      .filter(({ id }) => [0, 1, 2].some((at) => id === setId(0, at)))
      .sort((a, b) => a.position - b.position)
      .map(({ weight, reps }) => `${String(weight)}×${String(reps)}`);

  it('are three choices in their order, each of as many sets as the program has', () => {
    seedOfProgram();
    seedTimes();
    openMenu();
    const said = byTestId(MenuSheet).textContent;
    const places = ['Как в прошлый раз', 'Как в лучший раз', 'Как в программе'].map((one) =>
      said.indexOf(one),
    );
    expect(places).toEqual(places.toSorted((a, b) => a - b));
    expect([LAST, BEST, PLAN].map((id) => labelOf(byTestId(id)))).toEqual([
      'Как в прошлый раз, 3 янв. 70×10 · 90×5 · 70×10',
      'Как в лучший раз, 1 янв. 100×5 · 100×5 · 100×5',
      'Как в программе. 70×10 · 70×10 · 70×10',
    ]);
    // Not chosen yet, they are those of the program.
    expect([LAST, BEST, PLAN].map(isChosen)).toEqual([false, false, true]);
  });

  it('are put into the sets that are not done, and the chosen one is marked', () => {
    seedOfProgram();
    seedTimes();
    openMenu();
    tapSlowly(BEST);
    expect(numbersNow()).toEqual(['80×8', '100×5', '100×5']);
    tapSlowly(Menu);
    expect([LAST, BEST, PLAN].map(isChosen)).toEqual([false, true, false]);
    tapSlowly(LAST);
    expect(numbersNow()).toEqual(['80×8', '90×5', '70×10']);
    tapSlowly(Menu);
    tapSlowly(PLAN);
    expect(numbersNow()).toEqual(['80×8', '70×10', '70×10']);
    tapSlowly(Menu);
    expect([LAST, BEST, PLAN].map(isChosen)).toEqual([false, false, true]);
  });

  it('are the program’s as it is now, and only those before it was done there', () => {
    seedOfProgram();
    app.seed({
      [TABLE_NAME.ProgramExerciseSets]: [
        makeProgramExerciseSet({
          id: testUuid(511),
          programExerciseId: ROW,
          ...kg(75, 8),
          position: 1,
        }),
      ],
      ...makeHistory([past('2026-01-04', [{ weight: 150, reps: 1 }])]),
    });
    openMenu();
    expect(labelOf(byTestId(PLAN))).toBe('Как в программе. 70×10 · 75×8 · 70×10');
    expect([LAST, BEST].map(isInactive)).toEqual([true, true]);
    expect(labelOf(byTestId(LAST))).toBe(
      'Как в прошлый раз. Ещё не было в этой тренировке программы',
    );
  });

  it('are of any workout for one that was put in by hand, and the program has none for it', () => {
    seedOfProgram({ programExerciseId: null });
    seedTimes();
    openMenu();
    expect(labelOf(byTestId(LAST))).toBe('Как в прошлый раз, 4 янв. 150×1');
    expect(labelOf(byTestId(PLAN))).toBe(`Как в программе. ${NOT_THERE}`);
    expect([isInactive(PLAN), isChosen(PLAN)]).toEqual([true, false]);
    tapSlowly(PLAN);
    expect(numbersNow()).toEqual(['80×8', '80×8', '80×8']);
  });

  it('are still those of its workout when the program has the exercise no more, and none of the program', () => {
    seedOfProgram();
    seedTimes();
    openMenu();
    act(() => {
      app.db.run('DELETE FROM program_exercises');
      app.seed({});
    });
    expect(labelOf(byTestId(LAST))).toBe('Как в прошлый раз, 3 янв. 90×5');
    expect(labelOf(byTestId(PLAN))).toBe(`Как в программе. ${NOT_THERE}`);
    expect([isInactive(PLAN), isChosen(PLAN)]).toEqual([true, false]);
  });

  it('are not of a program in a workout without one', () => {
    seedCard(app, 0, SQUAT.slug, [[80, 8]]);
    openMenu();
    expect(labelOf(byTestId(PLAN))).toBe('Как в программе. Тренировка не из программы');
    expect([isInactive(PLAN), isChosen(PLAN)]).toEqual([true, false]);
  });
});

describe('the choice of the numbers', () => {
  it('gives each set that is not done the numbers of its place, closes the sheet and has no «Отменить»', () => {
    seedPast();
    seedCard(
      app,
      0,
      SQUAT.slug,
      [
        [80, 8],
        [80, 8],
        [80, 8],
      ],
      [0],
    );
    openMenu();
    expect([LAST, BEST].map(isChosen)).toEqual([false, false]);
    tapSlowly(LAST);
    expect(find(MenuSheet)).toBeNull();
    expect(toast()).toBe('Как в прошлый раз');
    expect(find(UNDO)).toBeNull();
    expect(setsStored(app)).toBe('80×8 · 90×5 · 90×4');
    tapSlowly(Menu);
    expect([LAST, BEST].map(isChosen)).toEqual([true, false]);
    // The best time had two sets: the third one goes.
    tapSlowly(BEST);
    expect(setsStored(app)).toBe('80×8 · 100×5');
  });

  it('waits for the timer of another exercise, keeps the mark, and everything else works', () => {
    seedPast();
    seedCard(app, 0, DEADLIFT.slug, [[80, 8]], [0]);
    const squat = seedCard(app, 1, SQUAT.slug, [[80, 8]]);
    openCard(squat);
    m = mountWithToasts(<WorkoutScreen />);
    tapSlowly(Menu);
    tapSlowly(BEST);
    app.seed({ [TABLE_NAME.CurrentTimer]: [makeRestTimer({ setId: setId(0, 0) })] });
    tapSlowly(Menu);
    expect(byTestId(MenuLocked).textContent).toBe('Идёт отдых · Становая тяга');
    expect([LAST, BEST].map(isInactive)).toEqual([true, true]);
    expect([LAST, BEST].map(isChosen)).toEqual([false, true]);
    expect(labelOf(byTestId(LAST))).toBe(
      'Как в прошлый раз, 5 янв. 90×5 · 90×5 · 90×4. Идёт отдых · Становая тяга',
    );
    tapSlowly(Remove);
    expect(toast()).toContain('Убрано: Присед');
    // The rest of the other one goes on.
    expect(app.rows(TABLE_NAME.CurrentTimer)).toHaveLength(1);
  });

  it('waits for the rest after a round of a superset, named as its bar names it', () => {
    seedPast();
    const deadlift = seedCard(app, 0, DEADLIFT.slug, [[80, 8]], [0]);
    seedSuperset(app, [deadlift, seedTimedCard(app, 1, [{ timeSec: 60 }])]);
    openCard(seedCard(app, 2, SQUAT.slug, [[80, 8]]));
    app.seed({ [TABLE_NAME.CurrentTimer]: [makeRestTimer({ setId: setId(0, 0) })] });
    openMenu();
    expect(byTestId(MenuLocked).textContent).toBe('Идёт отдых после круга');
  });

  it('waits for a set of another exercise, and of its own', () => {
    seedPast();
    const squat = seedCard(app, 0, SQUAT.slug, [[80, 8]]);
    const plank = seedTimedCard(app, 1, [{ timeSec: 60 }], { type: EXERCISE_TYPE.Time });
    app.seed({
      [TABLE_NAME.CurrentTimer]: [makeSetTimer({ setId: setId(1, 0), setStartsAt: testIsoAt(0) })],
    });
    openCard(squat);
    openMenu();
    expect(byTestId(MenuLocked).textContent).toBe('Идёт подход · Планка');
    m?.unmount();
    openCard(plank);
    openMenu();
    expect(byTestId(MenuLocked).textContent).toBe('Сначала остановите подход');
  });

  it('works during the rest of the exercise itself', () => {
    seedPast();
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
    app.seed({ [TABLE_NAME.CurrentTimer]: [makeRestTimer({ setId: setId(0, 0) })] });
    openMenu();
    expect(find(MenuLocked)).toBeNull();
    tapSlowly(LAST);
    expect(setsStored(app)).toBe('80×8 · 90×5 · 90×4');
    expect(app.rows(TABLE_NAME.CurrentTimer)).toHaveLength(1);
  });
});

describe('a gesture that is refused', () => {
  it.each([
    ['the choice', LAST],
    ['the removal', Remove],
  ])('of %s is said over the workout and not under the sheet, and changes nothing', (_name, id) => {
    seedPast();
    seedCard(app, 0, SQUAT.slug, [[80, 8]]);
    openMenu();
    const rows = () => [TABLE_NAME.WorkoutExercises, TABLE_NAME.WorkoutSets].map(app.rows);
    const before = rows();
    disk.failOnce(TABLE_NAME.WorkoutSets);
    tapSlowly(id);
    expect(find(MenuSheet)).toBeNull();
    expect(toast()).toBe('Не получилось, ничего не изменено');
    expect(rows()).toEqual(before);
  });
});

it('goes away with an exercise that is taken out under it, one with done sets too', () => {
  const squat = seedCard(
    app,
    0,
    SQUAT.slug,
    [
      [80, 8],
      [80, 8],
    ],
    [0],
  );
  openMenu();
  expect(find(MenuSheet)).not.toBeNull();
  act(() => {
    app.dispatch({ kind: COMMAND_KIND.RemoveWorkoutExercise, payload: { id: squat } });
  });
  expect(find(MenuSheet)).toBeNull();
});

describe('«Убрать из тренировки»', () => {
  const three = [
    [80, 8],
    [80, 8],
    [80, 8],
  ] as const;

  it('takes the exercise away at once, tapped twice only this one, and «Отменить» opens it again', () => {
    const squat = seedCard(app, 0, SQUAT.slug, three);
    seedCard(app, 1, DEADLIFT.slug, three);
    openCard(squat);
    openMenu();
    tapTwice(Remove);
    later();
    expect(find(MenuSheet)).toBeNull();
    expect(toast()).toContain('Убрано: Присед');
    expect(find(card(1))).toBeNull();
    expect(byTestId(card(0)).textContent).toContain('Становая тяга');
    undo();
    expect(byTestId(card(0)).textContent).toContain('Присед');
    expect(byTestId(card(0)).contains(find(Menu))).toBe(true);
    expect(setsStored(app)).toBe('80×8 · 80×8 · 80×8');
  });

  it('says how many done sets are kept, and the workout is finished and not cancelled', () => {
    seedCard(app, 0, SQUAT.slug, three, [0, 1]);
    openMenu();
    tapSlowly(Remove);
    expect(toast()).toContain('Убрано: Присед · 2 сделанных подхода сохранятся в истории');
    expect(find(EXERCISE_LIST_TEST_ID.Empty)).not.toBeNull();
    expect(find(WORKOUT_TEST_ID.Cancel)).toBeNull();
    tapSlowly(WORKOUT_TEST_ID.Finish);
    expect(byTestId(WORKOUT_TEST_ID.FinishSheet).textContent).toContain('Сделано 2 из 2 подходов');
    tapSlowly(PART_TEST_ID.action(WORKOUT_TEST_ID.FinishSheet));
    expect(app.rows(TABLE_NAME.WorkoutExercises)).toMatchObject([{ position: 0 }]);
    expect(app.rows(TABLE_NAME.WorkoutSets)).toHaveLength(2);
  });

  it('stops the rest of the exercise, and «Отменить» brings it back as it was', () => {
    seedCard(app, 0, SQUAT.slug, three, [0]);
    const rest = makeRestTimer({ setId: setId(0, 0) });
    app.seed({ [TABLE_NAME.CurrentTimer]: [rest] });
    openMenu();
    tapSlowly(Remove);
    expect(app.rows(TABLE_NAME.CurrentTimer)).toEqual([]);
    undo();
    expect(app.rows(TABLE_NAME.CurrentTimer)).toEqual([rest]);
  });
});
