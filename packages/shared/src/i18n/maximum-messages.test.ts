import { describe, expect, it } from 'vitest';

import { maximumShown } from '../exercise/main-measure';
import { EMPTY_SET_VALUES } from '../exercise/set-editor';
import { formatMessage } from './format';
import {
  bestSetMessage,
  howMaximumMessage,
  longSetMessage,
  maximumCalculationMessage,
  maximumRuleMessage,
} from './maximum-messages';

// The words of requirements 7.3 «Как считается».

const shownOf = (weight: number, reps: number) => {
  const shown = maximumShown({ ...EMPTY_SET_VALUES, weight, weightUnit: 'kg', reps }, 'kg');
  if (shown === null) throw new Error('no maximum');
  return shown;
};
const ru = (message: Parameters<typeof formatMessage>[1]) => formatMessage('ru', message);

describe('«Как считается»', () => {
  it('says the rule with the numbers of the formula', () => {
    expect(ru(howMaximumMessage())).toBe('Как считается: Расчётный максимум');
    expect(ru(maximumRuleMessage())).toBe('Вес × 36 / (37 − повторы)');
    expect(ru(longSetMessage())).toBe(
      'Подход длиннее 10 повторов считается как 10: дальше оценка неточная.',
    );
  });

  it('names the day of the set, or today, and how a long one counts', () => {
    const today = '2025-12-31';
    const best = (day: string, set: string, weight: number, reps: number) =>
      ru(bestSetMessage(day, today, set, shownOf(weight, reps)));
    expect(best('2025-12-01', '100×5', 100, 5)).toBe('Лучший подход 1 дек: 100×5');
    expect(best('2024-12-01', '100×5', 100, 5)).toBe('Лучший подход 1 дек 2024: 100×5');
    expect(best(today, '110×5', 110, 5)).toBe('Лучший подход сегодня: 110×5');
    expect(best('2025-12-07', '10×15', 10, 15)).toBe(
      'Лучший подход 7 дек: 10×15, считается как 10×10',
    );
  });

  it('calculates with «=» when the number is exact and with «≈» when it is rounded', () => {
    expect(ru(maximumCalculationMessage(shownOf(100, 5), '112,5 кг'))).toBe(
      '100 × 36 / (37 − 5) = 112,5 кг',
    );
    expect(ru(maximumCalculationMessage(shownOf(102.5, 5), '115,5 кг'))).toBe(
      '102,5 × 36 / (37 − 5) ≈ 115,5 кг',
    );
  });
});
