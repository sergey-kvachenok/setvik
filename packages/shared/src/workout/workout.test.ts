import { describe, expect, it } from 'vitest';

import { newSet } from '../exercise/set-editor';
import type { SetValues } from '../model/exercise';
import { makeWorkoutExercise, makeWorkoutSet, TEST_NOW, testIsoAt, testUuid } from '../testing';
import { canBeDone, editedNumbers, isCardDone, withUnits } from './card-sets';
import { setsLeftOf, startSets } from './entry';
import { NO_PAST_TIMES } from './past-times';
import { begunCard, nextTurn, openingCard, openingSet, type TurnCard, turnNow } from './turns';

/** Cards of sets that are done (a time) or not: «1.0» is the first set of the second. */
const cardsOf = (...sets: (string | null)[][]): TurnCard[] =>
  sets.map((doneAt, card) => ({
    id: `card${String(card)}`,
    isWithPrevious: false,
    sets: doneAt.map((done, at) => ({
      id: `${String(card)}.${String(at)}`,
      isDone: done !== null,
      doneAt: done,
      isWarmUp: false,
      hadRestAfter: false,
    })),
  }));
const D = TEST_NOW;

describe('whose turn it is', () => {
  // The sets of a card are done at the times given, the last of them just now.
  const [T1, T2, T3] = [testIsoAt(1), testIsoAt(2), testIsoAt(3)];
  it.each([
    ['the next set of the exercise', cardsOf([T1, null, null], [null]), 'card0', '0.1'],
    [
      'a set of the exercise that was passed by, not the next exercise',
      cardsOf([T1, null, null, null, T2], [null]),
      'card0',
      '0.1',
    ],
    [
      'a later set rather than one that was passed by',
      cardsOf([null, T1, null], [null]),
      'card0',
      '0.2',
    ],
    [
      'the one after the set done last, not after the furthest',
      cardsOf([T2, null, T1, null]),
      'card0',
      '0.1',
    ],
    ['then the next exercise', cardsOf([null], [T1, T2], [null, null]), 'card1', '2.0'],
    ['then an exercise before it', cardsOf([null], [null], [T1]), 'card2', '0.0'],
    ['passing by a finished one', cardsOf([T2], [T1], [null]), 'card0', '2.0'],
    [
      'in one that was begun, its first set not done',
      cardsOf([T2, T3], [null, T1, null]),
      'card0',
      '1.0',
    ],
    ['none when all is done', cardsOf([T1], [T2]), 'card1', null],
  ])('%s', (_name, cards, done, next) => {
    expect(nextTurn(cards, done)?.setId ?? null).toBe(next);
    // After a start of the app, which knows only what was done when, it is the same.
    expect(turnNow(cards)?.setId ?? null).toBe(next);
  });

  it('is at the set its card opens at; any other card opens at its first set not done', () => {
    const cards = cardsOf([null, T1, null], [T2, null, T3, null], [T1, null], [T1]);
    expect(turnNow(cards)).toEqual({ cardId: 'card1', setId: '1.3' });
    const opening = cards.map(({ id }) => openingSet(cards, id));
    expect(opening).toEqual(['0.0', '1.3', '2.1', null]);
  });

  it('is the first set in a new workout, and none in one without exercises', () => {
    expect(turnNow(cardsOf([null], [null]))).toEqual({ cardId: 'card0', setId: '0.0' });
    expect(turnNow([])).toBeNull();
  });

  it('opens at the card of the turn, and with every set done at the one done last', () => {
    expect(openingCard(cardsOf([testIsoAt(5)], [null]))).toBe('card1');
    expect(openingCard(cardsOf([testIsoAt(5)], [testIsoAt(9)], [testIsoAt(7)]))).toBe('card1');
    expect(openingCard([])).toBeNull();
  });
});

describe('the exercise to be reminded of', () => {
  it('is another one, begun and not finished', () => {
    const cards = cardsOf([null], [D, D], [D, null], [null]);
    expect(begunCard(cards, 'card3')).toBe('card2');
    expect(begunCard(cards, 'card2')).toBeNull();
  });

  it('is not one whose warm-up alone is done', () => {
    const [warmed, open] = cardsOf([D, null], [null]);
    if (warmed === undefined || open === undefined) throw new Error('no card');
    const sets = warmed.sets.map((set, at) => ({ ...set, isWarmUp: at === 0 }));
    expect(begunCard([{ ...warmed, sets }, open], 'card1')).toBeNull();
  });
});

