import { type Recording, SET_FIELDS } from '../exercise/exercise-type';
import { strongestOf } from '../exercise/main-measure';
import type { GivenValues } from '../model/exercise';
import { exerciseKeyOf } from '../model/named-exercise';
import { TABLE_NAME } from '../model/row-change-tables';
import type { Workout, WorkoutExercise, WorkoutSet } from '../model/workout';
import { isDone, withUnits } from './card-sets';
import { laterDayFirst } from './history-order';
import { workingSetsOf } from './set-kinds';

// The strongest set of an exercise over all time, of any workout, the running one too: what its estimated maximum is of
// (requirements 5.2, 7.3).

/** A done working set and the day it was done. */
export type DatedSet = Pick<Workout, 'localDay'> & { readonly set: GivenValues };

/** What tells one done set from another here: sets that are alike in all of it are one, of the latest day. */
export const DIFFERENT_SET = {
  card: { table: TABLE_NAME.WorkoutExercises, fields: ['weightUnit', 'distanceUnit'] },
  set: { table: TABLE_NAME.WorkoutSets, fields: SET_FIELDS },
} as const satisfies {
  readonly card: { readonly table: string; readonly fields: readonly (keyof WorkoutExercise)[] };
  readonly set: { readonly table: string; readonly fields: readonly (keyof WorkoutSet)[] };
};

/** The strongest of the sets; of those that are as strong the one of the latest day. Null: none of them counts. */
export const strongestDated = (exercise: Recording, sets: readonly DatedSet[]): DatedSet | null => {
  const latestFirst = [...sets].sort(laterDayFirst);
  const strongest = strongestOf(
    exercise,
    latestFirst.map(({ set }) => set),
  );
  return latestFirst.find(({ set }) => set === strongest) ?? null;
};

/**
 * The done working sets of the exercise of `key` (exerciseKeyOf) in the running workout, of every card it has there: it may
 * stand there twice, and one that was taken out keeps its done sets for the history.
 */
export const datedDoneSets = (
  key: string,
  exercise: Recording,
  { localDay }: Pick<Workout, 'localDay'>,
  cards: readonly { readonly card: WorkoutExercise; readonly sets: readonly WorkoutSet[] }[],
): readonly DatedSet[] =>
  cards
    .filter(({ card }) => exerciseKeyOf(card) === key && card.type === exercise.type)
    .flatMap(({ card, sets }) =>
      workingSetsOf(sets)
        .filter(isDone)
        .map((set) => ({ localDay, set: withUnits(card, set) })),
    );
