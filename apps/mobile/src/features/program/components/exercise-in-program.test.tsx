import { COMMAND_KIND } from '@setvik/shared/commands';
import {
  APP_ROUTES,
  cardioFlagsOf,
  EMPTY_EXERCISE_SETTINGS,
  EXERCISE_TEST_ID,
  type ExerciseType,
  NO_GROUP,
  NO_PROGRAM_DIFFERENCES,
  type ProgramDifferences,
  type SetValues,
  TABLE_NAME,
  TAB,
} from '@setvik/shared/model';
import {
  DEADLIFT,
  JUMP_ROPE,
  makeArchivedExercise,
  makeArchivedGroup,
  makeCatalog,
  makeExercise,
  makeExerciseEdits,
  makeExerciseSet,
  makeOwnGroup,
  makeProgramExercise,
  makeProgramExerciseSet,
  PLANK,
  SQUAT,
  testUuid,
} from '@setvik/shared/testing';
import { router } from 'expo-router';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PART_TEST_ID, TOAST_TEST_ID } from '@/components/ui';
import { StoredExercise } from '@/features/exercise';
import { failingDb } from '@/lib/db/testing/failing-db';
import { openSettingsDb } from '@/lib/store/testing/harness';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { restartIds } from '@/testing/counted-ids';
import { mountWithToasts } from '@/testing/mount-with-toasts';
import type { Mounted } from '@/testing/render-harness';
import { gesturesOn, labelOf } from '@/testing/screen-gestures';
import { seedPrograms, SPLIT_WORKOUTS } from '@/testing/seed-programs';

import { ExerciseInProgram } from './exercise-in-program';

// The form of an exercise of a program (requirements 6.3), over the real dispatcher and SQLite. What it shares with the
// form of the library: exercise-form.test.tsx.

vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));
vi.mock('expo-router', async () => {
  const { useFocusEffect } = await import('@/testing/screen-focus');
  const router = {
    push: vi.fn(),
    back: vi.fn(),
    replace: vi.fn(),
    dismissTo: vi.fn(),
    canGoBack: () => true,
  };
  return { useFocusEffect, router };
});

const {
  Screen,
  Name,
  Sets,
  Rest,
  WeightStep,
  Sides,
  Equipment,
  Note,
  Units,
  Fields,
  Save,
  TakeLibrary,
} = EXERCISE_TEST_ID;
const OPEN = PART_TEST_ID.open(Sets);
const [WEIGHT, REPS, REST] = [`${OPEN}-weight-field`, `${OPEN}-reps-field`, `${Rest}-field`];
const UNDO = PART_TEST_ID.action(TOAST_TEST_ID);
const [LEGS_A = '', UPPER_A = ''] = SPLIT_WORKOUTS.map(({ id }) => id);
const [ROW, OTHER_ROW] = [testUuid(500), testUuid(501)] as const;
/** 5 × 100×5 and 2:00 of rest, with a barbell. */
const PRESS = makeExercise({
  id: testUuid(300),
  name: 'Жим лёжа',
  equipment: 'barbell',
  restSec: 120,
});

let app: AppHarness;
let disk: ReturnType<typeof failingDb>;
let m: Mounted;
const { find, byTestId, tap, tapTwice, typeIn, enter } = gesturesOn(() => document.body);
const shown = (id: string) => (byTestId(id) as HTMLInputElement).value;
const said = () => find(TOAST_TEST_ID)?.textContent ?? '';
const open = (id: string = ROW) => {
  m = mountWithToasts(<ExerciseInProgram id={id} />);
};
/** What the program stores of the row: the fields that differ, and its own sets. */
const stored = (id: string = ROW) => {
  const row = app.rows(TABLE_NAME.ProgramExercises).find((one) => one.id === id);
  if (row === undefined) return null;
  const differs = (Object.keys(NO_PROGRAM_DIFFERENCES) as (keyof ProgramDifferences)[]).filter(
    (field) => row[field] !== NO_PROGRAM_DIFFERENCES[field],
  );
  const sets = app
    .rows(TABLE_NAME.ProgramExerciseSets)
    .filter(({ programExerciseId }) => programExerciseId === id)
    .toSorted((a, b) => a.position - b.position)
    .map(({ weight, weightUnit, reps }) => [weight, weightUnit, reps]);
  return { ...Object.fromEntries(differs.map((field) => [field, row[field]])), sets };
};
const NOTHING = { sets: [] };
const hundreds = (count: number) =>
  Array.from({ length: count }, (_, position) =>
    makeExerciseSet({
      id: testUuid(310 + position),
      exerciseId: PRESS.id,
      position,
      weight: 100,
      weightUnit: 'kg',
      reps: 5,
    }),
  );