describe('the sets of a card', () => {
  const card = makeWorkoutExercise({ weightUnit: 'lb' });
  const sides = { repsLeft: null, repsRight: null };
  const numbers = { weight: 0, distance: null, reps: 5, ...sides, timeSec: null };

  it('can be done with every number the exercise records, a 0 too', () => {
    expect(canBeDone(card, numbers)).toBe(true);
    expect(canBeDone(card, { ...numbers, weight: null })).toBe(false);
    expect(canBeDone({ ...card, type: 'cardio', recordsDistance: true }, numbers)).toBe(false);
  });

  it('can be done without an added weight, and not without repetitions', () => {
    const pullUps = { ...card, type: 'bodyweight' } as const;
    expect(canBeDone(pullUps, { ...numbers, weight: null })).toBe(true);
    expect(canBeDone(pullUps, { ...numbers, reps: null })).toBe(false);
  });

  it('done by the timer without a distance keep it empty until it is entered, and then for good', () => {
    const run = { ...card, type: 'cardio', recordsDistance: true, recordsTime: true } as const;
    const none = { weight: null, distance: null, reps: null, ...sides };
    const ended = { ...none, timeSec: 600, isDone: true };
    expect(editedNumbers(run, ended, { timeSec: 540 })).toEqual({ ...none, timeSec: 540 });
    expect(editedNumbers(run, ended, { timeSec: null })).toBeNull();
    expect(editedNumbers(run, ended, { distance: 2 })).toMatchObject({ distance: 2, timeSec: 600 });
    expect(editedNumbers(run, { ...ended, distance: 2 }, { distance: null })).toBeNull();
    // A set that is not done may lose any.
    expect(editedNumbers(run, { ...ended, isDone: false }, { timeSec: null })).not.toBeNull();
  });

  it('are in the units of the card', () => {
    expect(withUnits(card, numbers)).toEqual({
      weight: 0,
      weightUnit: 'lb',
      distance: null,
      distanceUnit: null,
      reps: 5,
      ...sides,
      timeSec: null,
    });
  });

  it('are all done, and there is one', () => {
    expect(isCardDone([{ isDone: true }])).toBe(true);
    expect(isCardDone([{ isDone: true }, { isDone: false }])).toBe(false);
    expect(isCardDone([])).toBe(false);
  });
});

describe('what a card starts with', () => {
  const ids = () => {
    let next = 0;
    return () => testUuid(++next);
  };
  it('is the sets of the library under new ids, and one empty set without any', () => {
    const library = [
      { ...newSet(testUuid(70)), weight: 60, weightUnit: 'kg' as const, reps: 8 },
      { ...newSet(testUuid(71)), isCustomized: true },
    ];
    const empty = {
      weight: null,
      weightUnit: null,
      distance: null,
      distanceUnit: null,
      reps: null,
      timeSec: null,
    };
    expect(startSets({ past: NO_PAST_TIMES, library }, ids())).toEqual({
      numbersFrom: null,
      sets: [
        { ...empty, id: testUuid(1), weight: 60, weightUnit: 'kg', reps: 8 },
        { ...empty, id: testUuid(2) },
      ],
      warmUp: [],
    });
    expect(startSets({ past: NO_PAST_TIMES, library: [] }, ids())).toEqual({
      numbersFrom: null,
      sets: [{ ...empty, id: testUuid(1) }],
      warmUp: [],
    });
  });

  it('is what is left of the exercise it replaces, when it has nothing of its own', () => {
    const squat = makeWorkoutExercise();
    // The example of requirements 5.5: squats 5 × 100×5.
    const sets = Array.from({ length: 5 }, (_, at) =>
      makeWorkoutSet({ id: testUuid(300 + at), position: at, weight: 100, reps: 5 }),
    );
    const start = (replaced: readonly SetValues[], library: readonly SetValues[] = []) =>
      startSets({ past: NO_PAST_TIMES, library, replaced }, ids());
    const said = ({ sets: given }: ReturnType<typeof start>) =>
      given.map(({ weight, reps }) => [weight, reps]);
    const left = setsLeftOf({ card: squat, sets }, squat);
    expect(said(start(left))).toEqual([
      [null, 5],
      [null, 5],
      [null, 5],
      [null, 5],
      [null, 5],
    ]);
    // With the sides apart, the weaker one is what is taken.
    const apart = makeWorkoutSet({ weight: 20, repsLeft: 10, repsRight: 8 });
    const card = makeWorkoutExercise({ sides: 'apart' });
    expect(said(start(setsLeftOf({ card, sets: [apart] }, squat)))).toEqual([[null, 8]]);
    // One empty set is what a new own exercise has: nobody gave it any.
    expect(said(start(left, [newSet(testUuid(70))]))).toHaveLength(5);
    const own = [{ ...newSet(testUuid(70)), reps: 12 }];
    expect(said(start(left, own))).toEqual([[null, 12]]);
    // Done ones stay with the replaced; an exercise without repetitions takes how many are left.
    const begun = sets.map((set, at) => (at < 3 ? { ...set, isDone: true, doneAt: D } : set));
    const plank = { ...squat, type: 'time' } as const;
    expect(said(start(setsLeftOf({ card: squat, sets: begun }, plank)))).toEqual([
      [null, null],
      [null, null],
    ]);
    const done = sets.map((set) => ({ ...set, isDone: true, doneAt: D }));
    expect(said(start(setsLeftOf({ card: squat, sets: done }, squat)))).toEqual([[null, null]]);
  });
});
