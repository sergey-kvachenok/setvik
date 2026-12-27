import { describe, expect, it } from 'vitest';

import { isSetTimer } from '../model/current-timer';
import { makeWorkoutExercise, makeWorkoutSet, testIsoAt, testUuid } from '../testing';
import { blocksOf, blockWith, roundsLeft } from './superset';
import { secondsBetween } from './stored-times';
import { hasOtherToDo, timerAfterSet } from './timer-chain';
import { begunCard, firstTurnInBlock, nextTurn, turnInBlock, turnNow } from './turns';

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

const nameOf = (cards: Cards, setId: string | undefined): string => {
  const place = cards.findIndex(({ sets }) => sets.some(({ id }) => id === setId));
  const at = cards[place]?.sets.findIndex(({ id }) => id === setId) ?? -1;
  return `${LETTERS[place] ?? ''}${String(at + 1)}`;
};

/** Does every set whose turn it is, from the first turn of a superset just made, to the end of the workout. */
const played = (given: readonly Given[]): string => {
  let cards = workoutOf(given);
  let turn = firstTurnInBlock(cards, cards[0]?.id ?? '');
  const said: string[] = [];
  for (let second = 0; turn !== null; second += 1000) {
    const { cardId, setId } = turn;
    const doneAt = testIsoAt(second);
    said.push(nameOf(cards, setId));
    cards = cards.map((card) => ({
      ...card,
      sets: card.sets.map((set) => (set.id === setId ? { ...set, doneAt } : set)),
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
    turn = nextTurn(cards, cardId);
    // An app that starts now knows only what was done when.
    expect(turnNow(cards)).toEqual(turn);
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
    const begun = workoutOf([
      { sets: 2, done: [1] },
      { sets: 2 },
      { sets: 1, done: [1], isAlone: true },
    ]);
    expect(nameOf(begun, turnNow(begun)?.setId)).toBe('B1');
    expect(nameOf(begun, turnInBlock(begun, begun[0]?.id ?? '')?.setId)).toBe('B1');
    const fresh = workoutOf([{ sets: 1, done: [1] }, { sets: 2, isAlone: true }, { sets: 2 }]);
    expect(nameOf(fresh, turnNow(fresh)?.setId)).toBe('B1');
  });

  it('has as many rounds left as the longest of its exercises has sets', () => {
    expect(roundsLeft(workoutOf([{ sets: 5, done: [1, 2] }, { sets: 2 }]))).toBe(3);
    expect(roundsLeft(workoutOf([{ sets: 1, done: [1] }]))).toBe(0);
  });

  it('is not reminded of itself, and another exercise is of it', () => {
    const cards = workoutOf([{ sets: 2, done: [1] }, { sets: 2 }, { sets: 1, isAlone: true }]);
    expect(cards.map(({ id }) => begunCard(cards, id))).toEqual([null, null, cards[0]?.id]);
  });
});
