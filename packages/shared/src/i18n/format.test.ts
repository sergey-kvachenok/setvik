import { describe, expect, it } from 'vitest';

import { LOCALES } from '../model/constants';
import { MESSAGES } from './catalog';
import { formatMessage, formatTimeOfDay, placeholdersOf } from './format';
import { MESSAGE_KEY } from './keys';
import {
  exerciseCountMessage,
  groupArchivedMessage,
  groupArchiveMessage,
  groupTileMessage,
  withoutGroupMessage,
} from './library-messages';

const CHEST = { key: 'chest', ownName: null, isArchived: false };

describe('formatTimeOfDay', () => {
  it.each([
    ['ru', '2026-01-05T16:42:59.999Z', 180, true, '19:42'],
    ['pl', '2026-01-05T23:05:00.000Z', 60, true, '0:05'],
    ['en', '2026-01-05T03:07:00.000Z', -300, true, '22:07'],
    ['en', '2026-01-05T00:42:00.000Z', -300, false, '7:42 PM'],
    ['en', '2026-01-05T00:05:00.000Z', 0, false, '12:05 AM'],
  ] as const)('%s, %s where the clock is %i minutes ahead', (locale, at, ahead, is24Hour, text) => {
    const shown = formatTimeOfDay(locale, at, { zone: () => ahead, is24Hour });
    // The space before the half of the day is a narrow one in some versions of the data.
    expect(shown.replace(/\s/u, ' ')).toBe(text);
  });
});

describe('formatMessage', () => {
  it('fills parameters, formats numbers and translates nested messages', () => {
    const nested = {
      key: MESSAGE_KEY.ThemeLater,
      params: { theme: { key: MESSAGE_KEY.ThemeClay } },
    };
    expect(formatMessage('ru', nested)).toBe('Глина · позже');
    expect(formatMessage('en', nested)).toBe('Clay · later');
    const number = { key: MESSAGE_KEY.ToastTooSmall, params: { min: 2.5 } };
    expect(formatMessage('ru', number)).toBe('Не меньше 2,5');
  });

  it('says how many exercises have no group', () => {
    expect(formatMessage('ru', withoutGroupMessage(1))).toBe('1 упражнение без группы');
    expect(formatMessage('ru', withoutGroupMessage(2))).toBe('2 упражнения без группы');
  });

  it.each([
    ['ru', ['0 упражнений', '1 упражнение', '4 упражнения', '11 упражнений', '24 упражнения']],
    ['ru', ['21 упражнение', '112 упражнений']],
    ['en', ['0 exercises', '1 exercise', '4 exercises', '11 exercises', '24 exercises']],
    ['pl', ['0 ćwiczeń', '1 ćwiczenie', '4 ćwiczenia', '11 ćwiczeń', '24 ćwiczenia']],
    ['pl', ['21 ćwiczeń', '112 ćwiczeń']],
  ] as const)('says how many exercises there are: %s', (locale, texts) => {
    for (const text of texts) {
      expect(formatMessage(locale, exerciseCountMessage(parseInt(text, 10)))).toBe(text);
    }
  });

  it('names a group with its count', () => {
    const tile = groupTileMessage(CHEST, 21);
    expect(formatMessage('ru', tile)).toBe('Грудь, 21 упражнение');
    const own = groupTileMessage({ ...CHEST, key: 'id', ownName: 'Мои базовые' }, 0);
    expect(formatMessage('ru', own)).toBe('Мои базовые, 0 упражнений');
  });

  it('says what goes to the archive with a group', () => {
    expect(formatMessage('ru', groupArchivedMessage(CHEST, 8))).toBe(
      'В архиве: Грудь (8 упражнений)',
    );
    const line = (count: number) => formatMessage('ru', groupArchiveMessage(count));
    expect(line(1)).toBe('1 упражнение уйдёт в архив вместе с группой');
    expect(line(3)).toBe('3 упражнения уйдут в архив вместе с группой');
    expect(line(8)).toBe('8 упражнений уйдут в архив вместе с группой');
  });

  it('leaves a missing parameter visible instead of guessing', () => {
    expect(formatMessage('en', { key: MESSAGE_KEY.ThemeLater })).toBe('{theme} · later');
  });

  it('every locale uses the same parameters for every key', () => {
    for (const key of Object.values(MESSAGE_KEY)) {
      const expected = [...placeholdersOf(MESSAGES.ru[key])].sort();
      for (const locale of LOCALES) {
        expect([...placeholdersOf(MESSAGES[locale][key])].sort(), `${locale}:${key}`).toEqual(
          expected,
        );
      }
    }
  });
});
