import {
  APP_ROUTES,
  EXERCISE_LIST_TEST_ID,
  PROGRAM_NAME_MAX_LENGTH,
  PROGRAM_TEST_ID,
  TABLE_NAME,
} from '@setvik/shared/model';
import {
  DEADLIFT,
  makeArchivedExercise,
  makeCatalog,
  makeExercise,
  makeExerciseSet,
  makeHistory,
  makeProgramExercise,
  makeProgramExerciseSet,
  makeWorkout,
  PLANK,
  SQUAT,
  testUuid,
} from '@setvik/shared/testing';
import { router } from 'expo-router';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PART_TEST_ID, TOAST_TEST_ID } from '@/components/ui';
import { DOUBLE_TAP_MS } from '@/components/ui/use-one-at-a-time';
import { failingDb } from '@/lib/db/testing/failing-db';
import { openSettingsDb } from '@/lib/store/testing/harness';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { restartIds } from '@/testing/counted-ids';
import { layOut } from '@/testing/layout';
import { mountWithToasts } from '@/testing/mount-with-toasts';
import type { Mounted } from '@/testing/render-harness';
import { leaveFront } from '@/testing/screen-focus';
import { gesturesOn, labelOf } from '@/testing/screen-gestures';
import { FULL_BODY_WORKOUTS, seedPrograms, SPLIT, SPLIT_WORKOUTS } from '@/testing/seed-programs';

import { ProgramScreen } from './program-screen';
import { ProgramWorkoutScreen } from './program-workout-screen';

// The screen of a program workout (requirements 6.2), over the real dispatcher and SQLite. Where each exercise comes to:
// apply-program-exercises.test.ts of the shared package. An exercise is 60 high here, a superset 160.

vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));
vi.mock('expo-router', async () => {
  const { useFocusEffect } = await import('@/testing/screen-focus');
  const { useNavigation } = await import('@/testing/tabs');
  return { useFocusEffect, useNavigation, router: { push: vi.fn(), dismissTo: vi.fn() } };
});

const LIST = EXERCISE_LIST_TEST_ID;
const { WorkoutScreen, WorkoutName, WorkoutNameField, MakeNext, DeleteWorkout, Start } =
  PROGRAM_TEST_ID;
const MENU = PART_TEST_ID.menu(WorkoutScreen);
const UNDO = PART_TEST_ID.action(TOAST_TEST_ID);
const [LEGS_A = '', UPPER_A = '', LEGS_B = ''] = SPLIT_WORKOUTS.map(({ id }) => id);
const PRESS = makeExercise({ id: testUuid(300), name: 'Жим гири', restSec: 120 });
const [SQUAT_ROW, PRESS_ROW, PLANK_ROW] = [500, 501, 502].map(testUuid) as [string, string, string];
const PROGRAM_TAB = '/(tabs)/program';

let app: AppHarness;
let disk: ReturnType<typeof failingDb>;
let m: Mounted;
const { find, byTestId, all, menuLines, tap, tapTwice, drag, typeIn, enter } = gesturesOn(
  () => document.body,
);
const pass = (ms = DOUBLE_TAP_MS) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};
const tapEach = (...ids: readonly string[]) => {
  for (const id of ids) {
    tap(id);
    pass();
  }
};
const menuOf = (place: number) => LIST.within(place, LIST.Menu);
const open = (id = LEGS_A, isNew = false) => {
  m = mountWithToasts(<ProgramWorkoutScreen id={id} isNew={isNew} />);
  // The heights are told in a later task.
  pass(1);
};
const said = () => find(TOAST_TEST_ID)?.textContent ?? '';
/** The exercises of the workout in their order, those of a superset with a plus before them. */
const stored = (workoutId = LEGS_A) =>
  app
    .rows(TABLE_NAME.ProgramExercises)
    .filter(({ programWorkoutId }) => programWorkoutId === workoutId)
    .toSorted((a, b) => a.position - b.position)
    .map(
      ({ exerciseSlug, isWithPrevious }) => `${isWithPrevious ? '+' : ''}${exerciseSlug ?? 'own'}`,
    )
    .join(' ');
