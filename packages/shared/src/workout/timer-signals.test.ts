import { describe, expect, it } from 'vitest';

import { EXERCISE_SETS_MAX } from '../model/exercise-constants';
import type { WorkoutExercise } from '../model/workout';
import {
  makeRestTimer,
  makeSetTimer,
  makeWorkoutExercise,
  makeWorkoutSet,
  TEST_NOW,
  testIsoAt,
  testUuid,
} from '../testing';
import type { TimedCard } from './timer-chain';
import { timerPlan } from './timer-signals';

// The moments the phone signals at (requirements 5.4 «Сигналы»), written out in seconds since TEST_NOW.

const [FIRST, SECOND] = [testUuid(300), testUuid(301)];

type Given = {
  readonly card?: Partial<WorkoutExercise>;
  readonly times?: readonly (number | null)[];
  /** The first so many sets are done. */
  readonly done?: number;
  readonly isRestOn?: boolean;
  readonly hasOtherToDo?: boolean;
};

/** 3 × 0:20 with a rest of 0:15, unless said otherwise. */
const cardOf = ({ card = {}, times = [20, 20, 20], done = 0 }: Given): TimedCard => ({
  card: makeWorkoutExercise({ type: 'time', restSec: 15, ...card }),
  sets: times.map((timeSec, position) =>
    makeWorkoutSet({
      id: testUuid(300 + position),
      position,
      timeSec,
      doneAt: position < done ? testIsoAt(position - 10) : null,
    }),
  ),
});
const rulesOf = ({ isRestOn = true, hasOtherToDo = false }: Given) => ({
  isRestOn,
  hasOtherToDo: () => hasOtherToDo,
});
const seconds = (at: number): number => (at - Date.parse(TEST_NOW)) / 1000;

type Timer = Parameters<typeof timerPlan>[0];
const signalsOf = (timer: Timer, given: Given = {}): string[] =>
  timerPlan(timer, cardOf(given), rulesOf(given)).signals.map(
    ({ at, signal }) => `${signal} ${String(seconds(at))}`,
  );
const phasesOf = (timer: Timer, given: Given = {}): unknown[] =>
  timerPlan(timer, cardOf(given), rulesOf(given)).phases.map((phase) =>
    phase.kind === null
      ? [seconds(phase.from), null]
      : [Math.max(seconds(phase.from), 0), phase.kind, seconds(phase.zeroAt), phase.setId],
  );

/** «Старт» of the first set at 0. */
const STARTED = makeSetTimer({ setId: FIRST, setStartsAt: testIsoAt(5), goesOn: true });
const CHAIN = [
  ...['short 2', 'short 3', 'short 4', 'start 5', 'end 25'],
  ...['short 37', 'short 38', 'short 39', 'start 40', 'end 60'],
  ...['short 72', 'short 73', 'short 74', 'start 75', 'end 95'],
];

describe('«По таймеру»', () => {
  it('signals to the end of the exercise, and none before the end of a set', () => {
    expect(signalsOf(STARTED)).toEqual(CHAIN);
  });

  it('has an ordinary rest at its end when another exercise is to be done', () => {
    expect(signalsOf(STARTED, { hasOtherToDo: true })).toEqual([...CHAIN, 'end 110']);
  });

  it('says what runs, and to which 0', () => {
    expect(phasesOf(STARTED, { times: [20, 20], hasOtherToDo: true })).toEqual([
      [0, 'preparation', 5, FIRST],
      [5, 'set', 25, FIRST],
      [25, 'rest_leading_on', 40, FIRST],
      [40, 'set', 60, SECOND],
      [60, 'rest', 75, SECOND],
      [75, 'rest_over', 75, SECOND],
    ]);
    expect(phasesOf(STARTED, { times: [20] })).toEqual([
      [0, 'preparation', 5, FIRST],
      [5, 'set', 25, FIRST],
      [25, null],
    ]);
  });

  it('with a rest of 0:00 the end of a set is the start of the next: one signal', () => {
    expect(signalsOf(STARTED, { card: { restSec: 0 } })).toEqual([
      ...['short 2', 'short 3', 'short 4', 'start 5'],
      ...['start 25', 'start 45', 'end 65'],
    ]);
  });

  it('with «Таймер отдыха» off is one set', () => {
    const timer = { ...STARTED, goesOn: false };
    expect(signalsOf(timer, { isRestOn: false, hasOtherToDo: true })).toEqual(CHAIN.slice(0, 5));
  });

  it('once its chain was stopped has the ordinary rest after the set, and no more', () => {
    expect(signalsOf({ ...STARTED, goesOn: false })).toEqual([...CHAIN.slice(0, 5), 'end 40']);
  });

  it('each set takes its own time', () => {
    expect(signalsOf(STARTED, { times: [20, 20, 30] }).at(-1)).toBe('end 105');
  });

  it('a set without a time takes that of the one before, and goes on', () => {
    expect(signalsOf(STARTED, { times: [20, null, null] })).toEqual(CHAIN);
  });
});

it('«До остановки» signals once at the plan, and its time goes on', () => {
  const card = { timerMode: 'until_stopped' } as const;
  expect(signalsOf(STARTED, { card, hasOtherToDo: true })).toEqual(CHAIN.slice(0, 5));
  expect(phasesOf(STARTED, { card }).slice(1)).toEqual([
    [5, 'set', 25, FIRST],
    [25, 'over_plan', 25, FIRST],
  ]);
});

describe('a rest', () => {
  const rest = makeRestTimer({ setId: FIRST, restEndsAt: testIsoAt(40), goesOn: true });

  it('of a chain has the short signals and the long one of the next set', () => {
    expect(signalsOf(rest, { done: 1 })).toEqual(CHAIN.slice(5));
    expect(phasesOf(rest, { done: 1 }).slice(0, 2)).toEqual([
      [0, 'rest_leading_on', 40, FIRST],
      [40, 'set', 60, SECOND],
    ]);
  });

  it.each([
    ['of no chain', { ...rest, goesOn: false }, {}],
    ['in «До остановки»', rest, { card: { timerMode: 'until_stopped' } as const }],
    ['before a set without a time', rest, { times: [20, null, 20] }],
    ['after which no set of the exercise is to be done', rest, { done: 3 }],
  ])('%s has its end only', (_name, timer, given) => {
    expect(signalsOf(timer, { done: 1, ...given })).toEqual(['end 40']);
    expect(phasesOf(timer, { done: 1, ...given })).toEqual([
      [0, 'rest', 40, FIRST],
      [40, 'rest_over', 40, FIRST],
    ]);
  });
});

it('the longest chain there is is told to its end', () => {
  const times = Array.from({ length: EXERCISE_SETS_MAX }, () => 20);
  const signals = signalsOf(STARTED, { times });
  expect(signals).toHaveLength(EXERCISE_SETS_MAX * 5);
  // Each set and its rest take 0:35.
  expect(signals.at(-1)).toBe(`end ${String(25 + (EXERCISE_SETS_MAX - 1) * 35)}`);
});