const ownSets = (...sets: readonly Partial<SetValues>[]) =>
  sets.map((values, position) =>
    makeProgramExerciseSet({
      id: testUuid(520 + position),
      programExerciseId: ROW,
      position,
      ...values,
    }),
  );
const pressRow = (own: Partial<ProgramDifferences> = {}) =>
  makeProgramExercise({ id: ROW, programWorkoutId: LEGS_A, exerciseId: PRESS.id, ...own });

beforeEach(() => {
  vi.useFakeTimers();
  restartIds();
  disk = failingDb(openSettingsDb());
  app = startAppHarness(makeCatalog(1, SQUAT, DEADLIFT, PLANK, JUMP_ROPE), disk);
  seedPrograms(app);
  app.seed({
    [TABLE_NAME.Exercises]: [PRESS],
    [TABLE_NAME.ExerciseSets]: hundreds(5),
    [TABLE_NAME.ProgramExercises]: [
      pressRow(),
      makeProgramExercise({
        id: OTHER_ROW,
        programWorkoutId: UPPER_A,
        exerciseId: PRESS.id,
      }),
    ],
  });
});
afterEach(() => {
  m.unmount();
  app.stop();
  vi.useRealTimers();
  vi.mocked(router.back).mockReset();
  vi.mocked(router.dismissTo).mockReset();
});

describe('what it shows', () => {
  it('the exercise as the library has it, and nothing that only the library changes', () => {
    open();
    const { textContent } = byTestId(Screen);
    expect(textContent).toContain('В «Ноги А»');
    expect(byTestId(Name).textContent).toBe('Жим лёжа');
    expect(byTestId(Name).tagName).not.toMatch(/TEXTAREA|INPUT/);
    expect(textContent).toContain('В этой тренировке');
    expect(textContent).toContain(
      'Тап по подходу — настроить его отдельно. Только для «Ноги А»; что здесь не меняли, берётся из библиотеки и следует за ней.',
    );
    expect([shown(WEIGHT), shown(REPS), shown(REST)]).toEqual(['100', '5', '2:00']);
    expect(find(PART_TEST_ID.row(Sets, 4))).not.toBeNull();
    expect(find(PART_TEST_ID.row(Sets, 5))).toBeNull();
    for (const id of [WeightStep, Equipment]) {
      expect(find(PART_TEST_ID.toggle(id))).not.toBeNull();
    }
    const { type, group, Reset, Archive, Delete, History } = EXERCISE_TEST_ID;
    const absent = [
      Sides,
      Note,
      Reset,
      Archive,
      Delete,
      History,
      TakeLibrary,
      type('time'),
      Fields,
    ];
    for (const id of [...absent, group('chest')]) expect(find(id)).toBeNull();
  });

  it.each<[ExerciseType, readonly string[], readonly string[]]>([
    [
      'weight_reps',
      [PART_TEST_ID.toggle(WeightStep), PART_TEST_ID.toggle(Equipment)],
      [EXERCISE_TEST_ID.timer('until_stopped')],
    ],
    ['bodyweight', [PART_TEST_ID.toggle(WeightStep)], [PART_TEST_ID.toggle(Equipment)]],
    [
      'time',
      [EXERCISE_TEST_ID.timer('until_stopped')],
      [PART_TEST_ID.toggle(WeightStep), PART_TEST_ID.toggle(Equipment)],
    ],
    [
      'cardio',
      [EXERCISE_TEST_ID.timer('until_stopped')],
      [PART_TEST_ID.toggle(WeightStep), PART_TEST_ID.toggle(Equipment), Fields],
    ],
  ])('of %s only what it has', (type, there, absent) => {
    const flags = type === 'cardio' ? cardioFlagsOf(['distance', 'time']) : {};
    app.seed({
      [TABLE_NAME.Exercises]: [
        { ...PRESS, ...EMPTY_EXERCISE_SETTINGS, ...NO_GROUP, type, ...flags },
      ],
    });
    open();
    for (const id of there) expect(find(id)).not.toBeNull();
    for (const id of absent) expect(find(id)).toBeNull();
    expect(byTestId(Screen).textContent.includes('Довесок')).toBe(type === 'bodyweight');
  });

  it('what differs in the program over it', () => {
    app.seed({
      [TABLE_NAME.ProgramExercises]: [pressRow({ weightUnit: 'lb', restSec: 60 })],
      [TABLE_NAME.ProgramExerciseSets]: ownSets(
        { weight: 40, weightUnit: 'kg', reps: 12 },
        { weight: 95, weightUnit: 'lb', reps: 10 },
      ),
    });
    open();
    expect([shown(WEIGHT), shown(REPS), shown(REST)]).toEqual(['90', '12', '1:00']);
    expect(labelOf(byTestId(PART_TEST_ID.row(Sets, 1)))).toBe('Подход 2: Вес, lb 95; Повторы 10');
  });
});

