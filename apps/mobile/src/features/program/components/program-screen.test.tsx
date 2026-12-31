import {
  PROGRAM_TEST_ID,
  TAB,
  TABLE_NAME,
  tabScreenTestId,
  PROGRAM_STATUS,
} from '@setvik/shared/model';
import { makeSettings, testUuid } from '@setvik/shared/testing';
import { act, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { PART_TEST_ID, TOAST_TEST_ID } from '@/components/ui';
import { DOUBLE_TAP_MS } from '@/components/ui/use-one-at-a-time';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { restartIds } from '@/testing/counted-ids';
import { mountWithToasts } from '@/testing/mount-with-toasts';
import type { Mounted } from '@/testing/render-harness';
import { gesturesOn, labelOf } from '@/testing/screen-gestures';
import { FULL_BODY, seedPrograms, SPLIT } from '@/testing/seed-programs';
import { goToOtherTabAndBack } from '@/testing/tabs';

import { ProgramScreen } from './program-screen';

// The programs of the user on the tab «Программа» (requirements 6.1, 6.4), over the real dispatcher and SQLite.

vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));
vi.mock('expo-router', async () => {
  const { useFocusEffect } = await import('@/testing/screen-focus');
  const { useNavigation } = await import('@/testing/tabs');
  return { useFocusEffect, useNavigation, router: { push: vi.fn() } };
});

const { Name, NameField, Circle, Inactive, MakeActive, Menu, List, DeleteSheet, None } =
  PROGRAM_TEST_ID;
const MENU = PART_TEST_ID.menu(tabScreenTestId(TAB.Program));
const DELETE = PART_TEST_ID.action(DeleteSheet);
const UNDO = PART_TEST_ID.action(TOAST_TEST_ID);
const THIRD = testUuid(601);

let app: AppHarness;
let m: Mounted;
// A sheet is a window of its own, outside the screen.
const { find, byTestId, all, tap, tapTwice } = gesturesOn(() => document.body);
const textOf = (id: string) => byTestId(id).textContent;
/** Long enough for the next tap to be another one. */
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
const programs = () =>
  app
    .rows(TABLE_NAME.Programs)
    .toSorted((a, b) => a.position - b.position)
    .map(({ name, status }) => (status === PROGRAM_STATUS.Active ? `${name} *` : name));
/** Every row of both tables, whichever was written first. */
const stored = () =>
  [...app.rows(TABLE_NAME.Programs), ...app.rows(TABLE_NAME.ProgramWorkouts)].toSorted((a, b) =>
    a.id < b.id ? -1 : 1,
  );
const cards = () => all('program-workout-').map(({ textContent }) => textContent);
const open = () => {
  m = mountWithToasts(<ProgramScreen />);
};

beforeEach(() => {
  vi.useFakeTimers();
  restartIds();
  app = startAppHarness();
  seedPrograms(app);
});
afterEach(() => {
  m.unmount();
  app.stop();
  vi.useRealTimers();
});

describe('the shown program', () => {
  it('is the active one: its name, how many workouts and other programs there are, and the next one', () => {
    open();
    expect(textOf(Name)).toBe('Мой сплит');
    expect(labelOf(byTestId(Name))).toBe('Мой сплит. Мои программы');
    expect(textOf(Circle)).toBe('4 тренировки по кругу · ещё 1 программа');
    expect(find(Inactive)).toBeNull();
    expect(cards()).toEqual(['Ноги АПусто', 'СледующаяВерх АПусто', 'Ноги БПусто', 'Верх БПусто']);
  });

  it('another one opens from the list and says which is active, which it does not change', () => {
    open();
    tapEach(Name);
    expect(all('programs-row-').map(labelOf)).toEqual([
      'Мой сплит, 4 тренировки · активная',
      'Фулбади, 2 тренировки',
    ]);
    tapEach(PROGRAM_TEST_ID.program(FULL_BODY.id));
    expect(find(List)).toBeNull();
    expect(textOf(Name)).toBe('Фулбади');
    expect(textOf(Inactive)).toBe('На экране «Сегодня» используется «Мой сплит»Сделать активной');
    expect(cards()).toEqual(['СледующаяФулбади АПусто', 'Фулбади БПусто']);
    expect(programs()).toEqual(['Мой сплит *', 'Фулбади']);
  });

  it('is the active one again after another tab', () => {
    open();
    tapEach(Name, PROGRAM_TEST_ID.program(FULL_BODY.id));
    goToOtherTabAndBack();
    expect(textOf(Name)).toBe('Мой сплит');
    expect(find(Inactive)).toBeNull();
  });
});