const workoutRow = (id: string) =>
  app.rows(TABLE_NAME.ProgramWorkouts).find((row) => row.id === id);
const lines = () => all('exercises-card-').map(labelOf);

beforeEach(() => {
  vi.useFakeTimers();
  layOut((element) => {
    const isOfOne = element.querySelectorAll('[data-testid^="exercises-handle-"]').length === 1;
    const isSuperset = element.querySelector(`[data-testid="${LIST.SupersetHead}"]`) !== null;
    return { width: 300, height: !isOfOne ? 0 : isSuperset ? 160 : 60 };
  });
  restartIds();
  disk = failingDb(openSettingsDb());
  app = startAppHarness(makeCatalog(1, SQUAT, DEADLIFT, PLANK), disk);
  seedPrograms(app);
  app.seed({
    [TABLE_NAME.Exercises]: [PRESS],
    [TABLE_NAME.ExerciseSets]: [100, 100, 90].map((weight, position) =>
      makeExerciseSet({
        id: testUuid(310 + position),
        exerciseId: PRESS.id,
        position,
        weight,
        weightUnit: 'kg',
        reps: 5,
      }),
    ),
    [TABLE_NAME.ProgramExercises]: [
      { id: SQUAT_ROW, exerciseSlug: SQUAT.slug, exerciseId: null },
      { id: PRESS_ROW, exerciseSlug: null, exerciseId: PRESS.id },
      { id: PLANK_ROW, exerciseSlug: PLANK.slug, exerciseId: null },
    ].map((row, position) => makeProgramExercise({ ...row, programWorkoutId: LEGS_A, position })),
  });
});
afterEach(() => {
  m.unmount();
  app.stop();
  vi.useRealTimers();
  vi.mocked(router.push).mockReset();
  vi.mocked(router.dismissTo).mockReset();
});

describe('what it shows', () => {
  it('each exercise with its name and what is planned of it, whose tap opens its settings there', () => {
    open();
    expect(lines()).toEqual([
      'Присед, 1 × —×— · отдых 1:30',
      'Жим гири, 3 подхода · отдых 2:00',
      'Планка, 1 × — · отдых 1:30',
    ]);
    expect(byTestId(WorkoutScreen).textContent).toContain(
      'Тап — настройки упражнения в этой тренировке. Перетащите одно упражнение на другое — суперсет.',
    );
    tapTwice(LIST.card(0));
    expect(router.push).toHaveBeenCalledExactlyOnceWith(
      APP_ROUTES.programExerciseSettings(SQUAT_ROW),
    );
  });

  it('what differs in the program over the library', () => {
    app.seed({
      [TABLE_NAME.ProgramExercises]: [
        makeProgramExercise({
          id: PRESS_ROW,
          programWorkoutId: LEGS_A,
          position: 1,
          exerciseId: PRESS.id,
          weightUnit: 'lb',
          restSec: 45,
        }),
      ],
      [TABLE_NAME.ProgramExerciseSets]: [0, 1].map((position) =>
        makeProgramExerciseSet({
          id: testUuid(520 + position),
          programExerciseId: PRESS_ROW,
          position,
          weight: 40,
          weightUnit: 'kg',
          reps: 8,
        }),
      ),
    });
    open();
    expect(lines()[1]).toBe('Жим гири, 2 × 90×8 · отдых 0:45');
    tapEach(menuOf(1), LIST.SupersetWith, LIST.partner(0));
    expect(byTestId(LIST.SupersetHead).textContent).toContain('2 круга');
  });

  it('a change in the library is in the row and in the card of the program at once', () => {
    open();
    act(() => {
      app.seed({ [TABLE_NAME.Exercises]: [{ ...PRESS, name: 'Жим двух гирь', restSec: 45 }] });
    });
    expect(lines()[1]).toBe('Жим двух гирь, 3 подхода · отдых 0:45');
    m.unmount();
    m = mountWithToasts(<ProgramScreen />);
    expect(labelOf(byTestId(PROGRAM_TEST_ID.workout(LEGS_A)))).toBe(
      'Ноги А, 3 упражнения: Присед · Жим двух гирь · Планка',
    );
  });

  it('draws only the exercise that changed, and none for a change of the workout itself', () => {
    open();
    m.reset();
    act(() => {
      app.seed({ [TABLE_NAME.Exercises]: [{ ...PRESS, restSec: 45 }] });
    });
    expect(m.renders.get('ExerciseLine')).toBe(1);
    m.reset();
    tap(WorkoutName);
    enter(WorkoutNameField, 'Ноги тяжёлые');
    expect(m.renders.get('ExerciseLine')).toBeUndefined();
  });

  it('goes back to the program when its workout is not there', () => {
    open(testUuid(999));
    expect(find(WorkoutScreen)).toBeNull();
    expect(router.dismissTo).toHaveBeenCalledExactlyOnceWith(PROGRAM_TAB);
  });
});

