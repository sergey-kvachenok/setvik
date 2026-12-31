import { COMMAND_KIND } from '@setvik/shared/commands';
import {
  LOCALE,
  type Locale,
  SET_TIMER_MODE,
  TABLE_NAME,
  WORKOUT_TEST_ID,
} from '@setvik/shared/model';
import {
  makeCatalog,
  makeRestTimer,
  makeSettings,
  makeSetTimer,
  makeWorkout,
  SQUAT,
  PLANK,
} from '@setvik/shared/testing';
import { getCalendars } from 'expo-localization';
import { router } from 'expo-router';
import { act } from 'react';
import { AppState } from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PART_TEST_ID, TOAST_TEST_ID } from '@/components/ui';
import { DOUBLE_TAP_MS } from '@/components/ui/use-one-at-a-time';
import { TodayScreen } from '@/features/today';
import { systemClock } from '@/lib/runtime/system-clock';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { mountWithToasts } from '@/testing/mount-with-toasts';
import type { Mounted } from '@/testing/render-harness';
import { gesturesOn, labelOf } from '@/testing/screen-gestures';
import { seedCard, seedTimedCard, setId } from '@/testing/workout-cards';

import { forgetWorkoutUi } from '../hooks/workout-ui-store';
import { WorkoutScreen } from './workout-screen';

// A forgotten workout on the screens (requirements 5.8), over the real dispatcher and SQLite: it began at 19:00,
// and the last set was at 19:42 with a rest to 19:45.

const phone = vi.hoisted(() => ({ zone: 0 }));
vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));
vi.mock('@/lib/runtime/system-clock', async (original) => ({
  ...(await original<typeof import('@/lib/runtime/system-clock')>()),
  systemZone: () => phone.zone,
}));

const { Paused, Resume, Running, Finish, FinishSheet, Cancel, Clock, Start, Complete } =
  WORKOUT_TEST_ID;
const { Workouts, WorkoutExercises, WorkoutSets, CurrentTimer, UserSettings } = TABLE_NAME;
const UNDO = PART_TEST_ID.action(TOAST_TEST_ID);
const EIGHT = [80, 8] as const;
const at = (time: string): string => `2026-01-05T${time}.000Z`;

let app: AppHarness;
let m: Mounted;
const listeners = new Set<(state: 'active' | 'background') => void>();
const activity = { now: 'active' as 'active' | 'background' };
const { find, byTestId, tap, tapTwice } = gesturesOn(() => document.body);
const pass = (sec: number) => {
  act(() => {
    vi.advanceTimersByTime(sec * 1000);
  });
};
const goTo = (state: 'active' | 'background') => {
  activity.now = state;
  act(() => {
    for (const tell of [...listeners]) tell(state);
  });
};
const later = () => {
  pass(DOUBLE_TAP_MS / 1000);
};
const said = () => find(TOAST_TEST_ID)?.textContent ?? '';
const beAt = (time: string) => vi.setSystemTime(Date.parse(at(time)));
const openToday = (time: string) => {
  beAt(time);
  m = mountWithToasts(<TodayScreen />);
};
const openWorkout = (time: string) => {
  beAt(time);
  m = mountWithToasts(<WorkoutScreen />);
};
const speak = (locale: Locale) => {
  app.seed({ [UserSettings]: [makeSettings({ locale })] });
};
/** With a set done at 19:42 and its rest, or with none. */
const forget = (isAnyDone = true) => {
  app.seed({
    [Workouts]: [makeWorkout({ startedAt: at('19:00:00'), lastActionAt: at('19:42:00') })],
  });
  seedCard(app, 0, SQUAT.slug, [EIGHT, EIGHT], isAnyDone ? [0] : []);
  if (!isAnyDone) return;
  app.seed({
    [CurrentTimer]: [makeRestTimer({ setId: setId(0, 0), restEndsAt: at('19:45:00') })],
  });
};

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse(at('19:42:00')) });
  activity.now = 'active';
  phone.zone = 0;
  vi.spyOn(AppState, 'currentState', 'get').mockImplementation(() => activity.now);
  vi.spyOn(AppState, 'addEventListener').mockImplementation((_event, listener) => {
    const tell = listener as (state: 'active' | 'background') => void;
    listeners.add(tell);
    return { remove: () => listeners.delete(tell) };
  });
  forgetWorkoutUi();
  app = startAppHarness(makeCatalog(1, SQUAT, PLANK), undefined, systemClock);
  app.seed({ [UserSettings]: [makeSettings()] });
});
afterEach(() => {
  m.unmount();
  app.stop();
  vi.useRealTimers();
  vi.mocked(router.push).mockReset();
  vi.mocked(router.dismissTo).mockReset();
  vi.mocked(getCalendars).mockReset();
  vi.restoreAllMocks();
});

