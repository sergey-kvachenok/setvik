import { expect, it } from 'vitest';

import { exerciseKeyOf, namedExerciseOf } from '../model/named-exercise';
import { LINEUP_CHANGE, type LineupChange } from '../program/lineup';
import { formatMessage } from './format';
import { lineupMessage } from './lineup-messages';

const of = (name: string) => namedExerciseOf(name, false);

const CHANGES: readonly LineupChange[] = [
  { kind: LINEUP_CHANGE.Replaced, was: of('Жим'), by: of('Отжимания') },
  { kind: LINEUP_CHANGE.Added, exercise: of('Планка') },
  { kind: LINEUP_CHANGE.Removed, exercise: of('Выпады') },
  { kind: LINEUP_CHANGE.Order },
  { kind: LINEUP_CHANGE.Superset, exercises: [of('Планка'), of('Отжимания')] },
  { kind: LINEUP_CHANGE.NoSuperset, exercises: [of('Тяга'), of('Присед')] },
];

it.each([
  [
    'ru',
    'Не как в программе: Жим → Отжимания · + Планка · − Выпады · новый порядок · суперсет Планка + Отжимания · без суперсета Тяга + Присед',
  ],
  [
    'en',
    'Not as in the program: Жим → Отжимания · + Планка · − Выпады · new order · superset Планка + Отжимания · no superset Тяга + Присед',
  ],
  [
    'pl',
    'Inaczej niż w programie: Жим → Отжимания · + Планка · − Выпады · nowa kolejność · superseria Планка + Отжимания · bez superserii Тяга + Присед',
  ],
] as const)('%s: every difference from the program in one line', (locale, line) => {
  const message = lineupMessage(CHANGES, (one) => exerciseKeyOf(one) ?? '', locale);
  expect(message && formatMessage(locale, message)).toBe(line);
});

it('nothing is said without a difference', () => {
  expect(lineupMessage([], () => '', 'ru')).toBeNull();
});