describe('«Сделать активной»', () => {
  it('makes it active and says so; «Отменить» gives the mark back, and the screen stays on it', () => {
    open();
    tapEach(Name, PROGRAM_TEST_ID.program(FULL_BODY.id));
    tapTwice(MakeActive);
    expect(programs()).toEqual(['Мой сплит', 'Фулбади *']);
    expect(textOf(TOAST_TEST_ID)).toContain('Активная: Фулбади');
    expect(find(Inactive)).toBeNull();
    pass();
    tap(UNDO);
    expect(programs()).toEqual(['Мой сплит *', 'Фулбади']);
    expect(textOf(Name)).toBe('Фулбади');
    expect(find(Inactive)).not.toBeNull();
  });
});

describe('a program that another tab just added', () => {
  let goTo: (newId: string | undefined) => void;
  /** The route of the tab, whose parameter the router changes. */
  const Route = ({ first }: { readonly first: string }) => {
    const [newId, setNewId] = useState<string | undefined>(first);
    goTo = (next) => {
      act(() => {
        setNewId(next);
      });
    };
    return <ProgramScreen newId={newId} />;
  };

  it('is shown with its name chosen, once: after another tab the active one is shown', () => {
    m = mountWithToasts(<ProgramScreen newId={FULL_BODY.id} />);
    const field = byTestId(NameField) as HTMLTextAreaElement;
    expect(field.value).toBe('Фулбади');
    expect(document.activeElement).toBe(field);
    goToOtherTabAndBack();
    expect(find(NameField)).toBeNull();
    expect(textOf(Name)).toBe('Мой сплит');
  });

  it('leaves the one opened since as it is when the way back from a workout drops the parameter', () => {
    m = mountWithToasts(<Route first={SPLIT.id} />);
    goToOtherTabAndBack();
    tapEach(Name, PROGRAM_TEST_ID.program(FULL_BODY.id));
    goTo(undefined);
    expect(textOf(Name)).toBe('Фулбади');
    expect(find(Inactive)).not.toBeNull();
  });

  it('is shown when it is the second one, after the parameter of the first was dropped', () => {
    m = mountWithToasts(<Route first={SPLIT.id} />);
    goTo(undefined);
    goToOtherTabAndBack();
    goTo(FULL_BODY.id);
    expect((byTestId(NameField) as HTMLTextAreaElement).value).toBe('Фулбади');
  });
});

describe('«Новая программа»', () => {
  it.each([
    ['«⋯»', [MENU], PROGRAM_TEST_ID.New],
    ['«Мои программы»', [Name], PROGRAM_TEST_ID.ListNew],
  ] as const)('from %s: one for two fast taps, active, with its name chosen', (_from, way, add) => {
    open();
    tapEach(...way);
    tapTwice(add);
    expect(programs()).toEqual(['Мой сплит', 'Фулбади', 'Программа 3 *']);
    expect(find(Menu)).toBeNull();
    expect(find(List)).toBeNull();
    expect(cards()).toEqual(['СледующаяТренировка 1Пусто']);
    const field = byTestId(NameField) as HTMLTextAreaElement;
    expect(document.activeElement).toBe(field);
    // The whole of it is chosen a moment after the focus.
    pass();
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, 'Программа 3'.length]);
    expect(find(TOAST_TEST_ID)).toBeNull();
  });
});