describe('a card of the program', () => {
  it('opens its workout, once for two fast taps', () => {
    m = mountWithToasts(<ProgramScreen />);
    tapTwice(PROGRAM_TEST_ID.workout(LEGS_B));
    expect(router.push).toHaveBeenCalledExactlyOnceWith(APP_ROUTES.programWorkout(LEGS_B));
  });

  it('«+ Тренировка» opens the new one, whose name is a field with it chosen', () => {
    m = mountWithToasts(<ProgramScreen />);
    tapTwice(PROGRAM_TEST_ID.AddWorkout);
    const added = app.rows(TABLE_NAME.ProgramWorkouts).find(({ name }) => name === 'Тренировка 5');
    const id = added?.id ?? '';
    expect(router.push).toHaveBeenCalledExactlyOnceWith(
      APP_ROUTES.programWorkout(id, { isNew: true }),
    );
    m.unmount();
    open(id, true);
    const field = byTestId(WorkoutNameField) as HTMLTextAreaElement;
    expect(document.activeElement).toBe(field);
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, 'Тренировка 5'.length]);
    enter(WorkoutNameField, 'Руки');
    expect(workoutRow(id)?.name).toBe('Руки');
    expect(byTestId(WorkoutName).textContent).toBe('Руки');
  });
});

describe('the name in the heading', () => {
  it('is typed after a tap, no longer than a name may be, and stored trimmed', () => {
    open();
    tap(WorkoutName);
    expect((byTestId(WorkoutNameField) as HTMLTextAreaElement).maxLength).toBe(
      PROGRAM_NAME_MAX_LENGTH,
    );
    enter(WorkoutNameField, ' Ноги тяжёлые ');
    expect(workoutRow(LEGS_A)?.name).toBe('Ноги тяжёлые');
    expect(find(TOAST_TEST_ID)).toBeNull();
  });

  it('is a heading to TalkBack, which says what a tap does', () => {
    open();
    expect(byTestId(WorkoutName).getAttribute('role')).toBe('heading');
    expect(labelOf(byTestId(WorkoutName))).toBe('Ноги А. Переименовать');
    tap(WorkoutName);
    expect(find(WorkoutNameField)).not.toBeNull();
  });

  it('an empty one is not stored: the one before stays', () => {
    open();
    tap(WorkoutName);
    enter(WorkoutNameField, '  ');
    expect(byTestId(WorkoutName).textContent).toBe('Ноги А');
  });

  it('is kept when the screen is left with the name still typed', () => {
    open();
    tap(WorkoutName);
    typeIn(WorkoutNameField, 'Ноги тяжёлые');
    leaveFront();
    expect(workoutRow(LEGS_A)?.name).toBe('Ноги тяжёлые');
  });

  it('is taken before «Начать эту тренировку», and the workout goes by it', () => {
    open();
    tap(WorkoutName);
    typeIn(WorkoutNameField, 'Ноги тяжёлые');
    tap(Start);
    expect(app.rows(TABLE_NAME.Workouts)[0]?.programWorkoutName).toBe('Ноги тяжёлые');
  });
});

