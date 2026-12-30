import {
  PROGRAM_NAME_MAX_LENGTH,
  PROGRAM_TEST_ID,
  TAB,
  TABLE_NAME,
  tabScreenTestId,
} from '@setvik/shared/model';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PART_TEST_ID, TOAST_TEST_ID } from '@/components/ui';
import { DOUBLE_TAP_MS } from '@/components/ui/use-one-at-a-time';
import { failingDb } from '@/lib/db/testing/failing-db';
import { openSettingsDb } from '@/lib/store/testing/harness';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { restartIds } from '@/testing/counted-ids';
import { mountWithToasts } from '@/testing/mount-with-toasts';
import type { Mounted } from '@/testing/render-harness';
import { gesturesOn } from '@/testing/screen-gestures';
import { FULL_BODY, seedPrograms, SPLIT } from '@/testing/seed-programs';
import { goToOtherTab } from '@/testing/tabs';

import { ProgramScreen } from './program-screen';

// The name of a program as a field in its place (requirements 6.1), over the real dispatcher and SQLite.

vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));
vi.mock('expo-router', async () => {
  const { useFocusEffect } = await import('@/testing/screen-focus');
  const { useNavigation } = await import('@/testing/tabs');
  return { useFocusEffect, useNavigation, router: { push: vi.fn() } };
});

const { Name, NameField, AddWorkout, MakeActive } = PROGRAM_TEST_ID;
const MENU = PART_TEST_ID.menu(tabScreenTestId(TAB.Program));

let app: AppHarness;
let disk: ReturnType<typeof failingDb>;
let m: Mounted;
const { find, byTestId, tap, typeIn, enter } = gesturesOn(() => document.body);
const pass = () => {
  act(() => {
    vi.advanceTimersByTime(DOUBLE_TAP_MS);
  });
};
const tapEach = (...ids: readonly string[]) => {
  for (const id of ids) {
    tap(id);
    pass();
  }
};
const nameOf = (id: string) => app.rows(TABLE_NAME.Programs).find((row) => row.id === id)?.name;
const field = () => byTestId(NameField) as HTMLTextAreaElement;

beforeEach(() => {
  vi.useFakeTimers();
  restartIds();
  disk = failingDb(openSettingsDb());
  app = startAppHarness(undefined, disk);
  seedPrograms(app);
  m = mountWithToasts(<ProgramScreen />);
});
afterEach(() => {
  m.unmount();
  app.stop();
  vi.useRealTimers();
});

describe('«Переименовать»', () => {
  beforeEach(() => {
    // As a tap does in a browser: the sheet gives the focus back to it when it closes, and the field keeps its own.
    act(() => {
      byTestId(MENU).focus();
    });
    tapEach(MENU, PROGRAM_TEST_ID.Rename);
  });

  it('turns the name into a field with it chosen, no longer than a name may be', () => {
    expect(document.activeElement).toBe(field());
    expect(field().value).toBe('Мой сплит');
    expect([field().selectionStart, field().selectionEnd]).toEqual([0, 'Мой сплит'.length]);
    expect(field().maxLength).toBe(PROGRAM_NAME_MAX_LENGTH);
    expect(find(Name)).toBeNull();
  });

  it('a tap beside it is done: the name is stored trimmed, and nothing is said', () => {
    enter(NameField, '  Сплит на лето ');
    expect(nameOf(SPLIT.id)).toBe('Сплит на лето');
    expect(byTestId(Name).textContent).toBe('Сплит на лето');
    expect(find(NameField)).toBeNull();
    expect(find(TOAST_TEST_ID)).toBeNull();
  });

  // Enter ends the typing by `submitBehavior`, which the web preview does not know: a device shows it.
  it('a line that is typed or pasted is a space', () => {
    enter(NameField, 'Верх\nниз');
    expect(nameOf(SPLIT.id)).toBe('Верх низ');
  });

  it('an empty name is not stored: the one before stays', () => {
    const before = app.store.getState();
    enter(NameField, '   ');
    expect(app.store.getState()).toBe(before);
    expect(byTestId(Name).textContent).toBe('Мой сплит');
  });

  it('is taken before «+ Тренировка» and before «⋯», which keep the tap', () => {
    typeIn(NameField, 'Мой новый');
    tapEach(AddWorkout);
    expect(nameOf(SPLIT.id)).toBe('Мой новый');
    expect(app.rows(TABLE_NAME.ProgramWorkouts)).toHaveLength(7);
    tapEach(MENU, PROGRAM_TEST_ID.Rename);
    typeIn(NameField, 'Мой старый');
    tapEach(MENU);
    expect(nameOf(SPLIT.id)).toBe('Мой старый');
    expect(find(PROGRAM_TEST_ID.Menu)).not.toBeNull();
  });

  it('is taken when another tab opens, which ends the typing', () => {
    typeIn(NameField, 'До вкладки');
    goToOtherTab();
    expect(nameOf(SPLIT.id)).toBe('До вкладки');
    expect(find(NameField)).toBeNull();
  });

  it('one that could not be stored is said, and the one before stays', () => {
    typeIn(NameField, 'Не запишется');
    disk.failOnce('programs');
    act(() => {
      field().blur();
    });
    expect(nameOf(SPLIT.id)).toBe('Мой сплит');
    expect(byTestId(Name).textContent).toBe('Мой сплит');
    expect(find(TOAST_TEST_ID)).not.toBeNull();
  });
});

it('of a program that is not active is taken before «Сделать активной»', () => {
  tapEach(Name, PROGRAM_TEST_ID.program(FULL_BODY.id), MENU, PROGRAM_TEST_ID.Rename);
  typeIn(NameField, 'Всё тело');
  tapEach(MakeActive);
  expect(nameOf(FULL_BODY.id)).toBe('Всё тело');
  expect(byTestId(TOAST_TEST_ID).textContent).toContain('Активная: Всё тело');
});
