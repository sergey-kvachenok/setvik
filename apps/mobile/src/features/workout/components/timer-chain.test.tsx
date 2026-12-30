import {
  SET_TIMER_MODE,
  TABLE_NAME,
  EXERCISE_LIST_TEST_ID,
  WORKOUT_TEST_ID,
} from '@setvik/shared/model';
import {
  makeCatalog,
  makeSettings,
  makeSetTimer,
  makeWorkout,
  PLANK,
  SQUAT,
  TEST_NOW,
  testIsoAt,
} from '@setvik/shared/testing';
import { act } from 'react';
import { AppState } from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PART_TEST_ID } from '@/components/ui';
import { DOUBLE_TAP_MS } from '@/components/ui/use-one-at-a-time';
import { systemClock } from '@/lib/runtime/system-clock';
import type { TimerSignal } from '@/lib/timer-signal/timer-signal';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { mountWithToasts } from '@/testing/mount-with-toasts';
import type { Mounted } from '@/testing/render-harness';
import { gesturesOn, labelOf } from '@/testing/screen-gestures';
import { seedCard, seedTimedCard, setId } from '@/testing/workout-cards';

import { forgetWorkoutUi } from '../hooks/workout-ui-store';
import { TimerSignals } from './timer-signals';
import { TimerZero } from './timer-zero';
import { WorkoutScreen } from './workout-screen';

// «По таймеру» goes on by itself (requirements 5.4), over the real dispatcher and SQLite: in front, and in an
// app that is opened after its phone went on without it. The phone's own code answers what sounded.

const phone = vi.hoisted(() => ({
  follow: vi.fn(),
  stop: vi.fn(),
  hasSounded: vi.fn<TimerSignal['hasSounded']>(),
  askForNotificationsOnce: vi.fn(() => Promise.resolve(false)),
  addListener: vi.fn(() => ({ remove: () => undefined })),
}));
const screens = vi.hoisted(() => ({ dismissTo: vi.fn() }));
const sink = vi.hoisted(() => ({ reportError: vi.fn() }));
vi.mock('@/lib/timer-signal/timer-signal-module', () => ({ timerSignal: phone }));
vi.mock('@/lib/errors/error-sink', () => sink);
vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));
vi.mock('expo-linking', () => ({ createURL: (path: string) => path }));
vi.mock('expo-router', async () => {
  const { useFocusEffect } = await import('@/testing/screen-focus');
  return { useFocusEffect, router: { dismissTo: screens.dismissTo }, Redirect: () => null };
});

const { Planned, UntilStopped } = SET_TIMER_MODE;
const { card } = EXERCISE_LIST_TEST_ID;
const {
  Set: SET,
  StartTimer,
  StopTimer,
  TimerMode,
  RunningTime,
  Rest,
  RestOpen,
  RestTime,
  RestLess,
  RestMore,
  RestEnd,
  Finish,
  FinishSheet,
  Complete,
  TakeExercise,
} = WORKOUT_TEST_ID;