describe('«⋯» of the workout', () => {
  it('«Сделать следующей» moves the circle, and «Отменить» gives it back', () => {
    open();
    tapEach(MENU, MakeNext);
    expect(said()).toContain('Следующая: Ноги А');
    expect(workoutRow(LEGS_A)?.isNext).toBe(true);
    tap(UNDO);
    expect([workoutRow(LEGS_A)?.isNext, workoutRow(UPPER_A)?.isNext]).toEqual([false, true]);
  });

  it('«Сделать следующей» is one gesture for two fast taps', () => {
    open();
    tapEach(MENU);
    tapTwice(MakeNext);
    // A second one would be refused, and say so instead.
    expect(said()).toContain('Следующая: Ноги А');
    expect(find(PROGRAM_TEST_ID.WorkoutMenu)).toBeNull();
  });

  it('has no «Сделать следующей» in the next one', () => {
    open(UPPER_A);
    tap(MENU);
    expect(find(MakeNext)).toBeNull();
    expect(find(DeleteWorkout)).not.toBeNull();
  });

  it('is not there in the only workout of a program', () => {
    const [kept = '', other = ''] = FULL_BODY_WORKOUTS.map(({ id }) => id);
    open(other);
    tapEach(MENU, DeleteWorkout);
    m.unmount();
    open(kept);
    expect(find(MENU)).toBeNull();
  });

  it('«Удалить тренировку» goes back to the program, and «Отменить» gives it back whole', () => {
    open();
    tap(MENU);
    pass();
    tapTwice(DeleteWorkout);
    expect(said()).toContain('Удалено: Ноги А');
    expect(find(WorkoutScreen)).toBeNull();
    expect(router.dismissTo).toHaveBeenCalledExactlyOnceWith(PROGRAM_TAB);
    expect(app.rows(TABLE_NAME.ProgramWorkouts)).toHaveLength(5);
    expect(stored()).toBe('');
    pass();
    tap(UNDO);
    expect(stored()).toBe('squat own plank');
  });
});

