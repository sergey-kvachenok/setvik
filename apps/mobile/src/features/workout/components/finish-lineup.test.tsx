import { COMMAND_KIND } from '@setvik/shared/commands';
import { LOCALE, SIDES, TABLE_NAME, WORKOUT_TEST_ID } from '@setvik/shared/model';
import {
  DEADLIFT,
  makeArchivedExercise,
  makeCatalog,
  makeSettings,
  makeWorkout,
  makeWorkoutExercise,
  PLANK,
  SQUAT,
  TEST_ID,
  TEST_NOW,
  testIsoAt,
} from '@setvik/shared/testing';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PART_TEST_ID, TOAST_TEST_ID } from '@/components/ui';
import { DOUBLE_TAP_MS } from '@/components/ui/use-one-at-a-time';
import { TodayScreen } from '@/features/today';
import { openSettingsDb } from '@/lib/store/testing/harness';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { mountWithToasts } from '@/testing/mount-with-toasts';
import { stopPhoneTime } from '@/testing/phone-time';
import { FROM_LEGS, legsRow, seedLegs } from '@/testing/program-workout';
import type { Mounted } from '@/testing/render-harness';
import { gesturesOn } from '@/testing/screen-gestures';
import { seedCard } from '@/testing/workout-cards';

import { forgetWorkoutUi } from '../hooks/workout-ui-store';
import { WorkoutScreen } from './workout-screen';

// «Не как в программе: …» and «Записать эти изменения в программу» (requirements 3.2, 5.5), over the real dispatcher and
// SQLite. The program has the squat and the plank; the deadlift came in place of the plank.

vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));

const { Finish, FinishSheet } = WORKOUT_TEST_ID;
const [YES, NO, SWITCH] = [
  PART_TEST_ID.action(FinishSheet),
  PART_TEST_ID.cancel(FinishSheet),
  PART_TEST_ID.toggle(FinishSheet),
];
const {
  ProgramExercises,
  ProgramExerciseSets,
  WorkoutExercises,
  WorkoutSets,
  Workouts,
  UserSettings,
} = TABLE_NAME;
const LINE = 'Не как в программе: Планка → Становая тяга';

let app: AppHarness;
let m: Mounted;
const { find, byTestId, tap } = gesturesOn(() => document.body);
const later = () => {
  act(() => {
    vi.advanceTimersByTime(DOUBLE_TAP_MS);
  });
};
const tapSlowly = (id: string) => {
  tap(id);
  later();
};
const said = () => find(TOAST_TEST_ID)?.textContent ?? '';
const isOn = () => byTestId(SWITCH).getAttribute('aria-checked');
const inProgram = () =>
  [...app.rows(ProgramExercises)]
    .sort((a, b) => a.position - b.position)
    .map(({ exerciseSlug }) => exerciseSlug);
const open = () => {
  m = mountWithToasts(<WorkoutScreen />);
};
/** The card at `place` says what it is of the program. */
const ofProgram = (id: string, links: Partial<ReturnType<typeof makeWorkoutExercise>>) => {
  const card = app.rows(WorkoutExercises).find((row) => row.id === id);
  if (card === undefined) throw new Error(`no card ${id}`);
  app.seed({ [WorkoutExercises]: [{ ...card, ...links }] });
};

beforeEach(() => {
  stopPhoneTime();
  forgetWorkoutUi();
  app = startAppHarness(makeCatalog(1, SQUAT, DEADLIFT, PLANK), openSettingsDb());
  seedLegs(app, [SQUAT.slug, PLANK.slug]);
  app.seed({ [Workouts]: [makeWorkout(FROM_LEGS)] });
  ofProgram(seedCard(app, 0, SQUAT.slug, [[80, 8]], [0]), { programExerciseId: legsRow(0) });
});
afterEach(() => {
  m.unmount();
  app.stop();
  vi.useRealTimers();
});
const replaced = () => {
  ofProgram(
    seedCard(app, 1, DEADLIFT.slug, [
      [120, 5],
      [120, 5],
    ]),
    {
      replacedProgramExerciseId: legsRow(1),
    },
  );
};

