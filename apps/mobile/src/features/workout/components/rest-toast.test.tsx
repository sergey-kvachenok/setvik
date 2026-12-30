import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { TABLE_NAME, WORKOUT_TEST_ID } from '@setvik/shared/model';
import {
  makeCatalog,
  makeRestTimer,
  makeSettings,
  makeWorkout,
  SQUAT,
  TEST_NOW,
  testIsoAt,
} from '@setvik/shared/testing';
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { TOAST_TEST_ID } from '@/components/ui';
import { DOUBLE_TAP_MS } from '@/components/ui/use-one-at-a-time';
import { showToast, TOAST_KIND, toastStore } from '@/lib/store/toast-store';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { layOut } from '@/testing/layout';
import { mountWithToasts } from '@/testing/mount-with-toasts';
import type { Mounted } from '@/testing/render-harness';
import { leaveFront, returnToFront } from '@/testing/screen-focus';
import { gesturesOn } from '@/testing/screen-gestures';
import { seedCard, setId } from '@/testing/workout-cards';

import { forgetWorkoutUi } from '../hooks/workout-ui-store';
import { WorkoutScreen } from './workout-screen';

// Where a message stands (requirements 1 «Общее»): above the bar of the rest while there is one, and otherwise
// where it stands on every screen.

vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));
vi.mock('expo-router', async () => {
  const { useFocusEffect } = await import('@/testing/screen-focus');
  return { useFocusEffect, router: {}, Redirect: () => null };
});

const { Complete, Rest, RestEnd } = WORKOUT_TEST_ID;
const WINDOW = 844;
const TOAST = 52;
/** The tab bar and the space over it, in a window without insets. */
const USUAL = 84;

let app: AppHarness;
let m: Mounted;
let bar = 150;
let layAgain: () => void;
const { byTestId, find, tap } = gesturesOn(() => document.body);
const pass = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};
const styledBottom = () => parseFloat(byTestId(TOAST_TEST_ID).style.bottom);
/** A size and a place are told in a later task. */
const bottom = () => {
  pass(1);
  return styledBottom();
};
/** The same as the lists are told it: how far from the bottom of the window it stands. */
const known = () => {
  pass(1);
  return WINDOW - TOAST - (toastStore.getState().top ?? 0);
};
const open = () => {
  m = mountWithToasts(<WorkoutScreen />);
  act(() => {
    showToast(toastStore, {
      kind: TOAST_KIND.Done,
      message: { key: MESSAGE_KEY.ToastSupersetLeft },
    });
  });
};

beforeEach(() => {
  vi.useFakeTimers({ now: Date.parse(TEST_NOW) });
  bar = 150;
  layAgain = layOut((element) => ({
    width: 390,
    height: element.firstElementChild?.getAttribute('data-testid') === Rest ? bar : 0,
  }));
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    const isToast = this.getAttribute('data-testid') === TOAST_TEST_ID;
    return new DOMRect(0, isToast ? WINDOW - TOAST - styledBottom() : 0, 390, isToast ? TOAST : 0);
  });
  forgetWorkoutUi();
  app = startAppHarness(makeCatalog(1, SQUAT));
  app.seed({
    [TABLE_NAME.UserSettings]: [makeSettings()],
    [TABLE_NAME.Workouts]: [makeWorkout()],
  });
  seedCard(
    app,
    0,
    SQUAT.slug,
    [
      [80, 8],
      [80, 8],
      [80, 8],
      [80, 8],
    ],
    [0],
  );
});
afterEach(() => {
  m.unmount();
  app.stop();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
const seedRest = () => {
  app.seed({
    [TABLE_NAME.CurrentTimer]: [makeRestTimer({ setId: setId(0, 0), restEndsAt: testIsoAt(90) })],
  });
};

it('a message stands above the bar of the rest, and in its usual place once the bar goes', () => {
  seedRest();
  open();
  expect([bottom(), known()]).toEqual([162, 162]);
  tap(RestEnd);
  expect(find(Rest)).toBeNull();
  expect([bottom(), known()]).toEqual([USUAL, USUAL]);
});

it('moves up as the bar comes under it, and with the bar as that grows', () => {
  open();
  expect(bottom()).toBe(USUAL);
  tap(Complete);
  expect(find(Rest)).not.toBeNull();
  expect([bottom(), known()]).toEqual([162, 162]);
  bar = 210;
  act(layAgain);
  expect(bottom()).toBe(222);
  // The rest after the next set has the same bar.
  pass(DOUBLE_TAP_MS);
  tap(Complete);
  expect(bottom()).toBe(222);
});

it('over another screen that stands before the workout it is in its usual place', () => {
  seedRest();
  open();
  expect(bottom()).toBe(162);
  leaveFront();
  expect(bottom()).toBe(USUAL);
  returnToFront();
  expect(bottom()).toBe(162);
});
