import { COMMAND_KIND } from '@tally/shared/commands';
import { LOCALE, type Locale, TABLE_NAME, WORKOUT_TEST_ID } from '@tally/shared/model';
import {
  makeCatalog,
  makeRestTimer,
  makeSettings,
  makeWorkout,
  SQUAT,
} from '@tally/shared/testing';
import { getCalendars } from 'expo-localization';
import { router } from 'expo-router';
import { act } from 'react';
import { AppState } from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PART_TEST_ID, TOAST_TEST_ID } from '@/components/ui';
import { DOUBLE_TAP_MS } from '@/components/ui/use-one-at-a-time';
import { systemClock } from '@/lib/runtime/system-clock';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { mountWithToasts } from '@/testing/mount-with-toasts';
import type { Mounted } from '@/testing/render-harness';
import { gesturesOn, labelOf } from '@/testing/screen-gestures';
import { seedCard, setId } from '@/testing/workout-cards';

import { forgetWorkoutUi } from '../hooks/workout-ui-store';
import { TodayScreen } from './today-screen';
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
  app = startAppHarness(makeCatalog(1, SQUAT), undefined, systemClock);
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
    expect(byTestId(Paused).textContent).toContain('since 22:42');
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
});

describe('the end of a paused workout', () => {
  it('asks over «Сегодня», and is its last action', () => {
    forget();
    openToday('21:00:00');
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
    expect(said()).toBe('Тренировка сохранена');
    expect(find(Start)).not.toBeNull();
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