describe('the finish of a workout that is not as in its program', () => {
  it('says what differs, with a switch that is off, and leaves the program as it is', () => {
    replaced();
    open();
    tapSlowly(Finish);
    expect(byTestId(FinishSheet).textContent).toContain(LINE);
    const toggle = byTestId(SWITCH);
    expect([toggle.getAttribute('role'), isOn(), toggle.textContent]).toEqual([
      'switch',
      'false',
      'Записать эти изменения в программу',
    ]);
    tapSlowly(YES);
    expect(inProgram()).toEqual([SQUAT.slug, PLANK.slug]);
    expect(said()).toBe('Тренировка сохраненаОтменить');
  });

  it('writes them when it is on, with the sets of today, and «Отменить» gives the program back', () => {
    replaced();
    open();
    const program = () => [app.rows(ProgramExercises), app.rows(ProgramExerciseSets)];
    const before = program();
    tapSlowly(Finish);
    tapSlowly(SWITCH);
    expect(isOn()).toBe('true');
    tapSlowly(YES);
    expect(inProgram()).toEqual([SQUAT.slug, DEADLIFT.slug]);
    expect(app.rows(ProgramExerciseSets)).toMatchObject([
      { weight: 120, reps: 5 },
      { weight: 120, reps: 5 },
    ]);
    expect(said()).toBe('Тренировка сохранена · программа обновленаОтменить');
    tapSlowly(PART_TEST_ID.action(TOAST_TEST_ID));
    expect(program()).toEqual(before);
    expect(app.rows(Workouts)).toMatchObject([{ state: 'running' }]);
  });

  it('writes of a set of 20×10/8 the weaker side, for a program plans one number', () => {
    const id = seedCard(app, 1, DEADLIFT.slug, [[20, null]]);
    ofProgram(id, { replacedProgramExerciseId: legsRow(1), sides: SIDES.Apart });
    const set = app.rows(WorkoutSets).find((row) => row.workoutExerciseId === id);
    if (set === undefined) throw new Error('no set');
    const done = { isDone: true, doneAt: TEST_NOW };
    app.seed({ [WorkoutSets]: [{ ...set, repsLeft: 10, repsRight: 8, ...done }] });
    open();
    tapSlowly(Finish);
    tapSlowly(SWITCH);
    tapSlowly(YES);
    expect(inProgram()).toEqual([SQUAT.slug, DEADLIFT.slug]);
    expect(app.rows(ProgramExerciseSets)).toMatchObject([{ weight: 20, reps: 8 }]);
  });

  it('does the same on the card of a paused one', () => {
    replaced();
    app.seed({ [Workouts]: [makeWorkout({ ...FROM_LEGS, lastActionAt: testIsoAt(-7200) })] });
    m = mountWithToasts(<TodayScreen />);
    tapSlowly(Finish);
    expect(byTestId(FinishSheet).textContent).toContain(LINE);
    tapSlowly(SWITCH);
    tapSlowly(YES);
    expect(inProgram()).toEqual([SQUAT.slug, DEADLIFT.slug]);
    expect(said()).toBe('Тренировка сохранена · программа обновленаОтменить');
  });

  it('has neither once the new one is in the archive, and the finish leaves the program', () => {
    replaced();
    app.seed({
      [TABLE_NAME.ArchivedExercises]: [
        makeArchivedExercise({ exerciseSlug: DEADLIFT.slug, exerciseId: null }),
      ],
    });
    open();
    tapSlowly(Finish);
    expect(byTestId(FinishSheet).textContent).not.toContain('Не как в программе');
    expect(find(SWITCH)).toBeNull();
    tapSlowly(YES);
    expect(inProgram()).toEqual([SQUAT.slug, PLANK.slug]);
  });

  it('has the switch off again each time it opens', () => {
    replaced();
    open();
    tapSlowly(Finish);
    tapSlowly(SWITCH);
    tapSlowly(SWITCH);
    expect(isOn()).toBe('false');
    tapSlowly(SWITCH);
    tapSlowly(NO);
    tapSlowly(Finish);
    expect(isOn()).toBe('false');
  });

  it('has neither once the program has the same, nor without its workout there, also while it is open', () => {
    replaced();
    open();
    tapSlowly(Finish);
    tapSlowly(SWITCH);
    const shownAfter = (input: Parameters<AppHarness['dispatch']>[0]) => {
      act(() => {
        expect(app.dispatch(input)).toMatchObject({ ok: true });
      });
      return [byTestId(FinishSheet).textContent.includes('Не как в программе'), find(SWITCH)];
    };
    const replacement = {
      id: legsRow(5),
      replacedId: legsRow(1),
      exerciseSlug: DEADLIFT.slug,
      exerciseId: null,
      sets: [],
    };
    const same = shownAfter({ kind: COMMAND_KIND.ReplaceProgramExercise, payload: replacement });
    expect(same).toEqual([false, null]);
    shownAfter({ kind: COMMAND_KIND.RemoveProgramExercise, payload: { id: legsRow(5) } });
    expect(byTestId(FinishSheet).textContent).toContain('Не как в программе: + Становая тяга');
    const id = TEST_ID.ProgramWorkout;
    expect(shownAfter({ kind: COMMAND_KIND.DeleteProgramWorkout, payload: { id } })).toEqual([
      false,
      null,
    ]);
    tapSlowly(YES);
    expect(said()).toBe('Тренировка сохраненаОтменить');
  });

  it.each([
    [LOCALE.En, 'Not as in the program: Plank → Deadlift', 'Save these changes to the program'],
    [LOCALE.Pl, 'Inaczej niż w programie: Deska → Martwy ciąg', 'Zapisz te zmiany w programie'],
  ])('speaks the language of the app: %s', (locale, line, label) => {
    app.seed({ [UserSettings]: [makeSettings({ locale })] });
    replaced();
    open();
    tapSlowly(Finish);
    expect(byTestId(FinishSheet).textContent).toContain(line);
    expect(byTestId(SWITCH).textContent).toBe(label);
  });
});
