import { COMMAND_KIND } from '@setvik/shared/commands';
import {
  PROGRAM_STATUS,
  PROGRAM_TEST_ID,
  TAB,
  TABLE_NAME,
  tabScreenTestId,
} from '@setvik/shared/model';
import { makeProgram, testUuid } from '@setvik/shared/testing';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PART_TEST_ID, TOAST_TEST_ID } from '@/components/ui';
import { DOUBLE_TAP_MS } from '@/components/ui/use-one-at-a-time';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { restartIds } from '@/testing/counted-ids';
import { mountWithToasts } from '@/testing/mount-with-toasts';
import type { Mounted } from '@/testing/render-harness';
import { gesturesOn, labelOf } from '@/testing/screen-gestures';
import { FULL_BODY, seedPrograms, SPLIT, SPLIT_WORKOUTS } from '@/testing/seed-programs';
import { goToOtherTabAndBack } from '@/testing/tabs';

import { ProgramScreen } from './program-screen';
import { ProgramWorkoutScreen } from './program-workout-screen';

// The archive of programs (requirements 6.1), over the real dispatcher and SQLite.

vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));
const { back } = vi.hoisted(() => ({ back: vi.fn() }));
vi.mock('expo-router', async () => {
  const { useFocusEffect } = await import('@/testing/screen-focus');
  const { useNavigation } = await import('@/testing/tabs');
  const router = { push: vi.fn(), dismissTo: back };
  return { useFocusEffect, useNavigation, router };
});

const T = PROGRAM_TEST_ID;
const MENU = PART_TEST_ID.menu(tabScreenTestId(TAB.Program));
const UNDO = PART_TEST_ID.action(TOAST_TEST_ID);
const HOME = makeProgram({
  id: testUuid(401),
  name: 'Дома',
  position: 2,
  status: PROGRAM_STATUS.Archived,
});

let app: AppHarness;
let m: Mounted;
const { find, byTestId, all, tap, tapTwice } = gesturesOn(() => document.body);
const textOf = (id: string) => byTestId(id).textContent;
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
const SIGN = {
  [PROGRAM_STATUS.Active]: ' *',
  [PROGRAM_STATUS.Idle]: '',
  [PROGRAM_STATUS.Archived]: ' (archive)',
};
const programs = () =>
  app
    .rows(TABLE_NAME.Programs)
    .toSorted((a, b) => a.position - b.position)
    .map(({ name, status }) => `${name}${SIGN[status]}`);
const listed = () => all('programs-row-').map(labelOf);
const open = () => {
  m = mountWithToasts(<ProgramScreen />);
};

beforeEach(() => {
  vi.useFakeTimers();
  restartIds();
  back.mockClear();
  app = startAppHarness();
  seedPrograms(app);
});
afterEach(() => {
  m.unmount();
  app.stop();
  vi.useRealTimers();
});

describe('«Программу в архив»', () => {
  it('of the active one, once for two fast taps: the next active one is shown and named, the count is less', () => {
    open();
    tapEach(MENU);
    tapTwice(T.Archive);
    expect(programs()).toEqual(['Мой сплит (archive)', 'Фулбади *']);
    expect(find(T.Menu)).toBeNull();
    expect(textOf(T.Name)).toBe('Фулбади');
    expect(textOf(T.Circle)).toBe('2 тренировки по кругу');
    expect(textOf(TOAST_TEST_ID)).toBe('В архиве: Мой сплит · активная — «Фулбади»Отменить');
    pass();
    tap(UNDO);
    expect(programs()).toEqual(['Мой сплит *', 'Фулбади']);
    expect(textOf(T.Name)).toBe('Мой сплит');
  });

  it('of an opened one shows the active one, and «Отменить» shows again what was seen', () => {
    open();
    tapEach(T.Name, T.program(FULL_BODY.id), MENU, T.Archive);
    expect(programs()).toEqual(['Мой сплит *', 'Фулбади (archive)']);
    expect(textOf(T.Name)).toBe('Мой сплит');
    expect(textOf(TOAST_TEST_ID)).toBe('В архиве: ФулбадиОтменить');
    tap(UNDO);
    expect(textOf(T.Name)).toBe('Фулбади');
    expect(find(T.Inactive)).not.toBeNull();
  });

  it('its «Отменить» does not show it after another tab', () => {
    open();
    tapEach(T.Name, T.program(FULL_BODY.id), MENU, T.Archive);
    goToOtherTabAndBack();
    tap(UNDO);
    expect(programs()).toEqual(['Мой сплит *', 'Фулбади']);
    expect(textOf(T.Name)).toBe('Мой сплит');
  });

  it('is not there for the only program outside the archive, nor is its delete', () => {
    open();
    tapEach(MENU, T.Archive, MENU);
    expect(find(T.Rename)).not.toBeNull();
    expect(find(T.Archive)).toBeNull();
    expect(find(T.Delete)).toBeNull();
  });

  it('gives a new program the number after those of the archive too', () => {
    open();
    tapEach(MENU, T.Archive, MENU, T.New);
    expect(programs()).toEqual(['Мой сплит (archive)', 'Фулбади', 'Программа 3 *']);
  });
});