describe('«Сохранить»', () => {
  it('stores nothing of a form nobody changed, says where it is saved and goes back', () => {
    open();
    tap(Save);
    expect(stored()).toEqual(NOTHING);
    expect(said()).toContain('Сохранено в «Ноги А»');
    expect(router.dismissTo).toHaveBeenCalledExactlyOnceWith(APP_ROUTES.programWorkout(LEGS_A));
  });

  it('stores only what differs, and neither the library nor another program changes', () => {
    const library = [app.rows(TABLE_NAME.Exercises), app.rows(TABLE_NAME.ExerciseSets)];
    open();
    enter(REST, '1:00');
    tap(Save);
    expect(stored()).toEqual({ restSec: 60, sets: [] });
    m.unmount();
    open();
    enter(WEIGHT, '105');
    tap(Save);
    const sets = Array.from({ length: 5 }, () => [105, 'kg', 5]);
    expect(stored()).toEqual({ restSec: 60, sets });
    expect(stored(OTHER_ROW)).toEqual(NOTHING);
    expect([app.rows(TABLE_NAME.Exercises), app.rows(TABLE_NAME.ExerciseSets)]).toEqual(library);
  });

  it('stores no value that is typed as the library has it, and drops one that comes back to it', () => {
    app.seed({
      [TABLE_NAME.ProgramExercises]: [pressRow({ restSec: 60 })],
      [TABLE_NAME.ProgramExerciseSets]: ownSets({ weight: 90, weightUnit: 'kg', reps: 5 }),
    });
    open();
    enter(REST, '2:00');
    enter(WEIGHT, '100');
    tap(Save);
    expect(stored()).toEqual({ sets: [[100, 'kg', 5]] });
    // As many of them as in the library: nothing differs.
    m.unmount();
    open();
    for (let more = 0; more < 4; more += 1) tap(PART_TEST_ID.add(Sets));
    tap(Save);
    expect(stored()).toEqual(NOTHING);
  });

  it('keeps an untouched weight in the unit it was typed in', () => {
    app.seed({
      [TABLE_NAME.ProgramExercises]: [pressRow({ weightUnit: 'lb' })],
      [TABLE_NAME.ProgramExerciseSets]: ownSets(
        { weight: 40, weightUnit: 'kg', reps: 12 },
        { weight: 40, weightUnit: 'kg', reps: 10 },
      ),
    });
    open();
    enter(REPS, '15');
    tap(Save);
    expect(stored()).toEqual({
      weightUnit: 'lb',
      sets: [
        [40, 'kg', 15],
        [40, 'kg', 15],
      ],
    });
  });

  it('of a form nobody changed keeps a value the library came to, and what waits for a unit or a field', () => {
    const runs = { type: 'cardio', ...cardioFlagsOf(['time']), ...NO_GROUP } as const;
    const same = { restSec: 120, weightStep: 10, weightStepUnit: 'lb' } as const;
    const waits = { distanceUnit: 'mi', timerMode: 'until_stopped' } as const;
    app.seed({ [TABLE_NAME.ProgramExercises]: [pressRow(same)] });
    open();
    tap(Save);
    expect(stored()).toEqual({ ...same, sets: [] });
    m.unmount();
    app.seed({
      [TABLE_NAME.Exercises]: [{ ...PRESS, ...EMPTY_EXERCISE_SETTINGS, ...runs }],
      [TABLE_NAME.ProgramExercises]: [pressRow(waits)],
    });
    open();
    enter(REST, '0:45');
    tap(Save);
    expect(stored()).toEqual({ ...waits, restSec: 45, sets: [] });
    // «Взять настройки из библиотеки» takes them all.
    m.unmount();
    open();
    tap(TakeLibrary);
    expect(find(TakeLibrary)).toBeNull();
    tap(Save);
    expect(stored()).toEqual(NOTHING);
  });

  it('is taken with own sets of another type, which a catalog update or a restored file may leave', () => {
    app.seed({
      [TABLE_NAME.Exercises]: [{ ...PRESS, ...EMPTY_EXERCISE_SETTINGS, ...NO_GROUP, type: 'time' }],
      [TABLE_NAME.ProgramExerciseSets]: ownSets({ weight: 100, weightUnit: 'kg', reps: 5 }),
    });
    open();
    enter(REST, '0:45');
    tap(Save);
    expect(stored()).toEqual({ restSec: 45, sets: [[null, null, null]] });
    expect(router.dismissTo).toHaveBeenCalledOnce();
  });

  it('is one for two fast taps, and takes what is typed in a field', () => {
    open();
    typeIn(REST, '0:45');
    tapTwice(Save);
    expect(stored()).toEqual({ restSec: 45, sets: [] });
    expect(router.dismissTo).toHaveBeenCalledOnce();
  });

  it('that the phone refused says so, and the form stays to be saved again', () => {
    open();
    enter(REST, '1:00');
    disk.failOnce(TABLE_NAME.ProgramExercises);
    tap(Save);
    expect(stored()).toEqual(NOTHING);
    expect(router.dismissTo).not.toHaveBeenCalled();
    expect([said() === '', shown(REST)]).toEqual([false, '1:00']);
    tap(Save);
    expect(stored()).toEqual({ restSec: 60, sets: [] });
  });

  it('«✕» saves nothing', () => {
    open();
    enter(REST, '1:00');
    tap(PART_TEST_ID.back(Screen));
    expect(stored()).toEqual(NOTHING);
    expect(router.back).toHaveBeenCalledOnce();
  });
});

