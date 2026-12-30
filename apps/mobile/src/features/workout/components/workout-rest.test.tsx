import { COMMAND_KIND } from '@setvik/shared/commands';
import { TABLE_NAME, EXERCISE_LIST_TEST_ID, WORKOUT_TEST_ID } from '@setvik/shared/model';
import {
  DEADLIFT,
  makeCatalog,
  makeRestTimer,
  makeSettings,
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
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { restartIds } from '@/testing/counted-ids';
import { mountWithToasts } from '@/testing/mount-with-toasts';
import type { Mounted } from '@/testing/render-harness';
import { leaveAndReturn } from '@/testing/screen-focus';
import { gesturesOn, labelOf } from '@/testing/screen-gestures';
import { seedCard, setId } from '@/testing/workout-cards';

import { forgetWorkoutUi, openCard } from '../hooks/workout-ui-store';
import { WorkoutScreen } from './workout-screen';

// The rest between two sets on the screen (requirements 5.2 «Пока идёт отдых», 5.3), over the real
// dispatcher and SQLite: its bar, its exercise, and the ones that wait for it.

vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));
vi.mock('expo-router', async () => {
  const { useFocusEffect } = await import('@/testing/screen-focus');
  return { useFocusEffect, router: {}, Redirect: () => null };
});

const { card } = EXERCISE_LIST_TEST_ID;
const {
  Set: SET,
  Complete,
  Rest,
  RestOpen,
  RestTime,
  RestLess,
  RestMore,
  RestEnd,
  Locked,
  ToTimer,
  Rows,
  Begun,
  WeightStep,
  Line,
} = WORKOUT_TEST_ID;
const LESS = `${SET}-weight-less`;
const MORE = `${SET}-weight-more`;

