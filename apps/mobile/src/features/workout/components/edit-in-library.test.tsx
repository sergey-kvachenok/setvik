import {
  APP_ROUTES,
  EXERCISE_TEST_ID,
  TABLE_NAME,
  EXERCISE_LIST_TEST_ID,
  LIBRARY_TEST_ID,
  WORKOUT_TEST_ID,
} from '@setvik/shared/model';
import {
  makeCatalog,
  makeExercise,
  makeExerciseEdits,
  makeExerciseSet,
  makeProgram,
  makeProgramExercise,
  makeProgramExerciseSet,
  makeProgramWorkout,
  makeSettings,
  makeWorkout,
  makeWorkoutExercise,
  makeWorkoutSet,
  SQUAT,
} from '@setvik/shared/testing';
import { router } from 'expo-router';
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { PART_TEST_ID, TOAST_TEST_ID } from '@/components/ui';
import { DOUBLE_TAP_MS } from '@/components/ui/use-one-at-a-time';
import { StoredExercise } from '@/features/exercise';
import { GroupScreen } from '@/features/library';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { restartIds } from '@/testing/counted-ids';
import { mountWithToasts } from '@/testing/mount-with-toasts';
import type { Mounted } from '@/testing/render-harness';
import { gesturesOn } from '@/testing/screen-gestures';
import { seedCard } from '@/testing/workout-cards';
import { stopPhoneTime } from '@/testing/phone-time';

import { forgetWorkoutUi } from '../hooks/workout-ui-store';
import { WorkoutScreen } from './workout-screen';

// «Изменить в библиотеке» of an exercise in the running workout (requirements 5.5), over the real dispatcher
// and SQLite.

vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));

const { Archive, Delete, Reset, Name, Note, Save, Sets, Screen } = EXERCISE_TEST_ID;
const { Menu, MenuSheet, EditInLibrary, card } = EXERCISE_LIST_TEST_ID;
const { MenuNote, Line } = WORKOUT_TEST_ID;
const WORKOUT = APP_ROUTES.workout();

let app: AppHarness;
let m: Mounted;
const { find, byTestId, tap, tapTwice, typeIn, enter } = gesturesOn(() => document.body);
const later = () => {
  act(() => {
    vi.advanceTimersByTime(DOUBLE_TAP_MS);
  });
};
const show = (screen = <WorkoutScreen />) => {
  m = mountWithToasts(screen);
};
const showForm = (id: string) => {
  show(<StoredExercise id={id} returnTo={WORKOUT} />);
};

beforeEach(() => {
  stopPhoneTime();
  restartIds();
  forgetWorkoutUi();
  app = startAppHarness(makeCatalog(1, SQUAT));
  app.seed({
    [TABLE_NAME.UserSettings]: [makeSettings()],
    [TABLE_NAME.Workouts]: [makeWorkout()],
  });
});
afterEach(() => {
  m.unmount();
  app.stop();
  vi.useRealTimers();
  vi.mocked(router.push).mockReset();
  vi.mocked(router.dismissTo).mockReset();
});

it('opens the form of the exercise over the workout, once, and the sheet is gone', () => {
  seedCard(app, 0, SQUAT.slug, [[80, 8]]);
  show();
  tap(Menu);
  later();
  expect(byTestId(MenuSheet).textContent).toContain(
    'Настройки в библиотеке — для новых тренировок; сегодня сразу меняются только название и заметка.',
  );
  tapTwice(EditInLibrary);
  expect(router.push).toHaveBeenCalledExactlyOnceWith('/workout/exercise/squat');
  expect(find(MenuSheet)).toBeNull();
});

