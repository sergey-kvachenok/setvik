import { describe, expect, it } from 'vitest';

import { exerciseKeyOf, type NamedExercise } from '../model/named-exercise';
import type { ProgramExercise } from '../model/program';
import type { StandingCard } from '../model/workout';
import { makeProgramExercise } from '../testing/program-rows';
import { makeWorkoutExercise } from '../testing/rows';
import { LINEUP_CHANGE, type LineupChange, lineupOf } from './lineup';

// Exercises are told by a letter, which is their name in the catalog too. A card is «A», of the row «a»; with `for` it
// stands in place of the row, and with `of: null` it was put in by hand. `*`: with the one before it.

type Given = string | { readonly by: string; readonly for?: string; readonly of?: null };

const withMark = (text: string) => ({ slug: text.replace('*', ''), isWith: text.endsWith('*') });

/** «A», «B*», and «A2» for one more row of A. */
const rowOf = (text: string, position: number): ProgramExercise => {
  const { slug, isWith } = withMark(text);
  return makeProgramExercise({
    id: slug.toLowerCase(),
    position,
    isWithPrevious: isWith,
    exerciseSlug: slug.charAt(0),
    exerciseId: null,
  });
};

const cardOf = (given: Given, position: number): StandingCard => {
  const it = typeof given === 'string' ? { by: given } : given;
  const { slug, isWith } = withMark(it.by);
  const isOfRow = it.for === undefined && it.of === undefined;
  return {
    ...makeWorkoutExercise({
      id: `card ${String(position)}`,
      isWithPrevious: isWith,
      exerciseSlug: slug.charAt(0),
      exerciseId: null,
      programExerciseId: isOfRow ? slug.toLowerCase() : null,
      replacedProgramExerciseId: it.for ?? null,
    }),
    position,
  };
};

const nameOf = (one: NamedExercise) => exerciseKeyOf(one) ?? '';

const told = (change: LineupChange): string => {
  switch (change.kind) {
    case LINEUP_CHANGE.Replaced:
      return `${nameOf(change.was)} by ${nameOf(change.by)}`;
    case LINEUP_CHANGE.Added:
      return `+${nameOf(change.exercise)}`;
    case LINEUP_CHANGE.Removed:
      return `-${nameOf(change.exercise)}`;
    case LINEUP_CHANGE.Order:
      return 'order';
    case LINEUP_CHANGE.Superset:
      return `with ${change.exercises.map(nameOf).join('')}`;
    case LINEUP_CHANGE.NoSuperset:
      return `without ${change.exercises.map(nameOf).join('')}`;
  }
};

/** A row that stays is told by its id, a new exercise by its name; `|` is between the blocks. */
const compared = (
  cards: readonly Given[],
  rows: readonly string[],
  archived: readonly string[] = [],
) => {
  const { blocks, changes } = lineupOf(
    cards.map(cardOf),
    rows.map(rowOf),
    (card) => !archived.includes(nameOf(card)),
  );
  return {
    then: blocks
      .map((block) =>
        block.map((place) => (place.isNew ? nameOf(place.card) : place.row.id)).join(' '),
      )
      .join(' | '),
    changes: changes.map(told),
  };
};

const byHand = (by: string): Given => ({ by, of: null });

