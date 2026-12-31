import { COMMAND_KIND } from '@setvik/shared/commands';
import {
  EXERCISE_TYPE,
  SET_TIMER_MODE,
  type SetTimerMode,
  TABLE_NAME,
  EXERCISE_LIST_TEST_ID,
  WORKOUT_TEST_ID,
} from '@setvik/shared/model';
import {
  JUMP_ROPE,
  makeCatalog,
  makeRestTimer,
  makeSettings,
  makeSetTimer,
  makeWorkout,
  PLANK,
  SQUAT,
  TEST_NOW,
  testIsoAt,
} from '@setvik/shared/testing';
import { act } from 'react';
import { AppState, Dimensions } from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PART_TEST_ID, TOAST_TEST_ID } from '@/components/ui';
import { DOUBLE_TAP_MS } from '@/components/ui/use-one-at-a-time';
import { failingDb } from '@/lib/db/testing/failing-db';
import { systemClock } from '@/lib/runtime/system-clock';
import { openSettingsDb } from '@/lib/store/testing/harness';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { restartIds } from '@/testing/counted-ids';
import { mountWithToasts } from '@/testing/mount-with-toasts';
import type { Mounted } from '@/testing/render-harness';
import { gesturesOn, labelOf } from '@/testing/screen-gestures';
import { seedCard, seedTimedCard, setId, type TimedRow } from '@/testing/workout-cards';

import { forgetWorkoutUi, openCard, openSet } from '../hooks/workout-ui-store';
import { TimerZero } from './timer-zero';
import { WorkoutScreen } from './workout-screen';

// A set that runs, on the screen (requirements 5.4, and 5.2 «Пока идёт таймер подхода»), over the real
// dispatcher and SQLite, by the clock of the phone.

vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));
vi.mock('expo-router', async () => {
  const { useFocusEffect } = await import('@/testing/screen-focus');
  return { useFocusEffect, router: { dismissTo: () => undefined }, Redirect: () => null };
});

const { Planned, UntilStopped } = SET_TIMER_MODE;
const { card } = EXERCISE_LIST_TEST_ID;
const {
  Set: SET,
  Complete,
  StartTimer,
  StopTimer,
  RunningTime,
  TimerMode,
  Rest,
  RestTime,
  Locked,
  ToTimer,
  Foot,
  Rows,
  Finish,
  FinishSheet,
} = WORKOUT_TEST_ID;
const DELETE = PART_TEST_ID.delete(SET);
const TIME = `${SET}-timeSec`;
const DISTANCE = `${SET}-distance`;
const TWENTY = { timeSec: 20 };

let db: ReturnType<typeof failingDb>;
let app: AppHarness;
let m: Mounted;
let plank: string;
const listeners = new Set<(state: 'active' | 'background') => void>();
const { find, byTestId, tap, tapTwice, typeIn } = gesturesOn(() => document.body);
const open = () => {
  m = mountWithToasts(
    <>
      <WorkoutScreen />
      <TimerZero />
    </>,
  );
};
const pass = (sec: number) => {
  act(() => {
    vi.advanceTimersByTime(sec * 1000);
  });
};
/** A tap, and longer than two taps that are one. */
const tapSlowly = (id: string) => {
  tap(id);
  pass(DOUBLE_TAP_MS / 1000);
};
const goTo = (state: 'active' | 'background') => {
  act(() => {
    for (const tell of listeners) tell(state);
  });
};
/** The clock of the phone is `sec` after TEST_NOW, and nothing of the time between was seen. */
const beAt = (sec: number) => vi.setSystemTime(Date.parse(testIsoAt(sec)));
const timer = () => app.rows(TABLE_NAME.CurrentTimer);
/** The plank's sets: their time, and when each was done, in seconds after TEST_NOW. */
const planks = () =>
  app
    .rows(TABLE_NAME.WorkoutSets)
    .filter(({ workoutExerciseId }) => workoutExerciseId === plank)
    .sort((a, b) => a.position - b.position)
    .map(({ timeSec, doneAt }) => [
      timeSec,
      doneAt === null ? null : (Date.parse(doneAt) - Date.parse(TEST_NOW)) / 1000,
    ]);