it('«Сохранить» goes back to the workout, where only the name and the note are new', () => {
  seedCard(app, 0, SQUAT.slug, [
    [80, 8],
    [80, 8],
  ]);
  const before = [app.rows(TABLE_NAME.WorkoutExercises), app.rows(TABLE_NAME.WorkoutSets)];
  showForm(SQUAT.slug);
  typeIn(Name, 'Присед в раме');
  typeIn(Note, 'Колени наружу');
  enter(`${PART_TEST_ID.open(Sets)}-weight-field`, '120');
  tap(Save);
  expect(router.dismissTo).toHaveBeenCalledExactlyOnceWith(WORKOUT);
  expect(byTestId(TOAST_TEST_ID).textContent).toBe('Сохранено: Присед в раме');
  expect([app.rows(TABLE_NAME.WorkoutExercises), app.rows(TABLE_NAME.WorkoutSets)]).toEqual(before);
  m.unmount();
  show();
  expect(byTestId(card(0)).textContent).toContain('Присед в раме');
  expect(byTestId(Line).textContent).toBe('80×8 · 80×8');
  tap(Menu);
  expect(byTestId(MenuNote).textContent).toBe('Колени наружу');
});

it('another type leaves the workout as it is, and so does its «Отменить», which gives the programs their sets back', () => {
  seedCard(app, 0, SQUAT.slug, [
    [80, 8],
    [80, 8],
  ]);
  const place = makeProgramExercise({ exerciseSlug: SQUAT.slug, exerciseId: null });
  app.seed({
    [TABLE_NAME.Programs]: [makeProgram()],
    [TABLE_NAME.ProgramWorkouts]: [makeProgramWorkout()],
    [TABLE_NAME.ProgramExercises]: [place],
    [TABLE_NAME.ProgramExerciseSets]: [
      makeProgramExerciseSet({
        programExerciseId: place.id,
        weight: 90,
        weightUnit: 'kg',
        reps: 5,
      }),
    ],
  });
  const workout = () =>
    [TABLE_NAME.Workouts, TABLE_NAME.WorkoutExercises, TABLE_NAME.WorkoutSets].map(app.rows);
  const inProgram = () => app.rows(TABLE_NAME.ProgramExerciseSets);
  const before = [workout(), inProgram()];
  showForm(SQUAT.slug);
  tap(EXERCISE_TEST_ID.type('bodyweight'));
  tap(Save);
  expect(router.dismissTo).toHaveBeenCalledExactlyOnceWith(WORKOUT);
  expect([workout(), inProgram()]).toEqual([before[0], []]);
  m.unmount();
  show();
  tap(PART_TEST_ID.action(TOAST_TEST_ID));
  expect([workout(), inProgram()]).toEqual(before);
  expect(app.rows(TABLE_NAME.ExerciseEdits)).toEqual([]);
  expect(byTestId(Line).textContent).toBe('80×8 · 80×8');
  // Its row in the library is not marked: a marked one says the name twice.
  m.unmount();
  show(<GroupScreen groupKey={SQUAT.muscleGroup} />);
  expect(byTestId(LIBRARY_TEST_ID.exercise(SQUAT.slug)).textContent).toBe('Присед');
});

it('the form offers nothing there that takes the exercise out of the library', () => {
  const own = makeExercise();
  app.seed({
    [TABLE_NAME.Exercises]: [own],
    [TABLE_NAME.ExerciseSets]: [makeExerciseSet()],
    [TABLE_NAME.ExerciseEdits]: [makeExerciseEdits({ exerciseSlug: SQUAT.slug, name: 'Мой' })],
    [TABLE_NAME.WorkoutExercises]: [makeWorkoutExercise()],
    [TABLE_NAME.WorkoutSets]: [makeWorkoutSet()],
  });
  showForm(own.id);
  expect([find(Delete), find(Archive)]).toEqual([null, null]);
  m.unmount();
  showForm(SQUAT.slug);
  expect(find(Archive)).toBeNull();
  // The user's own changes may still be given up.
  expect(find(Reset)).not.toBeNull();
});

it('«✕» with nothing under the form opens the workout', () => {
  showForm(SQUAT.slug);
  tap(PART_TEST_ID.back(Screen));
  expect(router.replace).toHaveBeenCalledExactlyOnceWith(WORKOUT);
});