describe('the exercises of a workout against its program', () => {
  it.each<[string, readonly Given[], readonly string[], string, readonly string[]]>([
    ['the same', ['A', 'B', 'C*'], ['A', 'B', 'C*'], 'a | b c', []],
    ['one added', ['A', byHand('X'), 'B'], ['A', 'B'], 'a | X | b', ['+X']],
    ['one taken out', ['A'], ['A', 'B'], 'a', ['-B']],
    ['all taken out and another put in', [byHand('X')], ['A'], 'X', ['+X', '-A']],
    ['one replaced', ['A', { by: 'X', for: 'b' }], ['A', 'B'], 'a | X', ['B by X']],
    [
      'one replaced again: the last stands for the first',
      [{ by: 'X', for: 'a' }, { by: 'Y', for: 'a' }, 'B'],
      ['A', 'B'],
      'Y | b',
      ['A by Y'],
    ],
    [
      'one replaced with a done set, which stays in the workout',
      ['A', { by: 'X', for: 'a' }, 'B'],
      ['A', 'B'],
      'X | b',
      ['A by X'],
    ],
    [
      'the same, dragged after the one that came',
      [{ by: 'X', for: 'a' }, 'B', 'A'],
      ['A', 'B'],
      'X | b',
      ['A by X'],
    ],
    ['one replaced and replaced back', [{ by: 'A', for: 'a' }, 'B'], ['A', 'B'], 'a | b', []],
    [
      'the same with a done set of each',
      ['A', { by: 'X', for: 'a' }, { by: 'A', for: 'a' }],
      ['A'],
      'a',
      [],
    ],
    ['one taken out and put in again', ['B', byHand('A')], ['B', 'A'], 'b | a', []],
    ['the same, which stands elsewhere now', ['B', byHand('A')], ['A', 'B'], 'b | a', ['order']],
    [
      'one that came in place of another and was put in once more',
      [{ by: 'X', for: 'a' }, byHand('A')],
      ['A'],
      'X | a',
      ['+X'],
    ],
    // An exercise that the program has keeps its row, wherever it came from.
    [
      'one replaced by another of the program, which was taken out',
      [{ by: 'B', for: 'a' }],
      ['A', 'B'],
      'b',
      ['A by B'],
    ],
    [
      'the same before one that stood between them',
      [{ by: 'B', for: 'a' }, 'C'],
      ['A', 'C', 'B'],
      'b | c',
      ['A by B'],
    ],
    [
      'two that replaced each other',
      [
        { by: 'B', for: 'a' },
        { by: 'A', for: 'b' },
      ],
      ['A', 'B'],
      'b | a',
      ['order'],
    ],
    [
      'one replaced by another of the program, and that one by a new one',
      [
        { by: 'B', for: 'a' },
        { by: 'C', for: 'b' },
      ],
      ['A', 'B'],
      'b | C',
      ['A by B', '+C'],
    ],
    ['one that stands twice in the program', ['A', 'A2'], ['A', 'A2'], 'a | a2', []],
    ['its first one taken out', ['A2'], ['A', 'A2'], 'a2', ['-A']],
    [
      'its first one taken out and put in at the end',
      ['A2', byHand('A')],
      ['A', 'A2'],
      'a2 | a',
      ['order'],
    ],
    ['one put in a second time', ['A', byHand('A')], ['A'], 'a | A', ['+A']],
    ['another order', ['B', 'A'], ['A', 'B'], 'b | a', ['order']],
    [
      'another order, one new between them',
      ['B', byHand('X'), 'A'],
      ['A', 'B'],
      'b | X | a',
      ['+X', 'order'],
    ],
    // The program was edited while the workout ran.
    ['a row that is gone', ['A', 'B'], ['A'], 'a | B', ['+B']],
    [
      'one in place of a row that is gone, and the one it was',
      ['A', { by: 'X', for: 'a' }],
      ['B'],
      'X',
      ['+X', '-B'],
    ],
    ['a row that is new there', ['A'], ['A', 'B'], 'a', ['-B']],
    ['a row made anew there', ['A'], ['A2'], 'a2', []],
  ])('%s', (_name, cards, rows, then, changes) => {
    expect(compared(cards, rows)).toEqual({ then, changes });
  });
});

describe('its supersets', () => {
  it.each<[string, readonly Given[], readonly string[], string, readonly string[]]>([
    ['one made', ['A', 'B*'], ['A', 'B'], 'a b', ['with AB']],
    ['one taken apart', ['A', 'B'], ['A', 'B*'], 'a | b', ['without AB']],
    [
      'a replacement in one is only that',
      ['A', { by: 'X*', for: 'b' }],
      ['A', 'B*'],
      'a X',
      ['B by X'],
    ],
    [
      'the same, with the replaced one left in it for its done set',
      ['A', { by: 'X*', for: 'a' }, 'B*'],
      ['A', 'B*'],
      'X b',
      ['A by X'],
    ],
    ['another order in one is only that', ['B', 'A*'], ['A', 'B*'], 'b a', ['order']],
    [
      'one more in it',
      ['A', 'B*', byHand('X*')],
      ['A', 'B*'],
      'a b X',
      ['+X', 'with ABX', 'without AB'],
    ],
    ['one taken out of it and of the workout', ['A'], ['A', 'B*'], 'a', ['-B', 'without AB']],
    [
      'one taken apart after a replacement is told with the one that came',
      [{ by: 'X', for: 'a' }, 'B'],
      ['A', 'B*'],
      'X | b',
      ['A by X', 'without XB'],
    ],
    [
      'the two of one replaced each other',
      [
        { by: 'B', for: 'a' },
        { by: 'A*', for: 'b' },
      ],
      ['A', 'B*'],
      'b a',
      ['order'],
    ],
    [
      'one replaced by another of the program, which came from elsewhere',
      [{ by: 'C', for: 'a' }, 'B*'],
      ['A', 'B*', 'C'],
      'c b',
      ['A by C'],
    ],
    [
      'one replaced by the other of the same superset',
      [{ by: 'B', for: 'a' }],
      ['A', 'B*'],
      'b',
      ['A by B', 'without AB'],
    ],
    [
      'another pair of the same three',
      ['A', 'B', 'C*'],
      ['A', 'B*', 'C'],
      'a | b c',
      ['with BC', 'without AB'],
    ],
  ])('%s', (_name, cards, rows, then, changes) => {
    expect(compared(cards, rows)).toEqual({ then, changes });
  });
});

describe('an exercise that went to the archive meanwhile', () => {
  it('stays with its row, and enters neither in place of another one nor by itself', () => {
    expect(compared(['A'], ['A'], ['A'])).toEqual({ then: 'a', changes: [] });
    expect(compared([{ by: 'X', for: 'a' }, 'B*'], ['A', 'B*'], ['X'])).toEqual({
      then: 'a b',
      changes: [],
    });
    expect(compared(['A', byHand('X*')], ['A'], ['X'])).toEqual({ then: 'a', changes: [] });
  });
});