describe('«⋯» of a row of «Мои программы»', () => {
  it('opens that program and its menu, whose actions are of it and not of the active one', () => {
    open();
    tapEach(T.Name, T.programMenu(FULL_BODY.id));
    expect(find(T.List)).toBeNull();
    expect(textOf(T.Menu)).toBe(
      'ФулбадиПереименоватьНовая программаПрограмму в архивУдалить программу',
    );
    expect(textOf(T.Name)).toBe('Фулбади');
    tapEach(T.Delete);
    expect(textOf(T.DeleteSheet)).toContain('Удалить «Фулбади»?');
    tapEach(PART_TEST_ID.cancel(T.DeleteSheet), MENU, T.Rename);
    expect((byTestId(T.NameField) as HTMLTextAreaElement).value).toBe('Фулбади');
  });

  it('puts that one in the archive', () => {
    open();
    tapEach(T.Name, T.programMenu(FULL_BODY.id), T.Archive);
    expect(programs()).toEqual(['Мой сплит *', 'Фулбади (archive)']);
  });
});

describe('«Архив · 2» of «Мои программы»', () => {
  beforeEach(() => {
    app.stop();
    app = startAppHarness();
    seedPrograms(app, [HOME]);
  });

  it('is there while the archive has a program, folded whenever the sheet opens', () => {
    open();
    tapEach(T.Name);
    expect(listed()).toEqual(['Мой сплит, 4 тренировки · активная', 'Фулбади, 2 тренировки']);
    expect(textOf(T.ListArchive)).toBe('Архив · 1');
    expect(find(T.archived(HOME.id))).toBeNull();
    tapEach(T.ListArchive);
    expect(find(T.archived(HOME.id))).not.toBeNull();
    tapEach(PART_TEST_ID.outside(T.List), T.Name);
    expect(find(T.archived(HOME.id))).toBeNull();
  });

  it('«Вернуть» puts it at its place, once for two fast taps; the sheet stays, and «Отменить» is in it', () => {
    open();
    const before = programs();
    tapEach(T.Name, T.ListArchive);
    tapTwice(T.returnProgram(HOME.id));
    expect(programs()).toEqual(['Мой сплит *', 'Фулбади', 'Дома']);
    expect(find(T.ListArchive)).toBeNull();
    expect(listed()).toHaveLength(3);
    // The sheet is a window over the screens: only what is in it is seen and takes a tap.
    expect(
      all(TOAST_TEST_ID).filter(({ dataset }) => dataset.testid === TOAST_TEST_ID),
    ).toHaveLength(1);
    const sheet = byTestId(T.List).closest('[aria-modal="true"]');
    expect(sheet?.contains(byTestId(TOAST_TEST_ID))).toBe(true);
    expect(textOf(TOAST_TEST_ID)).toBe('Вернули: ДомаОтменить');
    pass();
    tap(UNDO);
    expect(programs()).toEqual(before);
    expect(textOf(T.ListArchive)).toBe('Архив · 1');
    expect(find(T.archived(HOME.id))).toBeNull();
  });

  it('its message goes on over the screen once the sheet is closed, no longer than its time', () => {
    open();
    tapEach(T.Name, T.ListArchive, T.returnProgram(HOME.id), PART_TEST_ID.outside(T.List));
    expect(find(T.List)).toBeNull();
    expect(textOf(TOAST_TEST_ID)).toContain('Вернули: Дома');
    act(() => {
      vi.advanceTimersByTime(5_000 - 2 * DOUBLE_TAP_MS);
    });
    expect(find(TOAST_TEST_ID)).toBeNull();
  });

  it('a program that was opened, archived and brought back there does not take the place of the shown one', () => {
    open();
    tapEach(T.Name, T.program(FULL_BODY.id), MENU, T.Archive);
    tapEach(T.Name, T.ListArchive, T.returnProgram(FULL_BODY.id));
    expect(programs()).toEqual(['Мой сплит *', 'Фулбади', 'Дома (archive)']);
    expect(textOf(T.Name)).toBe('Мой сплит');
    expect(find(T.Inactive)).toBeNull();
  });
});

describe('a workout of a program that goes to the archive while it is open', () => {
  it('is left for the tab «Программа»', () => {
    const [workout] = SPLIT_WORKOUTS;
    if (workout === undefined) throw new Error('no workout');
    m = mountWithToasts(<ProgramWorkoutScreen id={workout.id} isNew={false} />);
    expect(find(T.WorkoutScreen)).not.toBeNull();
    act(() => {
      app.dispatch({ kind: COMMAND_KIND.ArchiveProgram, payload: { id: SPLIT.id } });
    });
    expect(find(T.WorkoutScreen)).toBeNull();
    expect(back).toHaveBeenCalled();
  });
});