let app: AppHarness;
let m: Mounted;
let squat: string;
let deadlift: string;
const listeners = new Set<(state: 'active' | 'background') => void>();
const { find, byTestId, tap } = gesturesOn(() => document.body);
const open = () => {
  m = mountWithToasts(<WorkoutScreen />);
};
const pass = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};
/** A tap, and longer than two taps that are one. */
const tapSlowly = (id: string) => {
  tap(id);
  pass(DOUBLE_TAP_MS);
};
/** The rest after the first set of the squat, which was done at TEST_NOW. */
const seedRest = (rest: Parameters<typeof makeRestTimer>[0] = {}) => {
  app.seed({
    [TABLE_NAME.CurrentTimer]: [
      makeRestTimer({ setId: setId(0, 0), restEndsAt: testIsoAt(90), ...rest }),
    ],
  });
};
const stored = () => app.rows(TABLE_NAME.CurrentTimer);
const shown = () => [byTestId(RestOpen).textContent, byTestId(RestTime).textContent];
const progress = () =>
  (byTestId(Rest).children[1]?.firstElementChild as HTMLElement | undefined)?.style.width;

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse(TEST_NOW) });
  vi.spyOn(AppState, 'currentState', 'get').mockReturnValue('active');
  vi.spyOn(AppState, 'addEventListener').mockImplementation((_event, listener) => {
    const tell = listener as (state: 'active' | 'background') => void;
    listeners.add(tell);
    return { remove: () => listeners.delete(tell) };
  });
  restartIds();
  forgetWorkoutUi();
  app = startAppHarness(makeCatalog(1, SQUAT, DEADLIFT, PLANK));
  app.seed({
    [TABLE_NAME.UserSettings]: [makeSettings()],
    [TABLE_NAME.Workouts]: [makeWorkout()],
  });
  const three = [
    [80, 8],
    [80, 8],
    [80, 8],
  ] as const;
  squat = seedCard(app, 0, SQUAT.slug, three, [0]);
  deadlift = seedCard(app, 1, DEADLIFT.slug, three);
});
afterEach(() => {
  m.unmount();
  app.stop();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('the bar', () => {
  it('is not there without a rest, and comes with «Готово»', () => {
    openCard(squat);
    open();
    expect(find(Rest)).toBeNull();
    tapSlowly(Complete);
    expect(byTestId(RestOpen).textContent).toBe('Отдых · Присед');
    expect(stored()).toMatchObject([{ setId: setId(0, 1) }]);
  });

  it('counts down, and past the plan counts up', () => {
    seedRest();
    open();
    expect(shown()).toEqual(['Отдых · Присед', '1:30']);
    pass(45_000);
    expect(shown()).toEqual(['Отдых · Присед', '0:45']);
    expect(progress()).toBe('50%');
    pass(45_000);
    expect(shown()).toEqual(['Отдых окончен', '+0:00']);
    const { borderTopColor } = byTestId(Rest).style;
    pass(12_000);
    expect(shown()).toEqual(['Отдых окончен', '+0:12']);
    expect([progress(), byTestId(Rest).style.borderTopColor]).toEqual(['100%', borderTopColor]);
  });

  it('«−15 с» and «+15 с» move this rest at once, as often as they are tapped', () => {
    seedRest();
    open();
    tap(RestMore);
    tap(RestMore);
    expect(shown()[1]).toBe('2:00');
    tap(RestLess);
    expect(shown()[1]).toBe('1:45');
    pass(100_000);
    tap(RestLess);
    expect(shown()).toEqual(['Отдых окончен', '+0:10']);
    // Requirements 5.3: it counts down again when what is added is enough.
    tap(RestMore);
    expect(shown()).toEqual(['Отдых · Присед', '0:05']);
    const cards = app.rows(TABLE_NAME.WorkoutExercises);
    expect(cards.map(({ restSec }) => restSec)).toEqual([90, 90]);
  });

  it('«Начать подход» takes it away, and the next «Готово» records it exactly', () => {
    seedRest();
    openCard(squat);
    open();
    tapSlowly(RestEnd);
    expect(find(Rest)).toBeNull();
    expect(app.rows(TABLE_NAME.EndedRest)).toMatchObject([{ setId: setId(0, 0) }]);
    tap(Complete);
    const next = app.rows(TABLE_NAME.WorkoutSets).find(({ id }) => id === setId(0, 1));
    expect(next).toMatchObject({ isRestApproximate: false });
    expect(next?.restBeforeSec).not.toBeNull();
  });

  it('a second fast tap on «Начать подход» is not for what comes under the finger', () => {
    seedRest();
    openCard(squat);
    open();
    tap(RestEnd);
    tap(Complete);
    expect(app.rows(TABLE_NAME.WorkoutSets).filter(({ doneAt }) => doneAt !== null)).toHaveLength(
      1,
    );
  });

  it('a second fast tap on «Готово» is not for the bar that comes under the finger', () => {
    openCard(squat);
    open();
    tap(Complete);
    const [begun] = stored();
    tap(RestMore);
    expect(stored()).toEqual([begun]);
    pass(DOUBLE_TAP_MS);
    // Meant for the bar, each of them counts, however fast.
    tap(RestMore);
    tap(RestMore);
    tap(RestMore);
    const moved = Date.parse(stored()[0]?.restEndsAt ?? '') - Date.parse(begun?.restEndsAt ?? '');
    expect(moved).toBe(45_000);
  });

  it('a second fast tap on «Начать подход» is not for a − or + that comes under the finger', () => {
    const weight = () =>
      app.rows(TABLE_NAME.WorkoutSets).find(({ id }) => id === setId(0, 1))?.weight;
    seedRest();
    openCard(squat);
    open();
    tap(RestEnd);
    tap(MORE);
    expect(weight()).toBe(80);
    pass(DOUBLE_TAP_MS);
    tap(MORE);
    tap(MORE);
    tap(MORE);
    expect(weight()).toBe(80 + 3 * 2.5);
  });

  it('its name opens the exercise that rests', () => {
    seedRest();
    openCard(deadlift);
    open();
    tapSlowly(RestOpen);
    expect(byTestId(card(0)).contains(byTestId(SET))).toBe(true);
    expect(find(Rest)).not.toBeNull();
  });

  it('TalkBack hears what each part is, and no time by itself', () => {
    seedRest();
    open();
    const labels = () =>
      [RestOpen, RestTime, RestLess, RestMore, RestEnd].map((id) => labelOf(byTestId(id)));
    expect(labels()).toEqual([
      'Отдых · Присед. Открыть',
      'Осталось 1:30',
      'Отдых: −15 с',
      'Отдых: +15 с',
      'Начать подход',
    ]);
    pass(102_000);
    expect(labels().slice(0, 2)).toEqual(['Отдых окончен. Открыть: Присед', 'Сверх плана 0:12']);
    expect(byTestId(Rest).closest('[aria-live]')).toBeNull();
    expect(byTestId(Rest).querySelector('[aria-live]')).toBeNull();
  });

  it('stands under what scrolls, not over it', () => {
    seedRest();
    open();
    const last = byTestId(WORKOUT_TEST_ID.Screen).lastElementChild as HTMLElement;
    expect(last.firstElementChild).toBe(byTestId(Rest));
    for (const part of [last, byTestId(Rest)]) expect(part.style.position).toBe('');
  });

  it('with a font of 200% its name has a second line', () => {
    const lineClamp = () =>
      (byTestId(RestOpen).firstElementChild as HTMLElement).style.getPropertyValue(
        '-webkit-line-clamp',
      );
    seedRest();
    open();
    expect(lineClamp()).toBe('');
    m.unmount();
    vi.spyOn(Dimensions, 'get').mockReturnValue({
      width: 411,
      height: 800,
      scale: 2,
      fontScale: 2,
    });
    open();
    expect(lineClamp()).toBe('2');
  });
});

describe('the ticking', () => {
  it('renders only the time: no card, no button and no message', () => {
    seedRest();
    open();
    m.reset();
    for (let second = 0; second < 3; second += 1) pass(1_000);
    expect(m.renders.get('RunningRest')).toBe(3);
    expect([...m.renders.keys()].sort()).toEqual(['RunningRest', 'WorkoutClock']);
  });

  it('stops with the screen away or the app in the background, and leaves no timer behind', () => {
    seedRest();
    open();
    // The clock of the workout has another one, and the pause of a forgotten one is waited for.
    expect(vi.getTimerCount()).toBe(3);
    act(() => {
      for (const tell of listeners) tell('background');
    });
    expect(vi.getTimerCount()).toBe(0);
    m.reset();
    pass(60_000);
    expect(m.renders.size).toBe(0);
    act(() => {
      for (const tell of listeners) tell('active');
    });
    expect(shown()[1]).toBe('0:30');
    pass(10_000);
    leaveAndReturn();
    expect(shown()[1]).toBe('0:20');
    // Nor of the guard against a tap that was meant for the other screen.
    pass(DOUBLE_TAP_MS);
    expect(vi.getTimerCount()).toBe(3);
    tap(RestEnd);
    pass(DOUBLE_TAP_MS);
    expect(vi.getTimerCount()).toBe(2);
    m.unmount();
    expect([vi.getTimerCount(), listeners.size]).toEqual([0, 0]);
  });

  it('a rest begins and ends without rendering the closed exercises that do not rest', () => {
    seedCard(app, 2, PLANK.slug, [[null, null]]);
    openCard(squat);
    open();
    m.reset();
    tapSlowly(Complete);
    // The one with the rest is open; neither of the two others knows of it.
    expect(m.renders.get('WorkoutCard')).toBeLessThanOrEqual(2);
  });
});

describe('the exercise that rests', () => {
  /** Of a closed one it is around the whole row, ⠿ included. */
  const edgeOf = (place: number) =>
    byTestId(card(place)).closest<HTMLElement>('[style*="box-shadow"]')?.style.boxShadow ?? '';

  it('has the lime edge, open and closed, while the rest runs', () => {
    seedRest();
    openCard(squat);
    open();
    expect(edgeOf(0)).toContain('inset');
    expect(edgeOf(1)).toBe('');
    act(() => {
      openCard(deadlift);
    });
    expect(edgeOf(0)).toContain('inset');
    expect(edgeOf(1)).toBe('');
    expect(labelOf(byTestId(card(0)))).toBe('Присед, сделан 1 из 3 подходов, идёт отдых');
    tap(RestEnd);
    expect([edgeOf(0), edgeOf(1)]).toEqual(['', '']);
    expect(labelOf(byTestId(card(0)))).toBe('Присед, сделан 1 из 3 подходов');
  });

  it('is changed as always', () => {
    seedRest();
    openCard(squat);
    open();
    expect(find(Locked)).toBeNull();
    tap(PART_TEST_ID.delete(SET));
    expect(app.rows(TABLE_NAME.WorkoutSets).filter(({ id }) => id === setId(0, 1))).toEqual([]);
    expect(stored()).toHaveLength(1);
  });
});

describe('another exercise while a rest runs', () => {
  beforeEach(() => {
    seedRest();
    openCard(deadlift);
    open();
  });

  it('shows its numbers and says why it waits; nothing in it can be done', () => {
    expect(byTestId(Locked).textContent).toBe(
      'Отдых · Присед. Чтобы делать это упражнение, нажмите «Начать подход».К отдыху',
    );
    expect(byTestId(`${SET}-weight-field`).getAttribute('readonly')).not.toBeNull();
    expect(byTestId(LESS).getAttribute('aria-disabled')).toBe('true');
    for (const gone of [Complete, Begun, WeightStep, PART_TEST_ID.delete(SET)]) {
      expect(find(gone)).toBeNull();
    }
  });

  it('spreads its sets out and opens another of them, without «+ Подход»', () => {
    tapSlowly(PART_TEST_ID.toggle(Line));
    expect(find(PART_TEST_ID.add(Rows))).toBeNull();
    expect(find(PART_TEST_ID.toggle(Rows))).not.toBeNull();
    tapSlowly(PART_TEST_ID.row(Rows, 2));
    expect(byTestId(SET).textContent).toContain('Подход 3');
    expect(find(Locked)).not.toBeNull();
  });

  it('«К отдыху» opens the one that rests, and «Начать подход» frees it', () => {
    tapSlowly(ToTimer);
    expect(byTestId(card(0)).contains(byTestId(SET))).toBe(true);
    act(() => {
      openCard(deadlift);
    });
    tapSlowly(RestEnd);
    expect(find(Locked)).toBeNull();
    expect(find(Complete)).not.toBeNull();
    expect(byTestId(LESS).getAttribute('aria-disabled')).toBeNull();
  });

  it('is free once «Таймер отдыха» is off', () => {
    act(() => {
      app.dispatch({ kind: COMMAND_KIND.UpdateSettings, payload: { restTimerEnabled: false } });
    });
    expect([find(Rest), find(Locked)]).toEqual([null, null]);
    expect(find(Complete)).not.toBeNull();
  });
});

it('a deleted set takes its rest along, and «Отменить» brings both back as if it had not stopped', () => {
  seedRest();
  openCard(squat);
  open();
  tapSlowly(PART_TEST_ID.toggle(Line));
  tapSlowly(PART_TEST_ID.row(Rows, 0));
  tap(PART_TEST_ID.delete(SET));
  expect(find(Rest)).toBeNull();
  const passed = Date.now() - Date.parse(TEST_NOW);
  pass(4_000 - passed);
  tap(PART_TEST_ID.action(TOAST_TEST_ID));
  // Requirements 5.3: 4 seconds later it is 4 seconds less.
  expect(shown()).toEqual(['Отдых · Присед', '1:26']);
});