let app: AppHarness;
let m: Mounted;
let plank: string;
const activity = { now: 'active' as 'active' | 'background' };
const listeners = new Set<(state: 'active' | 'background') => void>();
const { find, byTestId, tap } = gesturesOn(() => document.body);
const open = () => {
  m = mountWithToasts(
    <>
      <WorkoutScreen />
      <TimerSignals />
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
  activity.now = state;
  act(() => {
    for (const tell of [...listeners]) tell(state);
  });
};
const seconds = (iso: string | null): number | null =>
  iso === null ? null : (Date.parse(iso) - Date.parse(TEST_NOW)) / 1000;
/** When each set of the plank was done, and the rest before it. */
const planks = () =>
  app
    .rows(TABLE_NAME.WorkoutSets)
    .filter(({ workoutExerciseId }) => workoutExerciseId === plank)
    .sort((a, b) => a.position - b.position)
    .map(({ doneAt, restBeforeSec }) => [seconds(doneAt), restBeforeSec]);
const timer = () => app.rows(TABLE_NAME.CurrentTimer);
const runsSince = (position: number, sec: number) => [
  expect.objectContaining({ setId: setId(0, position), setStartsAt: testIsoAt(sec) }) as unknown,
];
const mode = (value: string) => `${TimerMode}-${value}`;
const nameOfOpen = () => byTestId(SET).firstElementChild?.textContent;
/** The last signal that came was told for `sec`. */
const soundedTo = (sec: number) => {
  phone.hasSounded.mockImplementation((at) => at <= Date.parse(testIsoAt(sec)));
};
/** «Старт» of the first of 3 × 0:20 was 5 seconds before TEST_NOW, and the app was closed since. */
const openedAt = (sec: number) => {
  app.seed({ [TABLE_NAME.CurrentTimer]: [makeSetTimer({ setId: setId(0, 0) })] });
  vi.setSystemTime(Date.parse(testIsoAt(sec)));
  open();
};

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse(TEST_NOW) });
  vi.clearAllMocks();
  phone.hasSounded.mockReturnValue(true);
  activity.now = 'active';
  vi.spyOn(AppState, 'currentState', 'get').mockImplementation(() => activity.now);
  vi.spyOn(AppState, 'addEventListener').mockImplementation((_event, listener) => {
    const tell = listener as (state: 'active' | 'background') => void;
    listeners.add(tell);
    return { remove: () => listeners.delete(tell) };
  });
  forgetWorkoutUi();
  app = startAppHarness(makeCatalog(1, SQUAT, PLANK), undefined, systemClock);
  app.seed({
    [TABLE_NAME.UserSettings]: [makeSettings()],
    [TABLE_NAME.Workouts]: [makeWorkout()],
  });
  plank = seedTimedCard(app, 0, [{ timeSec: 20 }, { timeSec: 20 }, { timeSec: 20 }], {
    restSec: 15,
  });
  seedCard(app, 1, SQUAT.slug, [[80, 8]]);
});
afterEach(() => {
  m.unmount();
  app.stop();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('in front', () => {
  it('each set ends, rests and begins by itself, and the rest after the last one is ordinary', () => {
    open();
    tapSlowly(StartTimer);
    pass(25);
    expect(byTestId(RestOpen).textContent).toBe('Следующий подход через');
    expect(labelOf(byTestId(RestOpen))).toBe('Следующий подход через. Открыть: Планка');
    // The user looks at another exercise meanwhile: the set that begins opens.
    tapSlowly(card(1));
    pass(15);
    expect(find(Rest)).toBeNull();
    expect(byTestId(card(0)).contains(byTestId(SET))).toBe(true);
    expect(nameOfOpen()).toContain('Подход 2 из 3');
    pass(20 + 15 + 20);
    expect(planks()).toEqual([
      [25, null],
      [60, 15],
      [95, 15],
    ]);
    expect(byTestId(RestOpen).textContent).toBe('Отдых · Планка');
    pass(15);
    expect(byTestId(RestOpen).textContent).toBe('Отдых окончен');
    // It saw each 0 itself.
    expect(phone.hasSounded).not.toHaveBeenCalled();
  });

  it('«Начать подход» and «−15 с» past the end begin the next set at once, without «Приготовьтесь»', () => {
    open();
    tapSlowly(StartTimer);
    pass(25);
    tapSlowly(card(1));
    tapSlowly(RestEnd);
    expect(nameOfOpen()).toContain('Подход 2 из 3');
    pass(20);
    tapSlowly(RestLess);
    expect(find(Rest)).toBeNull();
    expect(nameOfOpen()).toContain('Подход 3 из 3');
    expect(byTestId(RunningTime).textContent).toMatch(/^0:(20|19)$/);
  });

  it.each([
    [Planned, 25, 'Следующий подход через'],
    [UntilStopped, 30, 'Отдых · Планка'],
  ])(
    'in «%s» «Перейти к этому упражнению» of another one ends the rest, and no set begins',
    (by, sec, said) => {
      open();
      tapSlowly(mode(by));
      tapSlowly(StartTimer);
      pass(sec);
      if (by === UntilStopped) tapSlowly(StopTimer);
      expect(byTestId(RestOpen).textContent).toBe(said);
      tapSlowly(card(1));
      phone.stop.mockClear();
      tapSlowly(TakeExercise);
      // No signal and no line of that rest is left on the phone.
      expect(phone.stop).toHaveBeenCalled();
      phone.follow.mockClear();
      pass(120);
      expect(timer()).toEqual([]);
      expect(phone.follow).not.toHaveBeenCalled();
      expect(find(Rest)).toBeNull();
      expect(byTestId(card(1)).contains(byTestId(Complete))).toBe(true);
      expect(planks().slice(1)).toEqual([
        [null, null],
        [null, null],
      ]);
    },
  );

  it('a rest that led to its next set by the tap is not left: that set runs', () => {
    open();
    tapSlowly(StartTimer);
    pass(25);
    tapSlowly(card(1));
    act(() => {
      const button = byTestId(TakeExercise);
      vi.advanceTimersByTime(15_000);
      button.click();
    });
    expect(timer()).toEqual(runsSince(1, 40));
    expect(byTestId(card(0)).contains(byTestId(RunningTime))).toBe(true);
  });

  it('«До остановки» in the rest says at once that the next set waits, and its end ends the chain', () => {
    open();
    tapSlowly(StartTimer);
    pass(26);
    tapSlowly(mode(UntilStopped));
    expect(byTestId(RestOpen).textContent).toBe('Отдых · Планка');
    tapSlowly(mode(Planned));
    expect(byTestId(RestOpen).textContent).toBe('Следующий подход через');
    tapSlowly(mode(UntilStopped));
    pass(15);
    expect(byTestId(RestOpen).textContent).toBe('Отдых окончен');
    tapSlowly(mode(Planned));
    tapSlowly(RestMore);
    expect(byTestId(RestOpen).textContent).toBe('Отдых · Планка');
    pass(20);
    expect(byTestId(RestOpen).textContent).toBe('Отдых окончен');
    expect(planks()[1]).toEqual([null, null]);
    expect(find(StartTimer)).not.toBeNull();
  });

  it('after «Стоп» the next set waits for «Старт»', () => {
    open();
    tapSlowly(StartTimer);
    pass(12);
    tapSlowly(StopTimer);
    expect(byTestId(RestOpen).textContent).toBe('Отдых · Планка');
    pass(20);
    expect(byTestId(RestOpen).textContent).toBe('Отдых окончен');
  });

  it('once «Завершить тренировку?» was opened nothing begins by itself, after «Отмена» neither', () => {
    open();
    tapSlowly(StartTimer);
    pass(25 + 15);
    expect(timer()).toEqual(runsSince(1, 40));
    tapSlowly(Finish);
    pass(20);
    // The set that ended under the sheet is counted.
    expect(byTestId(FinishSheet).textContent).toContain('Сделано 2 из 4 подходов');
    tapSlowly(PART_TEST_ID.cancel(FinishSheet));
    expect(byTestId(RestOpen).textContent).toBe('Отдых · Планка');
    pass(30);
    expect(planks()[2]).toEqual([null, null]);
    expect(timer()).toMatchObject([{ setId: setId(0, 1), setStartsAt: null }]);
  });
});

describe('the app opened after its phone went on alone', () => {
  it('writes every set whose signals came, as an app in front would have', () => {
    openedAt(2_000);
    expect(planks()).toEqual([
      [20, null],
      [55, 15],
      [90, 15],
    ]);
    expect(byTestId(RestOpen).textContent).toBe('Отдых окончен');
    expect(byTestId(RestTime).textContent).toBe('+31:35');
    expect(phone.hasSounded.mock.calls.map(([at]) => (at - Date.parse(TEST_NOW)) / 1000)).toEqual([
      20, 35, 55, 70, 90,
    ]);
  });

  it('writes them at their own times after the pause has come too, which counts from the last of them', () => {
    // The last set was over at 90 and its rest at 105: paused 35 minutes after that, at 2205.
    openedAt(2_204);
    expect(screens.dismissTo).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(planks().map(([doneAt]) => doneAt)).toEqual([20, 55, 90]);
    expect(app.rows(TABLE_NAME.Workouts)).toMatchObject([
      { lastActionAt: testIsoAt(90), pausedSec: 0 },
    ]);
    expect(screens.dismissTo).toHaveBeenCalledExactlyOnceWith('/(tabs)/today');
  });

  it('in the middle goes on from there', () => {
    openedAt(40);
    expect(planks()[0]).toEqual([20, null]);
    expect(timer()).toEqual(runsSince(1, 35));
    expect(byTestId(RunningTime).textContent).toBe('0:15');
    pass(15);
    expect(planks()[1]).toEqual([55, 15]);
  });

  it('leaves the set not done whose signals broke off, and the ones after it', () => {
    soundedTo(35);
    openedAt(300);
    expect(planks()).toEqual([
      [20, null],
      [null, null],
      [null, null],
    ]);
    expect(timer()).toEqual([]);
    expect(find(StartTimer)).not.toBeNull();
    // Begun again, it still has the rest before it.
    tap(StartTimer);
    pass(25);
    expect(planks()[1]).toEqual([325, 15]);
  });

  it('has an ordinary rest over when the start of the next set did not come', () => {
    soundedTo(20);
    openedAt(300);
    expect(planks()[0]).toEqual([20, null]);
    expect(byTestId(RestOpen).textContent).toBe('Отдых окончен');
    expect(byTestId(RestTime).textContent).toBe('+4:25');
    expect(timer()).toMatchObject([{ setId: setId(0, 0), goesOn: false }]);
  });

  it('waits while the signal may still come, and then does what came of it', () => {
    phone.hasSounded.mockReturnValue(null);
    openedAt(22);
    expect(byTestId(RunningTime).textContent).toBe('0:00');
    // Nothing is told while it waits: the phone goes on with what it has.
    expect(phone.follow).not.toHaveBeenCalled();
    pass(2);
    expect(planks()[0]).toEqual([null, null]);
    soundedTo(20);
    pass(1);
    expect(planks()[0]).toEqual([20, null]);
    expect(byTestId(RestOpen).textContent).toBe('Следующий подход через');
    expect(phone.follow).toHaveBeenCalledTimes(1);
  });

  it('that cannot ask has the set not done, and says so to us', () => {
    phone.hasSounded.mockImplementation(() => {
      throw new Error('no answer');
    });
    openedAt(300);
    expect([planks()[0], timer()]).toEqual([[null, null], []]);
    expect(sink.reportError.mock.calls).toEqual([
      ['signal', 'the phone did not say what sounded', new Error('no answer')],
    ]);
  });

  it('before the end of the set goes on with it', () => {
    soundedTo(-5);
    openedAt(5);
    expect(byTestId(RunningTime).textContent).toBe('0:15');
    pass(15);
    expect(planks()[0]).toEqual([20, null]);
  });
});

it('away from the screen it writes nothing: what sounded is asked for as it returns', () => {
  open();
  tapSlowly(StartTimer);
  goTo('background');
  pass(45);
  expect(planks()[0]).toEqual([null, null]);
  soundedTo(25);
  goTo('active');
  expect(planks()[0]).toEqual([25, null]);
  expect(byTestId(RestOpen).textContent).toBe('Отдых окончен');
});