describe('the exercises', () => {
  it('one dragged onto another is in a superset with it, with its rounds, and «Отменить» takes it apart', () => {
    open();
    const finger = drag(LIST.handle(0));
    finger.by(0, 61);
    finger.up();
    pass();
    expect(stored()).toBe('squat +own plank');
    expect(byTestId(LIST.superset(0)).textContent).toContain('3 круга');
    expect(lines().slice(0, 2)).toEqual([
      'А. Присед, 1 × —×— · отдых 1:30',
      'Б. Жим гири, 3 подхода · отдых 2:00',
    ]);
    expect(said()).toContain('Суперсет: Присед + Жим гири');
    tap(UNDO);
    expect(stored()).toBe('squat own plank');
  });

  it('one dragged past the others changes the order', () => {
    open();
    const finger = drag(LIST.handle(0));
    finger.by(0, 1000);
    finger.up();
    pass();
    expect(stored()).toBe('own plank squat');
    expect(find(TOAST_TEST_ID)).toBeNull();
  });

  it('«Суперсет с…» joins the chosen one, and «Убрать из суперсета» takes it out', () => {
    open();
    tapEach(menuOf(0), LIST.SupersetWith);
    expect(byTestId(LIST.SupersetSheet).textContent).toContain('Суперсет: «Присед» +…');
    tapEach(LIST.partner(2));
    expect(stored()).toBe('squat +plank own');
    tapEach(menuOf(0), LIST.SupersetLeave);
    expect(stored()).toBe('plank squat own');
    expect(said()).toBe('Убрано из суперсета');
  });

  it('«Убрать из тренировки» removes one for two fast taps, and «Отменить» puts it back in its place', () => {
    open();
    tapEach(menuOf(1));
    tapTwice(LIST.Remove);
    expect(stored()).toBe('squat plank');
    pass();
    tap(UNDO);
    expect(stored()).toBe('squat own plank');
  });

  it('a menu acts on the exercise it was opened for, wherever that is by then', () => {
    open();
    tapEach(menuOf(0));
    act(() => {
      app.seed({
        [TABLE_NAME.ProgramExercises]: app
          .rows(TABLE_NAME.ProgramExercises)
          .map((row) => ({ ...row, position: 2 - row.position })),
      });
    });
    tapEach(LIST.Remove);
    expect(stored()).toBe('plank own');
  });

  it('«Изменить в библиотеке» opens the form of the exercise, and says what comes from there', () => {
    open();
    tapEach(menuOf(1));
    expect(menuLines(LIST.MenuSheet).join()).not.toContain('Убрать из суперсета');
    expect(byTestId(LIST.MenuSheet).textContent).toContain(
      'Что не меняли в этой тренировке программы, берётся из библиотеки.',
    );
    tapTwice(LIST.EditInLibrary);
    expect(router.push).toHaveBeenCalledExactlyOnceWith(
      APP_ROUTES.programExercise({ programWorkoutId: LEGS_A, id: PRESS.id }),
    );
  });

  it('«+ Упражнение» puts one of the library at the end, one for two fast taps', () => {
    open(UPPER_A);
    tapEach(LIST.Add);
    expect(labelOf(byTestId(LIST.AddSearch))).toBe('Найти или создать');
    typeIn(LIST.AddSearch, 'стан');
    tapTwice(LIST.offered(DEADLIFT.slug));
    expect(stored(UPPER_A)).toBe('deadlift');
    expect(find(LIST.AddSheet)).toBeNull();
  });

  it('«Заменить упражнение» puts another in its place and its superset', () => {
    open();
    tapEach(menuOf(0), LIST.SupersetWith, LIST.partner(1));
    tapEach(menuOf(1), LIST.Replace);
    typeIn(LIST.AddSearch, 'стан');
    tapEach(LIST.offered(DEADLIFT.slug));
    expect(stored()).toBe('squat +deadlift plank');
    tap(UNDO);
    expect(stored()).toBe('squat +own plank');
  });

  it('one that nobody ever gave any sets takes those of the other one: as many, no weight', () => {
    open();
    tapEach(menuOf(1), LIST.Replace);
    typeIn(LIST.AddSearch, 'стан');
    tapEach(LIST.offered(DEADLIFT.slug));
    const taken = app.rows(TABLE_NAME.ProgramExerciseSets);
    expect(taken.map(({ weight, reps }) => [weight, reps])).toEqual([
      [null, 5],
      [null, 5],
      [null, 5],
    ]);
    expect(lines()[1]).toContain('3 × —×5');
    // The press has sets in the library, and nothing of its own is written then.
    tapEach(menuOf(1), LIST.Replace);
    typeIn(LIST.AddSearch, 'гири');
    tapEach(LIST.offered(PRESS.id));
    expect(app.rows(TABLE_NAME.ProgramExerciseSets)).toEqual([]);
    tap(UNDO);
    expect(app.rows(TABLE_NAME.ProgramExerciseSets)).toEqual(taken);
  });

  it('«Создать» opens the form of a new one for the place the sheet was opened for', () => {
    open();
    tapEach(menuOf(1), LIST.Replace);
    typeIn(LIST.AddSearch, 'Сведение');
    tapTwice(LIST.Create);
    expect(router.push).toHaveBeenCalledExactlyOnceWith(
      APP_ROUTES.newProgramExercise({
        programWorkoutId: LEGS_A,
        name: 'Сведение',
        replacedId: PRESS_ROW,
        partnerId: null,
      }),
    );
  });
});