describe('«Удалить программу»', () => {
  it('asks first: the workouts go, the history stays, and the first of the others becomes active', () => {
    open();
    tapEach(MENU, PROGRAM_TEST_ID.Delete);
    expect(textOf(DeleteSheet)).toBe(
      [
        'Удалить «Мой сплит»?',
        '4 тренировки программы удалятся',
        'Сделанные тренировки останутся в истории и графиках',
        'Активной станет «Фулбади»',
        'ОтменаУдалить',
      ].join(''),
    );
    tapEach(PART_TEST_ID.cancel(DeleteSheet));
    expect(programs()).toEqual(['Мой сплит *', 'Фулбади']);
  });

  it('of the active one shows the next active one; «Отменить» brings the whole of it back', () => {
    open();
    const before = stored();
    tapEach(MENU, PROGRAM_TEST_ID.Delete);
    tapTwice(DELETE);
    expect(programs()).toEqual(['Фулбади *']);
    expect(app.rows(TABLE_NAME.ProgramWorkouts)).toHaveLength(2);
    expect(textOf(Name)).toBe('Фулбади');
    expect(textOf(Circle)).toBe('2 тренировки по кругу');
    expect(textOf(TOAST_TEST_ID)).toContain('Удалено: Мой сплит');
    pass();
    tap(UNDO);
    expect(stored()).toEqual(before);
    expect(textOf(Name)).toBe('Мой сплит');
  });

  it('of one that is not active names no other, and the undo shows it again', () => {
    open();
    tapEach(Name, PROGRAM_TEST_ID.program(FULL_BODY.id), MENU, PROGRAM_TEST_ID.Delete);
    expect(textOf(DeleteSheet)).not.toContain('Активной станет');
    tapEach(DELETE);
    expect(textOf(Name)).toBe('Мой сплит');
    tap(UNDO);
    expect(textOf(Name)).toBe('Фулбади');
  });

  it('its undo does not show it after another tab', () => {
    open();
    tapEach(Name, PROGRAM_TEST_ID.program(FULL_BODY.id), MENU, PROGRAM_TEST_ID.Delete, DELETE);
    goToOtherTabAndBack();
    tap(UNDO);
    expect(programs()).toEqual(['Мой сплит *', 'Фулбади']);
    expect(textOf(Name)).toBe('Мой сплит');
  });

  it('is about the program it was opened for, and goes with it when the tab does', () => {
    open();
    const openFullBody = [Name, PROGRAM_TEST_ID.program(FULL_BODY.id)];
    tapEach(...openFullBody, MENU, PROGRAM_TEST_ID.Delete);
    expect(textOf(DeleteSheet)).toContain('Удалить «Фулбади»?');
    goToOtherTabAndBack();
    expect(textOf(Name)).toBe('Мой сплит');
    expect(find(DeleteSheet)).toBeNull();
    expect(programs()).toEqual(['Мой сплит *', 'Фулбади']);
  });

  it.each([
    ['«⋯»', MENU, Menu],
    ['«Мои программы»', Name, List],
  ])('and so does %s', (_name, way, sheet) => {
    open();
    tapEach(way);
    expect(find(sheet)).not.toBeNull();
    goToOtherTabAndBack();
    expect(find(sheet)).toBeNull();
  });

  it('the only program has no such action', () => {
    open();
    tapEach(MENU, PROGRAM_TEST_ID.Delete, DELETE, MENU);
    expect(find(PROGRAM_TEST_ID.Rename)).not.toBeNull();
    expect(find(PROGRAM_TEST_ID.New)).not.toBeNull();
    expect(find(PROGRAM_TEST_ID.Delete)).toBeNull();
  });
});

describe('without a program', () => {
  beforeEach(() => {
    app.stop();
    app = startAppHarness();
    app.seed({ [TABLE_NAME.UserSettings]: [makeSettings()] });
  });

  it('says so, offers a ready one first and then one to build, and has no «⋯»', () => {
    open();
    expect(labelOf(byTestId(None).firstElementChild ?? byTestId(None))).toBe(
      'Программы пока нет. Возьмите готовую и поправьте под себя или соберите свою из упражнений библиотеки.',
    );
    const buttons = [...byTestId(None).querySelectorAll('[role="button"], button')];
    expect(buttons.map(labelOf)).toEqual(['Выбрать готовую программу', 'Собрать свою программу']);
    expect(find(MENU)).toBeNull();
  });

  it('«Собрать свою программу» makes the first one, one for two fast taps', () => {
    open();
    tapTwice(PROGRAM_TEST_ID.CreateFirst);
    expect(programs()).toEqual(['Программа 1 *']);
    expect(app.rows(TABLE_NAME.Programs)[0]?.id).toBe(THIRD);
    expect(find(NameField)).not.toBeNull();
    expect(textOf(Circle)).toBe('1 тренировка по кругу');
    expect(find(MENU)).not.toBeNull();
  });
});
