import { describe, expect, it } from 'vitest';

import { isRestTimer, isSetTimer } from '../model/current-timer';
import { makeWorkoutExercise, makeWorkoutSet, testIsoAt, testUuid } from '../testing';
import { blocksOf, blockWith, partnersOf, roundsLeft } from './superset';
import { secondsBetween } from './stored-times';
import { hasOtherToDo, timerAfterSet } from './timer-chain';
import { begunCard, firstTurnInBlock, nextTurn, turnCardsOf, turnInBlock, turnNow } from './turns';

// Who follows whom in a superset and where its rests are (requirements 5.6), written out: «A3» is the third
// set of the first exercise, «90» a rest of so many seconds.

/** An exercise: how many sets it has, which of them are done, in the order they were, and its planned rest. */
type Given = {
  readonly sets: number;
  readonly done?: readonly number[];
  readonly restSec?: number;
  readonly isAlone?: boolean;
  readonly isTimed?: boolean;
};
const LETTERS = 'ABCD';

const workoutOf = (given: readonly Given[]) => {
  let minute = 0;
  return given.map(({ sets, done = [], restSec = 60, isAlone = false, isTimed = false }, place) => {
    const card = makeWorkoutExercise({
      id: testUuid(700 + place),
      position: place,
      isWithPrevious: place > 0 && !isAlone,
      type: isTimed ? 'time' : 'weight_reps',
      restSec,
    });
    const times = new Map(done.map((number) => [number, testIsoAt((minute += 1) * 60 - 3600)]));
    return {
      ...card,
      sets: Array.from({ length: sets }, (_, at) =>
        makeWorkoutSet({
          id: testUuid(800 + place * 20 + at),
          workoutExerciseId: card.id,
          position: at,
          ...(isTimed && { timeSec: 20 }),
          doneAt: times.get(at + 1) ?? null,
        }),
      ),
    };
  });
};
type Cards = ReturnType<typeof workoutOf>;

/** The cards as the turn is asked of them; `restOf`: the set whose rest runs or waits to be recorded. */
const turnsOf = (cards: Cards, restOf: string | null = null) =>
  turnCardsOf(cards, {
    restSetIds: restOf === null ? [] : [restOf],
    sets: cards.flatMap(({ sets }) => sets),
  });
/** The set done last. */
const lastDone = (cards: Cards): string | null =>
  cards
    .flatMap(({ sets }) => sets)
    .reduce<{ id: string; doneAt: string } | null>(
      (last, { id, doneAt }) =>
        doneAt !== null && doneAt > (last?.doneAt ?? '') ? { id, doneAt } : last,
      null,
    )?.id ?? null;

const nameOf = (
  cards: readonly { readonly sets: readonly { readonly id: string }[] }[],
  setId: string | undefined,
): string => {
  const place = cards.findIndex(({ sets }) => sets.some(({ id }) => id === setId));
  const at = cards[place]?.sets.findIndex(({ id }) => id === setId) ?? -1;
  return `${LETTERS[place] ?? ''}${String(at + 1)}`;
};

/**
 * Does every set whose turn it is, from the first turn of a superset just made, to the end of the workout. What
 * was done before was done with the exercises alone, so a rest follows it.
 */
const played = (given: readonly Given[]): string => {
  let cards = workoutOf(given);
  let restOf = lastDone(cards);
  let turn = firstTurnInBlock(turnsOf(cards, restOf), cards[0]?.id ?? '');
  const said: string[] = [];
  for (let second = 0; turn !== null; second += 1000) {
    const { cardId, setId } = turn;
    // Looked away from and opened again, it goes on at the same set.
    expect(turnInBlock(turnsOf(cards, restOf), cardId)).toEqual(turn);
    const restBeforeSec = restOf === null ? null : 1;
    const doneAt = testIsoAt(second);
    said.push(nameOf(cards, setId));
    cards = cards.map((card) => ({
      ...card,
      sets: card.sets.map((set) =>
        set.id === setId ? { ...set, isDone: true, doneAt, restBeforeSec } : set,
      ),
    }));
    const card = cards.find(({ id }) => id === cardId);
    if (card === undefined) throw new Error('the turn is of a card there is not');
    const all = cards.flatMap(({ sets }) => sets);
    const timer = timerAfterSet(
      { setId, doneAt, goesOn: card.type === 'time' },
      { card, sets: card.sets, block: blockWith(blocksOf(cards), cardId) },
      { isRestOn: true, hasOtherToDo: () => hasOtherToDo(all, cardId) },
    );
    if (isSetTimer(timer)) said.push('begins by itself');
    if (timer?.restEndsAt) {
      said.push(String(secondsBetween(doneAt, timer.restEndsAt)) + (timer.goesOn ? ' on' : ''));
    }
    restOf = isRestTimer(timer) ? setId : null;
    turn = nextTurn(turnsOf(cards, restOf), cardId);
    // An app that starts now knows only what was done when, and the rests.
    expect(turnNow(turnsOf(cards, restOf))).toEqual(turn);
  }
  return said.join(' ');
};