const shown = () => [
  byTestId(SET).firstElementChild?.textContent,
  byTestId(RunningTime).textContent,
];
const said = () => find(TOAST_TEST_ID)?.textContent ?? '';
/** The first plank runs: its time begins at TEST_NOW. */
const seedRun = (startsAt = 0, position = 0) => {
  app.seed({
    [TABLE_NAME.CurrentTimer]: [
      makeSetTimer({ setId: setId(0, position), setStartsAt: testIsoAt(startsAt) }),
    ],
  });
};
const seedPlank = (
  timerMode: SetTimerMode = Planned,
  sets: readonly TimedRow[] = [TWENTY, TWENTY, TWENTY],
) => {
  plank = seedTimedCard(app, 0, sets, { timerMode });
};
const mode = (value: SetTimerMode) => `${TimerMode}-${value}`;

const PHONE = { width: 390, height: 800, scale: 2, fontScale: 1 };

beforeEach(() => {
  vi.spyOn(Dimensions, 'get').mockReturnValue(PHONE);
  vi.useFakeTimers({ now: Date.parse(TEST_NOW) });
  vi.spyOn(AppState, 'currentState', 'get').mockReturnValue('active');
  vi.spyOn(AppState, 'addEventListener').mockImplementation((_event, listener) => {
    const tell = listener as (state: 'active' | 'background') => void;
    listeners.add(tell);
    return { remove: () => listeners.delete(tell) };
  });
  restartIds();
  forgetWorkoutUi();
  db = failingDb(openSettingsDb());
  app = startAppHarness(makeCatalog(1, SQUAT, PLANK, JUMP_ROPE), db, systemClock);
  app.seed({
    [TABLE_NAME.UserSettings]: [makeSettings()],
    [TABLE_NAME.Workouts]: [makeWorkout()],
  });
});
afterEach(() => {
  m.unmount();
  app.stop();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('a set that runs', () => {
  it('prepares, counts down, and at 0 is done with its plan: the rest begins and the next set opens', () => {
    seedPlank();
    open();
    tap(StartTimer);
    expect(shown()).toEqual(['Приготовьтесь', '5']);
    pass(4);
    expect(shown()).toEqual(['Приготовьтесь', '1']);
    pass(1);
    expect(shown()).toEqual(['Подход 1 из 3', '0:20']);
    for (const gone of [StartTimer, TIME, PART_TEST_ID.less(TIME), Complete, Rest])
      expect(find(gone)).toBeNull();
    pass(19);
    expect(shown()[1]).toBe('0:01');
    expect(planks()[0]).toEqual([20, null]);
    pass(1);
    expect(planks()).toEqual([
      [20, 25],
      [20, null],
      [20, null],
    ]);
    expect(byTestId(SET).textContent).toContain('Подход 2');
    expect(byTestId(RestTime).textContent).toBe('1:30');
  });

  it('in «До остановки» counts on past the plan, in another colour, and «Стоп» records all of it', () => {
    seedPlank(UntilStopped);
    open();
    tap(StartTimer);
    pass(5);
    const digits = () => byTestId(RunningTime).querySelector<HTMLElement>('[dir]');
    const { color } = digits()?.style ?? {};
    pass(26);
    expect(shown()).toEqual(['Подход 1 из 3', '+0:06']);
    expect(digits()?.style.color).not.toBe(color);
    tap(StopTimer);
    // What it took goes to no other set.
    expect(planks()).toEqual([
      [26, 31],
      [20, null],
      [20, null],
    ]);
    expect(find(Rest)).not.toBeNull();
  });

  it('is not begun twice, nor stopped at once, by two fast taps', () => {
    seedPlank();
    open();
    tapTwice(StartTimer);
    tap(StopTimer);
    expect(app.applied()).toBe(1);
    expect(timer()).toMatchObject([{ setId: setId(0, 0), setStartsAt: testIsoAt(5) }]);
  });

  it('stopped while it prepares is as it was, and nothing is said', () => {
    seedPlank();
    act(() => {
      openSet({ cardId: plank, setId: setId(0, 1) });
    });
    open();
    tapSlowly(StartTimer);
    pass(2);
    tap(StopTimer);
    expect([timer(), said()]).toEqual([[], '']);
    expect(planks()).toEqual([
      [20, null],
      [20, null],
      [20, null],
    ]);
    // The set that was tried, not the first one.
    expect(byTestId(SET).textContent).toContain('Подход 2');
    expect(byTestId(TIME).textContent).toBe('0:20');
  });

  it('stopped before 5 seconds is not recorded, and says so', () => {
    seedPlank();
    seedRun();
    beAt(4.9);
    open();
    tap(StopTimer);
    expect([timer(), planks()[0]]).toEqual([[], [20, null]]);
    expect(said()).toBe('Меньше 5 секунд — подход не записан');
  });

  it('stopped at the moment of 0 is recorded once, with its plan', () => {
    seedPlank();
    seedRun();
    beAt(19.5);
    open();
    // «Стоп» is tapped as the time is over, before the timer of the screen came to it.
    beAt(20.02);
    tap(StopTimer);
    pass(2);
    expect(planks()).toEqual([
      [20, 20],
      [20, null],
      [20, null],
    ]);
    expect(app.applied()).toBe(1);
    expect(byTestId(SET).textContent).toContain('Подход 2');
  });

  it('switched to «По таймеру» past the plan is recorded at once, and the next set opens', () => {
    seedPlank(UntilStopped);
    seedRun();
    beAt(33.4);
    open();
    tap(mode(Planned));
    expect(planks()[0]).toEqual([33, 33.4]);
    expect(byTestId(SET).textContent).toContain('Подход 2');
    expect(find(StartTimer)).not.toBeNull();
  });

  it('switched before 0 does at 0 what the mode says then', () => {
    seedPlank();
    seedRun();
    open();
    tap(mode(UntilStopped));
    pass(25);
    expect(shown()[1]).toBe('+0:05');
    tap(mode(Planned));
    expect(planks()[0]).toEqual([25, 25]);
  });

  it('is not begun without a time', () => {
    plank = seedTimedCard(app, 0, [{ timeSec: null }]);
    open();
    expect(byTestId(StartTimer).getAttribute('aria-disabled')).toBe('true');
    tap(PART_TEST_ID.more(TIME));
    tap(StartTimer);
    expect(timer()).toHaveLength(1);
  });

  it('ends the rest that runs', () => {
    seedPlank(Planned, [{ ...TWENTY, isDone: true }, TWENTY, TWENTY]);
    app.seed({ [TABLE_NAME.CurrentTimer]: [makeRestTimer({ setId: setId(0, 0) })] });
    beAt(30);
    open();
    tap(StartTimer);
    expect(find(Rest)).toBeNull();
    expect(app.rows(TABLE_NAME.EndedRest)).toMatchObject([{ endedAt: testIsoAt(30) }]);
    pass(25);
    const second = app.rows(TABLE_NAME.WorkoutSets).find(({ id }) => id === setId(0, 1));
    expect(second).toMatchObject({ restBeforeSec: 30, isRestApproximate: false });
  });

  it('of cardio takes the distance that is typed while it runs', () => {
    plank = seedTimedCard(app, 0, [{ timeSec: 60 }], {
      exerciseSlug: JUMP_ROPE.slug,
      type: EXERCISE_TYPE.Cardio,
      recordsDistance: true,
      recordsTime: true,
      timerMode: UntilStopped,
    });
    seedRun();
    beAt(70);
    open();
    typeIn(`${DISTANCE}-field`, '2,5');
    tap(StopTimer);
    expect(app.rows(TABLE_NAME.WorkoutSets)).toMatchObject([
      { timeSec: 70, distance: 2.5, doneAt: testIsoAt(70) },
    ]);
  });

  it('TalkBack hears what each part is, and no time by itself', () => {
    seedPlank(UntilStopped);
    open();
    const labels = (...ids: string[]) => ids.map((id) => labelOf(byTestId(id)));
    expect(labels(StartTimer, DELETE)).toEqual(['Старт: Подход 1', 'Удалить: Подход 1']);
    tap(StartTimer);
    expect(labels(RunningTime, StopTimer)).toEqual(['Приготовьтесь: 5', 'Стоп: Подход 1']);
    pass(13);
    expect(labels(RunningTime)).toEqual(['Осталось 0:12']);
    pass(18);
    expect(labels(RunningTime)).toEqual(['Сверх плана 0:06']);
    expect(byTestId(SET).querySelector('[aria-live]')).toBeNull();
  });
});

describe('the app opened again', () => {
  it('while the set runs stands at it, though the turn is at another', () => {
    seedPlank();
    seedCard(app, 1, SQUAT.slug, [[80, 8]], [0]);
    seedRun(0, 2);
    beAt(7);
    open();
    expect(byTestId(card(0)).contains(byTestId(SET))).toBe(true);
    expect(shown()).toEqual(['Подход 3 из 3', '0:13']);
  });

  it('past 0 has it done as of 0, and the rest runs since then', () => {
    seedPlank();
    seedRun();
    beAt(50);
    open();
    expect(planks()[0]).toEqual([20, 20]);
    expect(byTestId(RestTime).textContent).toBe('1:00');
  });

  it('past the plan in «До остановки» goes on', () => {
    seedPlank(UntilStopped);
    seedRun();
    beAt(80);
    open();
    expect(shown()).toEqual(['Подход 1 из 3', '+1:00']);
    expect(planks()[0]).toEqual([20, null]);
  });
});

describe('the end at 0', () => {
  it('comes on another screen too, and opens the turn over the exercise that is looked at', () => {
    seedPlank();
    seedCard(app, 1, SQUAT.slug, [[80, 8]]);
    seedRun();
    open();
    tapSlowly(card(1));
    expect(byTestId(card(1)).contains(byTestId(SET))).toBe(true);
    pass(20);
    expect(planks()[0]).toEqual([20, 20]);
    expect(byTestId(card(0)).contains(byTestId(SET))).toBe(true);
  });

  it('does not come when the mode was switched just before, and the screen has not followed yet', () => {
    seedPlank();
    seedRun();
    beAt(19.5);
    open();
    act(() => {
      tap(mode(UntilStopped));
      vi.advanceTimersByTime(1000);
    });
    expect([planks()[0], timer().length]).toEqual([[20, null], 1]);
    pass(4);
    expect(shown()[1]).toBe('+0:04');
  });

  it('of a set that was stopped just before does not stop the next one', () => {
    seedPlank();
    seedRun();
    beAt(19.5);
    open();
    const next = { setId: setId(0, 1), setStartsAt: testIsoAt(24.5) };
    act(() => {
      tap(StopTimer);
      const payload = { id: next.setId, startedAt: testIsoAt(19.5) };
      app.dispatch({ kind: COMMAND_KIND.StartTimedSet, payload });
      vi.advanceTimersByTime(1000);
    });
    expect(timer()).toMatchObject([next]);
  });

  it('waits for the clock when that was set back, and comes as the app returns when it passed meanwhile', () => {
    seedPlank();
    seedRun();
    open();
    beAt(-30);
    pass(20);
    expect(planks()[0]).toEqual([20, null]);
    goTo('background');
    beAt(100);
    goTo('active');
    expect(planks()[0]).toEqual([20, 20]);
  });

  it('that could not be written is said once, and is written when the app returns', () => {
    seedPlank();
    seedRun();
    open();
    db.failOnce(`INTO ${TABLE_NAME.WorkoutSets}`);
    pass(20);
    expect([planks()[0], timer().length]).toEqual([[20, null], 1]);
    expect(said()).toBe('Не получилось, ничего не изменено');
    pass(3);
    expect(shown()[1]).toBe('0:00');
    goTo('background');
    goTo('active');
    expect(planks()[0]).toEqual([20, 20]);
  });

  it('counts the sets of the open «Завершить тренировку?» again', () => {
    seedPlank(Planned, [{ ...TWENTY, isDone: true }, TWENTY, TWENTY]);
    seedRun(0, 1);
    open();
    tapSlowly(Finish);
    const text = () => byTestId(FinishSheet).textContent;
    expect(text()).toContain('Сделано 1 из 3 подходов');
    expect(text()).toContain('2 не сделаны');
    pass(20);
    expect(text()).toContain('Сделано 2 из 3 подходов');
    expect(text()).toContain('1 не сделан');
  });
});

describe('what is only looked at while a set runs', () => {
  it('another exercise says why, and «К подходу» opens the one that runs', () => {
    seedPlank();
    seedCard(app, 1, SQUAT.slug, [[80, 8]]);
    seedRun();
    openCard(plank);
    open();
    expect(byTestId(card(0)).style.boxShadow).toContain('inset');
    tapSlowly(card(1));
    expect(labelOf(byTestId(card(0)))).toBe('Планка, сделано 0 из 3 подходов, идёт подход');
    expect(byTestId(Locked).textContent).toBe(
      'Идёт подход · Планка. Чтобы делать это упражнение, остановите подход.К подходу',
    );
    for (const gone of [Complete, DELETE]) expect(find(gone)).toBeNull();
    tapSlowly(ToTimer);
    expect(shown()[0]).toBe('Подход 1 из 3');
  });

  it('another set of the same exercise too, without «Удалить» and «Старт»', () => {
    seedPlank();
    seedRun();
    open();
    tapSlowly(PART_TEST_ID.toggle(Foot));
    tapSlowly(PART_TEST_ID.row(Rows, 2));
    expect(byTestId(Locked).textContent).toBe(
      'Идёт подход 1. Чтобы делать другой, остановите его.К подходу',
    );
    for (const gone of [StartTimer, StopTimer, TimerMode, DELETE, Complete])
      expect(find(gone)).toBeNull();
    tapSlowly(ToTimer);
    expect(shown()[0]).toBe('Подход 1 из 3');
    expect(find(PART_TEST_ID.toggle(Foot))).not.toBeNull();
  });
});

describe('«Удалить» of a set with a time', () => {
  it('takes one that does not run, with «Отменить»; the only one stays', () => {
    seedPlank(Planned, [TWENTY, TWENTY]);
    open();
    tapSlowly(DELETE);
    expect(planks()).toHaveLength(1);
    expect(find(DELETE)).toBeNull();
    tapSlowly(PART_TEST_ID.action(TOAST_TEST_ID));
    expect(planks()).toHaveLength(2);
    expect(find(DELETE)).not.toBeNull();
  });

  it('of the one that runs says to stop it first', () => {
    seedPlank();
    seedRun();
    open();
    tap(DELETE);
    expect(said()).toBe('Сначала остановите подход');
    expect([planks().length, timer().length]).toEqual([3, 1]);
  });

  it.each([
    ['lies in the corner', {}, true],
    ['with a font of 200% is in the line of the name', { fontScale: 2 }, false],
    [
      'on a narrow phone is there too, where «Подход 10 из 12» would run into it',
      { width: 360 },
      false,
    ],
  ])('%s', (_name, phone, isInCorner) => {
    vi.spyOn(Dimensions, 'get').mockReturnValue({ ...PHONE, ...phone });
    seedPlank();
    open();
    expect(byTestId(DELETE).style.position === 'absolute').toBe(isInCorner);
  });
});

describe('the ticking', () => {
  it('renders only the time: no card, no button and no message', () => {
    seedPlank();
    seedCard(app, 1, SQUAT.slug, [[80, 8]]);
    seedRun();
    open();
    m.reset();
    for (let second = 0; second < 3; second += 1) pass(1);
    expect(m.renders.get('RunningTime')).toBe(3);
    expect([...m.renders.keys()].sort()).toEqual(['RunningTime', 'WorkoutClock']);
  });

  it('leaves no timer behind, once the set ends and once the screens go', () => {
    seedPlank(UntilStopped);
    seedRun();
    open();
    // The clock of the workout, the time of the set, and the pause of a workout left so; no 0 is waited for.
    expect(vi.getTimerCount()).toBe(3);
    tapSlowly(mode(Planned));
    // The 0 instead of the pause.
    expect(vi.getTimerCount()).toBe(3);
    pass(20);
    pass(1);
    // The clock, the rest, and its end, which begins the next set.
    expect(vi.getTimerCount()).toBe(3);
    m.unmount();
    expect([vi.getTimerCount(), listeners.size]).toEqual([0, 0]);
  });
});
