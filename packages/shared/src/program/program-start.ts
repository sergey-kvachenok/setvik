import type { GivenValues } from '../model/exercise';
import { NUMBERS_FROM } from '../model/exercise-constants';
import type { ProgramExercise } from '../model/program';
import type { WorkoutExercise } from '../model/workout';
import { givenSets, type Start } from '../workout/entry';
import { type PastTime, type PastTimes, setsInPlaces } from '../workout/past-times';
import { programSets, type SetsOfEach } from './planned-sets';

// What a workout takes of the workout of a program it was started from (requirements 3.2 «Тренировка программы», 5.5).

/**
 * The sets of an exercise of a program with the numbers of a time it was done: as many as the program has, each with
 * the done one of its place, and as the program has it where there is none. null: no time, all are the program's.
 */
export const setsOfPlan = (
  sets: SetsOfEach,
  time: PastTime | null,
  newId: () => string,
): Start['sets'] => {
  const done = setsInPlaces(time?.sets ?? []);
  const plan: readonly GivenValues[] = programSets(sets, () => '');
  return givenSets(
    plan.map((set, at) => done[at] ?? set),
    newId,
  );
};

/**
 * What an exercise of a program starts with: the last time in that workout of the program, never the best one, and the
 * warm-up of the last such workout.
 */
export const programStart = (
  sets: SetsOfEach,
  { last, warmUp }: Pick<PastTimes, 'last' | 'warmUp'>,
  newId: () => string,
): Start => ({
  numbersFrom: last === null ? null : NUMBERS_FROM.Last,
  sets: setsOfPlan(sets, last, newId),
  warmUp: givenSets(warmUp, newId),
});

/**
 * The exercise of the program a card was made of, of the `rows` its workout has there now; an exercise that comes in
 * place of another there has a row of its own. Null: the card is of none, or the row is gone.
 */
export const programRowOf = <R extends Pick<ProgramExercise, 'id'>>(
  { programExerciseId }: Pick<WorkoutExercise, 'programExerciseId'>,
  rows: readonly R[],
): R | null => rows.find(({ id }) => id === programExerciseId) ?? null;