describe('the card of a paused workout', () => {
  it.each([
    [LOCALE.Ru, true, ['На паузе', 'Тренировка', '42:00', 'с 19:42', 'Продолжить', 'Завершить']],
    [LOCALE.En, true, ['Paused', 'Workout', '42:00', 'since 19:42', 'Continue', 'Finish']],
    [
      LOCALE.Pl,
      false,
      ['Wstrzymany', 'Trening', '42:00', 'od 19:42', 'Kontynuuj', 'Anuluj trening'],
    ],
    [
      LOCALE.Ru,
      false,
      ['На паузе', 'Тренировка', '42:00', 'с 19:42', 'Продолжить', 'Отменить тренировку'],
    ],
  ])('says since when, with its two buttons (%s, a done set: %s)', (locale, isAnyDone, texts) => {
    forget(isAnyDone);
    speak(locale);
    openToday('22:00:00');
    expect(byTestId(Paused).textContent).toBe(texts.join(''));
    const [paused = '', name = '', time = '', since = ''] = texts;
    expect(byTestId(Paused).firstElementChild?.getAttribute('aria-label')).toBe(
      `${paused}. ${name}. ${time}, ${since}`,
    );
    expect(find(Running)).toBeNull();
    // Another one cannot begin meanwhile.
    expect(find(Start)).toBeNull();
    pass(60);
    expect(byTestId(Clock).textContent).toBe('42:00');
  });

  it('writes the time in the twelve hours and the zone of the phone, and follows both when the app returns', () => {
    vi.mocked(getCalendars).mockReturnValue([{ uses24hourClock: false }] as never);
    forget();
    speak(LOCALE.En);
    openToday('22:00:00');
    expect(byTestId(Paused).textContent).toMatch(/since 7:42\sPM/);
    vi.mocked(getCalendars).mockReturnValue([{ uses24hourClock: true }] as never);
    // Three hours to the east.
    phone.zone = 180;
    goTo('background');
    goTo('active');
    expect(byTestId(Paused).textContent).toContain('since yesterday, 22:42');
  });

  // The last action was on the 5th of January at 19:42 of UTC.
  it.each([
    ['that evening', '2026-01-05T23:59:00.000Z', 0, 'с 19:42'],
    ['ten minutes after midnight', '2026-01-06T00:10:00.000Z', 0, 'со вчера, 19:42'],
    ['the next evening', '2026-01-06T23:59:00.000Z', 0, 'со вчера, 19:42'],
    ['two days later', '2026-01-07T00:10:00.000Z', 0, 'с 5 янв, 19:42'],
    ['in another year', '2027-01-02T10:00:00.000Z', 0, 'с 5 янв 2026, 19:42'],
    // Three hours to the west it is still the 5th, 22:10.
    ['on the same day of the phone', '2026-01-06T01:10:00.000Z', -180, 'с 16:42'],
    // Three hours to the east it is the 6th already, 00:30.
    ['on the next day of the phone', '2026-01-05T21:30:00.000Z', 180, 'со вчера, 22:42'],
  ])('names the day unless it is today: %s', (_name, now, ahead, text) => {
    phone.zone = ahead;
    forget();
    vi.setSystemTime(Date.parse(now));
    m = mountWithToasts(<TodayScreen />);
    expect(byTestId(Paused).textContent).toContain(`${text}Продолжить`);
    expect(byTestId(Paused).firstElementChild?.getAttribute('aria-label')).toMatch(
      new RegExp(`, ${text}$`),
    );
  });

  it('names it once the app returns on another day, and waits for no midnight', () => {
    forget();
    openToday('23:59:00');
    expect(byTestId(Paused).textContent).toContain('с 19:42');
    expect(vi.getTimerCount()).toBe(0);
    goTo('background');
    vi.setSystemTime(Date.parse('2026-01-06T00:01:00.000Z'));
    goTo('active');
    expect(byTestId(Paused).textContent).toContain('со вчера, 19:42');
  });

  it('comes at its moment, in place of the running one, and while the app was away', () => {
    forget();
    openToday('20:19:58');
    expect(find(Running)).not.toBeNull();
    pass(1);
    expect(find(Paused)).toBeNull();
    pass(1);
    expect(find(Paused)).not.toBeNull();
    expect(find(Running)).toBeNull();
    m.unmount();
    openToday('19:50:00');
    goTo('background');
    beAt('21:00:00');
    expect(find(Running)).not.toBeNull();
    goTo('active');
    expect(find(Paused)).not.toBeNull();
  });

  it('leaves no timer and no listener behind', () => {
    forget();
    openToday('19:50:00');
    m.unmount();
    expect([vi.getTimerCount(), listeners.size]).toEqual([0, 0]);
    openToday('22:00:00');
    m.unmount();
    expect([vi.getTimerCount(), listeners.size]).toEqual([0, 0]);
  });
});