describe('«Взять настройки из библиотеки»', () => {
  beforeEach(() => {
    app.seed({
      [TABLE_NAME.ProgramExercises]: [pressRow({ restSec: 60 })],
      [TABLE_NAME.ProgramExerciseSets]: ownSets(
        { weight: 90, weightUnit: 'kg', reps: 5 },
        { weight: 80, weightUnit: 'kg', reps: 8 },
      ),
    });
  });
  const OWN = {
    restSec: 60,
    sets: [
      [90, 'kg', 5],
      [80, 'kg', 8],
    ],
  };

  it('gives the values of the library at once; only «Сохранить» saves them', () => {
    open();
    tap(PART_TEST_ID.row(Sets, 1));
    expect(shown(WEIGHT)).toBe('80');
    tapTwice(TakeLibrary);
    expect([shown(WEIGHT), shown(REPS), shown(REST)]).toEqual(['100', '5', '2:00']);
    // The first of the five is the open one.
    expect(find(PART_TEST_ID.row(Sets, 4))).not.toBeNull();
    expect(find(TakeLibrary)).toBeNull();
    expect(said()).toContain('Как в библиотеке');
    expect(stored()).toEqual(OWN);
    tap(Save);
    expect(stored()).toEqual(NOTHING);
    expect(said()).toContain('Сохранено в «Ноги А»');
  });

  it('«Отменить» gives the values from before the tap back, with what was typed and not saved', () => {
    open();
    enter(REPS, '6');
    tap(TakeLibrary);
    enter(REST, '3:00');
    tap(UNDO);
    expect([shown(WEIGHT), shown(REPS), shown(REST)]).toEqual(['90', '6', '1:00']);
    expect(find(TakeLibrary)).not.toBeNull();
    expect(stored()).toEqual(OWN);
  });

  it('takes what is typed in a field first, and «Отменить» gives it back too', () => {
    open();
    typeIn(REST, '0:40');
    tap(TakeLibrary);
    expect(shown(REST)).toBe('2:00');
    tap(UNDO);
    expect(shown(REST)).toBe('0:40');
    typeIn(REST, 'abc');
    tap(TakeLibrary);
    expect(shown(WEIGHT)).toBe('90');
    expect(find(UNDO)).toBeNull();
    expect(find(TakeLibrary)).not.toBeNull();
  });

  it('its message goes with the form: there is nothing to give back then', () => {
    open();
    tap(TakeLibrary);
    expect(find(UNDO)).not.toBeNull();
    m.unmount();
    open(OTHER_ROW);
    expect(said()).toBe('');
    expect(stored()).toEqual(OWN);
  });

  it('is there only while something differs', () => {
    open(OTHER_ROW);
    expect(find(TakeLibrary)).toBeNull();
    enter(REST, '1:00');
    expect(find(TakeLibrary)).not.toBeNull();
    enter(REST, '2:00');
    expect(find(TakeLibrary)).toBeNull();
    tap(`${Units}-lb`);
    expect(find(TakeLibrary)).not.toBeNull();
  });
});

