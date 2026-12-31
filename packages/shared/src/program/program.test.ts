import { describe, expect, it } from 'vitest';

import { PROGRAM_STATUS } from '../model/program';
import { makeProgram, makeProgramWorkout, TEST_ID, testUuid } from '../testing';
import { newNumberedName } from './new-name';
import {
  activeProgramOf,
  activeWithout,
  nextWorkoutOf,
  roundPlacesOf,
  workoutAfter,
} from './programs';
import { programsWith } from './programs-with';

const ACTIVE = makeProgram();
const SECOND = makeProgram({
  id: testUuid(100),
  name: 'Фулбади',
  position: 1,
  status: PROGRAM_STATUS.Idle,
});
const THIRD = makeProgram({
  id: testUuid(101),
  name: 'Дома',
  position: 2,
  status: PROGRAM_STATUS.Idle,
});

describe('the active program', () => {
  it('is the one that says so, and there is none without programs', () => {
    expect(activeProgramOf([SECOND, ACTIVE])).toBe(ACTIVE);
    expect(activeProgramOf([])).toBeNull();
  });

  it('after a delete is the same, or the first of the others when it went; the only one does not go', () => {
    const all = [ACTIVE, SECOND, THIRD];
    expect(activeWithout(all, TEST_ID.Program)).toBe(SECOND);
    expect(activeWithout(all, SECOND.id)).toBe(ACTIVE);
    expect(activeWithout([ACTIVE], TEST_ID.Program)).toBeNull();
  });
});

describe('the circle of a program', () => {
  const [first, second] = [
    makeProgramWorkout({ isNext: false }),
    makeProgramWorkout({ id: testUuid(110), position: 1 }),
  ];

  it('has one that is next, and goes from the last to the first', () => {
    expect(nextWorkoutOf([first, second])).toBe(second);
    expect(nextWorkoutOf([])).toBeNull();
    expect(workoutAfter([first, second], first.id)).toBe(second);
    expect(workoutAfter([first, second], second.id)).toBe(first);
    expect(workoutAfter([first], first.id)).toBe(first);
    expect(workoutAfter([first], second.id)).toBeNull();
  });
});

it('a workout is done in the round, passed over before the next one, next, or ahead', () => {
  const round = (next: number, ...done: readonly number[]) =>
    roundPlacesOf(
      [0, 1, 2, 3].map((position) =>
        makeProgramWorkout({
          id: testUuid(130 + position),
          position,
          isNext: position === next,
          isDoneInRound: done.includes(position),
        }),
      ),
    );
  expect(round(0)).toEqual(['next', 'ahead', 'ahead', 'ahead']);
  // The third one was done first: the example of requirements 5.1.
  expect(round(3, 2)).toEqual(['passed_over', 'passed_over', 'done', 'next']);
  // «Сделать следующей» on one before it, and on one that was done.
  expect(round(1, 0, 2)).toEqual(['done', 'next', 'done', 'ahead']);
  expect(round(2, 0, 2)).toEqual(['done', 'passed_over', 'done', 'ahead']);
});

describe('the name of one more', () => {
  const nameOf = (number: number) => `Тренировка ${String(number)}`;

  it.each([
    [[], 'Тренировка 1'],
    [['Ноги А', 'Верх А'], 'Тренировка 3'],
    [['Тренировка 2'], 'Тренировка 3'],
    [['Тренировка 3', 'Тренировка 4'], 'Тренировка 5'],
    [['Тренировка 1', 'Тренировка 3', 'Ноги А'], 'Тренировка 4'],
  ])('after %j is %s', (names, name) => {
    expect(newNumberedName(names, nameOf)).toBe(name);
  });
});

describe('the programs an exercise stands in', () => {
  const FULL = makeProgram({ id: testUuid(100), name: 'Фулбади', position: 0 });
  const SPLIT = makeProgram({ position: 1 });
  const workout = (id: string, programId: string, name: string, position: number) =>
    makeProgramWorkout({ id, programId, name, position });
  const WORKOUTS = [
    workout(testUuid(112), SPLIT.id, 'Ноги Б', 2),
    workout(testUuid(110), SPLIT.id, 'Ноги А', 0),
    workout(testUuid(111), SPLIT.id, 'Верх А', 1),
    workout(testUuid(113), FULL.id, 'Фулбади А', 0),
  ];
  const places = (...ids: readonly number[]) => ids.map((n) => ({ programWorkoutId: testUuid(n) }));

  it('are named once each in their order, with their workouts in theirs', () => {
    // It may stand in one workout twice.
    expect(programsWith(places(112, 113, 110, 112), WORKOUTS, [SPLIT, FULL])).toEqual([
      { name: 'Фулбади', workouts: ['Фулбади А'] },
      { name: 'Мой сплит', workouts: ['Ноги А', 'Ноги Б'] },
    ]);
    expect(programsWith([], WORKOUTS, [SPLIT, FULL])).toEqual([]);
  });
});