describe('a superset goes round, and rests after a round as its first exercise does', () => {
  it.each<[string, Given[], string]>([
    ['3 and 3 sets', [{ sets: 3, restSec: 90 }, { sets: 3 }], 'A1 B1 90 A2 B2 90 A3 B3'],
    ['3 and 2', [{ sets: 3, restSec: 90 }, { sets: 2 }], 'A1 B1 90 A2 B2 90 A3'],
    ['2 and 4', [{ sets: 2, restSec: 90 }, { sets: 4 }], 'A1 B1 90 A2 B2 90 B3 90 B4'],
    [
      'three exercises',
      [{ sets: 2, restSec: 90 }, { sets: 3 }, { sets: 1 }],
      'A1 B1 C1 90 A2 B2 90 B3',
    ],
    [
      '2 of 5 done, and 3 not begun',
      [{ sets: 5, done: [1, 2], restSec: 90 }, { sets: 3 }],
      'A3 B1 90 A4 B2 90 A5 B3',
    ],
    [
      'the second one begun, and the first not',
      [
        { sets: 2, restSec: 90 },
        { sets: 3, done: [1] },
      ],
      'A1 B2 90 A2 B3',
    ],
    [
      'the first one finished before',
      [{ sets: 2, done: [1, 2], restSec: 90 }, { sets: 2 }],
      'B1 90 B2',
    ],
    [
      'a set that was passed by',
      [{ sets: 3, done: [2], restSec: 90 }, { sets: 2 }],
      'A3 B1 90 A1 B2',
    ],
    [
      'an exercise after it, which rests by its own plan',
      [
        { sets: 2, restSec: 90 },
        { sets: 1, restSec: 45 },
        { sets: 2, restSec: 30, isAlone: true },
      ],
      'A1 B1 90 A2 90 C1 30 C2',
    ],
    ['no planned rest of the first', [{ sets: 2, restSec: 0 }, { sets: 2 }], 'A1 B1 A2 B2'],
    [
      'two timed ones, where nothing begins by itself, even with one left',
      [
        { sets: 1, restSec: 0, isTimed: true },
        { sets: 3, isTimed: true },
      ],
      'A1 B1 B2 B3',
    ],
    [
      'two timed ones with a rest, which leads to no set',
      [
        { sets: 2, restSec: 15, isTimed: true },
        { sets: 3, isTimed: true },
      ],
      'A1 B1 15 A2 B2 15 B3',
    ],
  ])('%s', (_name, given, sequence) => {
    expect(played(given)).toBe(sequence);
  });

  it('one exercise alone is a block of one: its chain goes on', () => {
    const given = [
      { sets: 2, restSec: 15, isTimed: true },
      { sets: 1, isAlone: true },
    ];
    expect(played(given)).toBe('A1 15 on A2 15 B1');
  });
});

describe('a superset among other exercises', () => {
  it('begins after its set done last, and a new one at its first', () => {
    const begun = turnsOf(
      workoutOf([{ sets: 2, done: [1] }, { sets: 2 }, { sets: 1, done: [1], isAlone: true }]),
    );
    expect(nameOf(begun, turnNow(begun)?.setId)).toBe('B1');
    expect(nameOf(begun, turnInBlock(begun, begun[0]?.id ?? '')?.setId)).toBe('B1');
    const fresh = turnsOf(
      workoutOf([{ sets: 1, done: [1] }, { sets: 2, isAlone: true }, { sets: 2 }]),
    );
    expect(nameOf(fresh, turnNow(fresh)?.setId)).toBe('B1');
  });

  // «A2» was done last in the block, and then «C1» where it is done.
  it.each<[string, { rest: 'now' | 'recorded' | null; other: boolean; next: string }]>([
    ['a rest runs or waits: the round is over', { rest: 'now', other: false, next: 'A3' }],
    ['the set of another one recorded it', { rest: 'recorded', other: true, next: 'A3' }],
    ['no rest: in the middle of a round', { rest: null, other: false, next: 'B1' }],
    ['nor before the set of another one', { rest: null, other: true, next: 'B1' }],
    ['a rest after that set is not of the block', { rest: 'now', other: true, next: 'B1' }],
  ])('a rest says that the round is over: %s', (_name, { rest, other, next }) => {
    const cards = workoutOf([
      { sets: 5, done: [1, 2] },
      { sets: 3 },
      { sets: 2, isAlone: true, done: other ? [1] : [] },
    ]).map((card, place) =>
      place === 2 && rest === 'recorded'
        ? { ...card, sets: card.sets.map((set) => ({ ...set, restBeforeSec: 60 })) }
        : card,
    );
    const turns = turnsOf(cards, rest === 'now' ? lastDone(cards) : null);
    const turn = turnInBlock(turns, cards[0]?.id ?? '');
    expect(nameOf(cards, turn?.setId)).toBe(next);
    // After a start of the app the workout opens there too, unless another exercise was done last.
    if (!other) expect(turnNow(turns)).toEqual(turn);
  });

  it('has as many rounds left as the longest of its exercises has sets', () => {
    expect(roundsLeft(workoutOf([{ sets: 5, done: [1, 2] }, { sets: 2 }]))).toBe(3);
    expect(roundsLeft(workoutOf([{ sets: 1, done: [1] }]))).toBe(0);
  });

  it('is not reminded of itself, and another exercise is of it', () => {
    const cards = turnsOf(
      workoutOf([{ sets: 2, done: [1] }, { sets: 2 }, { sets: 1, isAlone: true }]),
    );
    expect(cards.map(({ id }) => begunCard(cards, id))).toEqual([null, null, cards[0]?.id]);
  });
});

describe('what an exercise may join', () => {
  const cards = workoutOf([{ sets: 1 }, { sets: 1 }, { sets: 1, isAlone: true }]);
  const partners = (at: number) =>
    partnersOf(cards, cards[at]?.id ?? '').map(({ row, place, index }) => [
      cards.indexOf(row),
      place,
      index,
    ]);

  it('is every other exercise but those of its own superset, each with its letter there', () => {
    expect(partners(0)).toEqual([[2, 2, null]]);
    expect(partners(2)).toEqual([
      [0, 0, 0],
      [1, 1, 1],
    ]);
  });

  it('is nothing when it is not in the list', () => {
    expect(partnersOf(cards, 'gone')).toEqual([]);
  });
});
