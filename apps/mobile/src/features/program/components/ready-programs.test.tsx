import { PROGRAM_LEVEL, PROGRAM_TEST_ID, TABLE_NAME, PROGRAM_STATUS } from '@setvik/shared/model';
import { makeSettings } from '@setvik/shared/testing';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PART_TEST_ID, TOAST_TEST_ID } from '@/components/ui';
import { DOUBLE_TAP_MS } from '@/components/ui/use-one-at-a-time';
import { SHIPPED_CATALOG } from '@/lib/db/shipped-catalog';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { restartIds } from '@/testing/counted-ids';
import { mountWithToasts } from '@/testing/mount-with-toasts';
import type { Mounted } from '@/testing/render-harness';
import { gesturesOn, labelOf } from '@/testing/screen-gestures';
import { FULL_BODY, seedPrograms } from '@/testing/seed-programs';

import { readyPrograms } from '../lib/ready-programs';
import { ProgramScreen } from './program-screen';

// «Готовые программы» from the tab «Программа» (requirements 6.4, 6.5), over the real dispatcher, SQLite and
// catalog. What the programs are called comes from their source: it may still change.

vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));
vi.mock('expo-router', async () => {
  const { useFocusEffect } = await import('@/testing/screen-focus');
  const { useNavigation } = await import('@/testing/tabs');
  return { useFocusEffect, useNavigation, router: { push: vi.fn() } };
});

const { Name, List, ListReady, ChooseReady, Ready, ReadyLevel, None, ready } = PROGRAM_TEST_ID;
const UNDO = PART_TEST_ID.action(TOAST_TEST_ID);
const level = (value: string) => `${ReadyLevel}-${value}`;
const PROGRAMS = readyPrograms();
const nameOf = (slug: string) =>
  PROGRAMS.find((one) => one.slug === slug)?.names.ru ?? expect.fail(slug);
const slugsOf = (of: string) => PROGRAMS.filter((one) => one.level === of).map(({ slug }) => slug);

let app: AppHarness;
let m: Mounted;
const { find, byTestId, all, tap, tapTwice } = gesturesOn(() => document.body);
const tapEach = (...ids: readonly string[]) => {
  for (const id of ids) {
    tap(id);
    act(() => {
      vi.advanceTimersByTime(DOUBLE_TAP_MS);
    });
  }
};
const shownSlugs = () =>
  all(ready('')).map(({ dataset }) => dataset.testid?.slice(ready('').length));
const programs = () =>
  app
    .rows(TABLE_NAME.Programs)
    .toSorted((a, b) => a.position - b.position)
    .map(({ name, status }) => (status === PROGRAM_STATUS.Active ? `${name} *` : name));
const start = (withPrograms: boolean) => {
  if (withPrograms) seedPrograms(app);
  else app.seed({ [TABLE_NAME.UserSettings]: [makeSettings()] });
  m = mountWithToasts(<ProgramScreen />);
};

beforeEach(() => {
  vi.useFakeTimers();
  restartIds();
  app = startAppHarness(SHIPPED_CATALOG);
});
afterEach(() => {
  m.unmount();
  app.stop();
  vi.useRealTimers();
});

describe('the sheet', () => {
  it('has all of them in the order of the source, those of a level under its chip, and all again', () => {
    start(false);
    tapEach(ChooseReady);
    const every = PROGRAMS.map(({ slug }) => slug);
    expect(shownSlugs()).toEqual(every);
    expect(all(level('')).map(labelOf)).toEqual(['Все', 'Новичок', 'Средний', 'Опытный']);
    for (const value of Object.values(PROGRAM_LEVEL)) {
      tapEach(level(value));
      expect(shownSlugs()).toEqual(slugsOf(value));
    }
    tapEach(PART_TEST_ID.outside(Ready), ChooseReady);
    expect(shownSlugs()).toEqual(every);
  });

  it('says of each for whom it is, how often, what it is and what its workouts are called', () => {
    start(false);
    tapEach(ChooseReady);
    const [first] = PROGRAMS;
    if (first === undefined) throw new Error('no ready program');
    const text = byTestId(ready(first.slug)).textContent;
    expect(text).toMatch(/Новичок · \d(–\d)? раза? в неделю/);
    expect(text).toContain(first.about.ru);
    expect(text).toContain(first.workouts.map(({ names }) => names.ru).join(' · '));
  });
});

describe('a tap on one', () => {
  it('in a tab without a program: one for two fast taps, active, shown; «Отменить» leaves none', () => {
    start(false);
    tapEach(ChooseReady);
    tapTwice(ready('push-pull-legs'));
    const name = nameOf('push-pull-legs');
    expect(programs()).toEqual([`${name} *`]);
    expect([find(Ready), find(None)]).toEqual([null, null]);
    expect(byTestId(Name).textContent).toBe(name);
    expect(byTestId(TOAST_TEST_ID).textContent).toContain(`Программа «${name}» — активная`);
    tap(UNDO);
    expect(app.rows(TABLE_NAME.Programs)).toEqual([]);
    expect(find(None)).not.toBeNull();
  });

  it('from «Мои программы»: the last of them, and the one shown, whichever one was open', () => {
    start(true);
    tapEach(Name, PROGRAM_TEST_ID.program(FULL_BODY.id), Name, ListReady);
    expect([find(List), find(Ready) === null]).toEqual([null, false]);
    tapEach(ready('upper-lower'));
    const name = nameOf('upper-lower');
    expect(programs()).toEqual(['Мой сплит', 'Фулбади', `${name} *`]);
    expect(byTestId(Name).textContent).toBe(name);
    tapEach(UNDO);
    expect(programs()).toEqual(['Мой сплит *', 'Фулбади']);
    expect(byTestId(Name).textContent).toBe('Мой сплит');
  });
});