describe('«Продолжить»', () => {
  it('goes on without the pause, on the screen of the workout, once', () => {
    forget();
    openToday('20:40:00');
    tapTwice(Resume);
    expect(app.rows(Workouts)).toMatchObject([
      { state: 'running', lastActionAt: at('20:40:00'), pausedSec: 3_480 },
    ]);
    expect(app.applied()).toBe(1);
    expect(vi.mocked(router.push).mock.calls).toEqual([['/workout']]);
    expect(byTestId(Clock).textContent).toBe('42:00');
    pass(5);
    expect(byTestId(Clock).textContent).toBe('42:05');
    expect(find(Paused)).toBeNull();
  });

  it('on the running card answers the question that stands, and is no pause two minutes later', () => {
    forget(false);
    // 33 minutes after the last action.
    openToday('20:15:00');
    tapTwice(Running);
    expect(vi.mocked(router.push).mock.calls).toEqual([['/workout']]);
    expect(app.rows(Workouts)).toMatchObject([{ lastActionAt: at('20:15:00'), pausedSec: 0 }]);
    m.unmount();
    openToday('20:18:00');
    expect(find(Running)).not.toBeNull();
    expect(byTestId(Clock).textContent).toBe('1:18:00');
  });

  it('on the running card before the question only opens the workout', () => {
    forget();
    openToday('20:14:59');
    const before = [app.rows(Workouts), app.rows(CurrentTimer)];
    tap(Running);
    expect(vi.mocked(router.push).mock.calls).toEqual([['/workout']]);
    expect([app.rows(Workouts), app.rows(CurrentTimer)]).toEqual(before);
  });

  it('ends the rest the user left in: no bar of it, and the next set records none', () => {
    forget();
    openToday('20:40:00');
    tap(Resume);
    expect(app.rows(CurrentTimer)).toEqual([]);
    m.unmount();
    openWorkout('20:41:00');
    expect(find(WORKOUT_TEST_ID.Rest)).toBeNull();
    tap(Complete);
    expect(app.rows(WorkoutSets)).toMatchObject([
      { id: setId(0, 0) },
      { id: setId(0, 1), doneAt: at('20:41:00'), restBeforeSec: null },
    ]);
  });
});

describe('the end of a paused workout', () => {
  it('asks over «Сегодня», and is its last action; «Отменить» gives the same card back', () => {
    forget();
    openToday('21:00:00');
    const stored = () =>
      [Workouts, WorkoutExercises, WorkoutSets, CurrentTimer].map((table) => app.rows(table));
    const before = stored();
    tap(Finish);
    expect(byTestId(FinishSheet).textContent).toContain('Сделано 1 из 2 подходов');
    later();
    tap(PART_TEST_ID.cancel(FinishSheet));
    expect(app.applied()).toBe(0);
    later();
    tap(Finish);
    later();
    tap(PART_TEST_ID.action(FinishSheet));
    expect(app.rows(Workouts)).toMatchObject([
      { state: 'finished', finishedAt: at('19:42:00'), pausedSec: 0 },
    ]);
    expect(said()).toBe('Тренировка сохраненаОтменить');
    expect(find(Start)).not.toBeNull();
    tap(UNDO);
    expect(stored()).toEqual(before);
    expect(find(Paused)).not.toBeNull();
    expect(router.push).not.toHaveBeenCalled();
    expect(vi.mocked(router.dismissTo).mock.calls).toEqual([['/(tabs)/today']]);
  });

  it('without a done set is a cancel, whose «Отменить» gives the same card back', () => {
    forget(false);
    openToday('21:00:00');
    const stored = () => [Workouts, WorkoutExercises, WorkoutSets].map((table) => app.rows(table));
    const before = stored();
    expect(labelOf(byTestId(Cancel))).toBe('Отменить тренировку');
    tap(Cancel);
    expect(find(FinishSheet)).toBeNull();
    expect(stored()).toEqual([[], [], []]);
    expect(said()).toContain('Тренировка отменена');
    tap(UNDO);
    expect(stored()).toEqual(before);
    expect(find(Paused)).not.toBeNull();
    expect(router.push).not.toHaveBeenCalled();
    expect(vi.mocked(router.dismissTo).mock.calls).toEqual([['/(tabs)/today']]);
  });
});