describe('a change in the library', () => {
  const step = () => byTestId(PART_TEST_ID.toggle(WeightStep)).textContent;
  const openInLibrary = () => {
    m = mountWithToasts(<StoredExercise id={PRESS.id} />);
  };
  const saveAndClose = () => {
    tap(Save);
    m.unmount();
  };

  it('of the weight step is in the program that has none of its own, whose own sets stay', () => {
    open();
    expect(step()).toContain('2,5');
    enter(WEIGHT, '80');
    saveAndClose();
    openInLibrary();
    tap(PART_TEST_ID.toggle(WeightStep));
    tap(`${WeightStep}-5`);
    enter(REST, '3:00');
    enter(WEIGHT, '110');
    saveAndClose();
    open();
    expect(step()).toContain('5');
    expect(step()).not.toContain('2,5');
    expect([shown(WEIGHT), shown(REST)]).toEqual(['80', '3:00']);
    m.unmount();
    // The other program has nothing of its own.
    open(OTHER_ROW);
    expect([shown(WEIGHT), shown(REST)]).toEqual(['110', '3:00']);
    expect(stored(OTHER_ROW)).toEqual(NOTHING);
  });

  it('of the type takes the sets of every program, and what else differs stays if the new type has it', () => {
    app.seed({
      [TABLE_NAME.ProgramExercises]: [
        pressRow({ restSec: 60, equipment: 'dumbbell', changesEquipment: true }),
      ],
      [TABLE_NAME.ProgramExerciseSets]: ownSets({ weight: 90, weightUnit: 'kg', reps: 5 }),
    });
    openInLibrary();
    tap(EXERCISE_TEST_ID.type('bodyweight'));
    enter(REPS, '12');
    saveAndClose();
    expect(stored()).toEqual({ restSec: 60, sets: [] });
    open();
    expect([shown(WEIGHT), shown(REPS), shown(REST)]).toEqual(['', '12', '1:00']);
  });

  describe('of the type, undone', () => {
    const rows = () => [
      app.rows(TABLE_NAME.Exercises),
      app.rows(TABLE_NAME.ExerciseSets).toSorted((a, b) => a.position - b.position),
      app.rows(TABLE_NAME.ProgramExercises),
      app.rows(TABLE_NAME.ProgramExerciseSets),
    ];
    const seedOwnSets = () => {
      app.seed({
        [TABLE_NAME.ProgramExercises]: [pressRow({ restSec: 60 })],
        [TABLE_NAME.ProgramExerciseSets]: ownSets({ weight: 90, weightUnit: 'kg', reps: 5 }),
      });
    };
    const saveOtherType = () => {
      openInLibrary();
      enter(Name, 'Отжимания');
      tap(EXERCISE_TEST_ID.type('bodyweight'));
      tap(Save);
    };

    it('gives the exercise and the programs back, once for two fast taps', () => {
      seedOwnSets();
      const before = rows();
      saveOtherType();
      expect(said()).toContain('Сохранено: Отжимания');
      expect(stored()).toEqual({ restSec: 60, sets: [] });
      const applied = app.applied();
      tapTwice(UNDO);
      expect(rows()).toEqual(before);
      expect(app.applied()).toBe(applied + 1);
      expect(said()).toBe('');
    });

    it('that fails halfway changes nothing, and can be tapped again', () => {
      seedOwnSets();
      const before = rows();
      saveOtherType();
      const saved = rows();
      disk.failOnce(TABLE_NAME.ProgramExerciseSets);
      tap(UNDO);
      expect(rows()).toEqual(saved);
      expect(said()).toContain('Сохранено: Отжимания');
      tap(UNDO);
      expect(rows()).toEqual(before);
    });

    it('opens a form of the program again with what is back, and what was typed in it is given up', () => {
      seedOwnSets();
      saveOtherType();
      m.unmount();
      open();
      expect(byTestId(Name).textContent).toBe('Отжимания');
      enter(REPS, '30');
      tap(UNDO);
      expect(byTestId(Name).textContent).toBe('Жим лёжа');
      expect([shown(WEIGHT), shown(REPS)]).toEqual(['90', '5']);
    });

    it('is not offered when no program had anything that went', () => {
      app.seed({ [TABLE_NAME.ProgramExercises]: [pressRow({ restSec: 60 })] });
      saveOtherType();
      expect(said()).toBe('Сохранено: Отжимания');
      expect(find(UNDO)).toBeNull();
    });
  });
});

