import { COMMAND_KIND } from '@setvik/shared/commands';
import {
  EXERCISE_TYPE,
  TABLE_NAME,
  WEIGHT_UNIT,
  EXERCISE_LIST_TEST_ID,
  WORKOUT_TEST_ID,
} from '@setvik/shared/model';
import {
  DEADLIFT,
  makeCatalog,
  makeExerciseEdits,
  makeHistory,
  makeRestTimer,
  makeSetTimer,
  makeSettings,
  makeWorkout,
  type PastCard,
  PLANK,
  SQUAT,
  testIsoAt,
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
import { seedCard, seedSuperset, seedTimedCard, setId } from '@/testing/workout-cards';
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
const { MenuNote, MenuLocked, Line, numbers } = WORKOUT_TEST_ID;
const LAST = numbers('last');
const BEST = numbers('best');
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
    expect(byTestId(Line).textContent).toBe('80×8 · 90×5 · 90×4');
    tapSlowly(Menu);
    expect([LAST, BEST].map(isChosen)).toEqual([true, false]);
    // The best time had two sets: the third one goes.
    tapSlowly(BEST);
    expect(byTestId(Line).textContent).toBe('80×8 · 100×5');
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
    expect(byTestId(Line).textContent).toBe('80×8 · 90×5 · 90×4');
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
    expect(byTestId(Line).textContent).toBe('80×8 · 80×8 · 80×8');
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