describe('a set in «До остановки» left to run', () => {
  /** Of 20:00, begun at 19:42, the only one that is not still to be done. */
  const leave = () => {
    app.seed({
      [Workouts]: [makeWorkout({ startedAt: at('19:00:00'), lastActionAt: at('19:41:55') })],
    });
    seedTimedCard(app, 0, [{ timeSec: 1_200 }, { timeSec: 1_200 }], {
      timerMode: SET_TIMER_MODE.UntilStopped,
    });
    app.seed({
      [CurrentTimer]: [makeSetTimer({ setId: setId(0, 0), setStartsAt: at('19:42:00') })],
    });
  };

  it('pauses the workout at the end of its plan, which can be finished with it alone', () => {
    leave();
    openToday('20:36:59');
    expect(find(Running)).not.toBeNull();
    pass(1);
    expect(byTestId(Paused).textContent).toBe(
      'На паузеТренировка1:02:00с 20:02ПродолжитьЗавершить',
    );
    tap(Finish);
    const sheet = byTestId(FinishSheet).textContent;
    expect(sheet).toContain('Сделано 1 из 2 подходов');
    expect(sheet).toContain('1 не сделан');
    expect(sheet).toContain('Подход, который ещё идёт, запишется как 20:00');
    later();
    const before = [app.rows(WorkoutSets), app.rows(CurrentTimer)];
    tap(PART_TEST_ID.cancel(FinishSheet));
    expect([app.rows(WorkoutSets), app.rows(CurrentTimer)]).toEqual(before);
    later();
    tap(Finish);
    later();
    tap(PART_TEST_ID.action(FinishSheet));
    expect(app.rows(Workouts)).toMatchObject([
      { state: 'finished', finishedAt: at('20:02:00'), pausedSec: 0 },
    ]);
    expect(app.rows(WorkoutSets).filter(({ doneAt }) => doneAt !== null)).toMatchObject([
      { id: setId(0, 0), timeSec: 1_200, doneAt: at('20:02:00') },
    ]);
    tap(UNDO);
    expect([app.rows(WorkoutSets), app.rows(CurrentTimer)]).toEqual(before);
    expect(find(Paused)).not.toBeNull();
  });

  it('goes on after «Продолжить» with all of its time, and so does the workout', () => {
    leave();
    openToday('20:42:00');
    tap(Resume);
    expect(app.rows(Workouts)).toMatchObject([{ lastActionAt: at('20:42:00'), pausedSec: 0 }]);
    expect(app.rows(CurrentTimer)).toHaveLength(1);
    expect(byTestId(Clock).textContent).toBe('1:42:00');
    m.unmount();
    openWorkout('20:42:00');
    // 60 minutes, 40 of them past the plan.
    expect(byTestId(WORKOUT_TEST_ID.RunningTime).textContent).toBe('+40:00');
    tap(WORKOUT_TEST_ID.StopTimer);
    expect(app.rows(WorkoutSets)).toContainEqual(
      expect.objectContaining({ id: setId(0, 0), timeSec: 3_600, doneAt: at('20:42:00') }),
    );
    // On the screen of a workout that is not paused the sheet has no such line.
    later();
    tap(Finish);
    expect(byTestId(FinishSheet).textContent).not.toContain('ещё идёт');
  });
});

describe('the screen of a workout', () => {
  it('leads to «Сегодня» when the pause comes over it, and when a link opens a paused one', () => {
    forget();
    openWorkout('20:19:59');
    expect(find(Complete)).not.toBeNull();
    pass(1);
    expect(find(Complete)).toBeNull();
    expect(vi.mocked(router.dismissTo).mock.calls).toEqual([['/(tabs)/today']]);
    m.unmount();
    vi.mocked(router.dismissTo).mockReset();
    openWorkout('22:00:00');
    expect(find(Complete)).toBeNull();
    expect(vi.mocked(router.dismissTo).mock.calls).toEqual([['/(tabs)/today']]);
  });

  it('stays with every action, and is rendered by none of them', () => {
    forget();
    openWorkout('20:19:59');
    const edit = { id: setId(0, 1), reps: 9 };
    m.reset();
    act(() => {
      app.dispatch({ kind: COMMAND_KIND.EditWorkoutSet, payload: edit });
    });
    expect(m.renders.get('WorkoutClock')).toBeUndefined();
    pass(34 * 60);
    expect(find(Complete)).not.toBeNull();
    pass(60);
    expect(find(Complete)).toBeNull();
  });
});