describe('an exercise of the archive', () => {
  it.each([
    [
      'by itself',
      {
        [TABLE_NAME.ArchivedExercises]: [
          makeArchivedExercise({ exerciseSlug: null, exerciseId: PRESS.id }),
        ],
      },
    ],
    [
      'with its group',
      {
        [TABLE_NAME.OwnGroups]: [makeOwnGroup()],
        [TABLE_NAME.ArchivedGroups]: [makeArchivedGroup()],
        [TABLE_NAME.Exercises]: [{ ...PRESS, ownGroupId: makeOwnGroup().id }],
      },
    ],
  ])('%s is changed like any other', (_name, archive) => {
    app.seed(archive);
    open();
    expect(find(EXERCISE_TEST_ID.Archived)).toBeNull();
    expect(find(EXERCISE_TEST_ID.Return)).toBeNull();
    enter(WEIGHT, '60');
    tap(Save);
    expect(stored()?.sets[0]).toEqual([60, 'kg', 5]);
  });
});

describe('a change behind the open form', () => {
  it('leaves once the exercise is in the program no more', () => {
    open();
    act(() => {
      app.dispatch({ kind: COMMAND_KIND.RemoveProgramExercise, payload: { id: ROW } });
    });
    expect(find(Screen)).toBeNull();
    expect(router.dismissTo).toHaveBeenCalledExactlyOnceWith(APP_ROUTES.programWorkout(LEGS_A));
    m.unmount();
    open();
    expect(router.dismissTo).toHaveBeenLastCalledWith(APP_ROUTES.tab(TAB.Program));
  });

  it('of the library, by its save, waits for the next opening', () => {
    open();
    act(() => {
      app.seed({ [TABLE_NAME.Exercises]: [{ ...PRESS, restSec: 30 }] });
    });
    expect(shown(REST)).toBe('2:00');
    m.unmount();
    open();
    expect(shown(REST)).toBe('0:30');
  });

  it('by the «Отменить» of a reset in the library opens it again with what is back', () => {
    const id = testUuid(504);
    app.seed({
      [TABLE_NAME.ExerciseEdits]: [makeExerciseEdits({ name: 'Присед в Смите', restSec: 150 })],
      [TABLE_NAME.ProgramExercises]: [
        makeProgramExercise({
          id,
          programWorkoutId: LEGS_A,
          exerciseSlug: SQUAT.slug,
          exerciseId: null,
          position: 1,
        }),
      ],
    });
    m = mountWithToasts(<StoredExercise id={SQUAT.slug} />);
    tap(EXERCISE_TEST_ID.Reset);
    m.unmount();
    open(id);
    const after = shown(REST);
    enter(REST, '0:10');
    tap(UNDO);
    expect([byTestId(Name).textContent, shown(REST)]).toEqual(['Присед в Смите', '2:30']);
    expect(after).not.toBe('2:30');
    tap(Save);
    expect(stored(id)).toEqual(NOTHING);
  });

  it('a catalog exercise opens with the edits of the user', () => {
    app.seed({
      [TABLE_NAME.ExerciseEdits]: [makeExerciseEdits({ name: 'Присед в Смите', restSec: 150 })],
      [TABLE_NAME.ProgramExercises]: [
        makeProgramExercise({
          id: testUuid(503),
          programWorkoutId: UPPER_A,
          exerciseSlug: SQUAT.slug,
          exerciseId: null,
          position: 1,
        }),
      ],
    });
    open(testUuid(503));
    expect(byTestId(Name).textContent).toBe('Присед в Смите');
    expect(byTestId(Screen).textContent).toContain('В «Верх А»');
    expect([shown(WEIGHT), shown(REST)]).toEqual(['', '2:30']);
  });
});