describe('«Начать эту тренировку»', () => {
  it('begins one with its exercises, supersets and the sets of the library, for two fast taps', () => {
    open();
    tapEach(menuOf(1), LIST.SupersetWith, LIST.partner(0));
    tapTwice(Start);
    const [workout, ...others] = app.rows(TABLE_NAME.Workouts);
    expect(others).toEqual([]);
    expect(workout).toMatchObject({
      programWorkoutId: LEGS_A,
      programName: SPLIT.name,
      programWorkoutName: 'Ноги А',
    });
    const cards = app
      .rows(TABLE_NAME.WorkoutExercises)
      .toSorted((a, b) => (a.position ?? 0) - (b.position ?? 0));
    expect(cards.map(({ exerciseSlug, isWithPrevious }) => [exerciseSlug, isWithPrevious])).toEqual(
      [
        [SQUAT.slug, false],
        [null, true],
        [PLANK.slug, false],
      ],
    );
    const press = app
      .rows(TABLE_NAME.WorkoutSets)
      .filter(({ workoutExerciseId }) => workoutExerciseId === cards[1]?.id)
      .toSorted((a, b) => a.position - b.position);
    expect(press.map(({ weight, reps }) => [weight, reps])).toEqual([
      [100, 5],
      [100, 5],
      [90, 5],
    ]);
    expect(router.push).toHaveBeenCalledExactlyOnceWith(APP_ROUTES.workout());
    // It is not there while a workout runs.
    expect(find(Start)).toBeNull();
  });

  it('begins with the numbers of the last time it was done, at their places among those of the program', () => {
    app.seed(
      makeHistory([
        {
          workout: {
            programWorkoutId: LEGS_A,
            programWorkoutName: 'Ноги А',
            programName: SPLIT.name,
          },
          cards: [
            {
              key: PRESS.id,
              isOwn: true,
              settings: { programExerciseId: PRESS_ROW },
              sets: [null, { weight: 110, reps: 3 }],
            },
          ],
        },
      ]),
    );
    open();
    tap(Start);
    const running = app.rows(TABLE_NAME.Workouts).find(({ state }) => state === 'running');
    const press = app
      .rows(TABLE_NAME.WorkoutExercises)
      .find((card) => card.workoutId === running?.id && card.exerciseId === PRESS.id);
    expect(press).toMatchObject({ numbersFrom: 'last', programExerciseId: PRESS_ROW });
    const sets = app
      .rows(TABLE_NAME.WorkoutSets)
      .filter(({ workoutExerciseId }) => workoutExerciseId === press?.id)
      .toSorted((a, b) => a.position - b.position);
    expect(sets.map(({ weight, reps }) => [weight, reps])).toEqual([
      [100, 5],
      [110, 3],
      [90, 5],
    ]);
  });

  it('begins an exercise from the archive too', () => {
    app.seed({
      [TABLE_NAME.ArchivedExercises]: [makeArchivedExercise({ exerciseSlug: SQUAT.slug })],
    });
    open();
    expect(lines()[0]).toContain('Присед');
    tap(Start);
    expect(app.rows(TABLE_NAME.WorkoutExercises)).toHaveLength(3);
  });

  it('is not there while any workout runs', () => {
    app.seed({ [TABLE_NAME.Workouts]: [makeWorkout()] });
    open();
    expect(find(Start)).toBeNull();
  });

  it('without exercises does nothing and says what is missing', () => {
    open(UPPER_A);
    expect(labelOf(byTestId(Start))).toContain('Сначала добавьте упражнения');
    expect(byTestId(WorkoutScreen).textContent).toContain('Сначала добавьте упражнения');
    tap(Start);
    expect(app.rows(TABLE_NAME.Workouts)).toEqual([]);
    expect(router.push).not.toHaveBeenCalled();
  });

  it('opens nothing when it could not be stored, and says so', () => {
    open();
    disk.failOnce('workout_exercises');
    tap(Start);
    expect(router.push).not.toHaveBeenCalled();
    expect(said()).not.toBe('');
    expect(find(Start)).not.toBeNull();
  });
});
