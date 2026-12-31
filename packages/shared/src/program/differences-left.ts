import { areWithoutNumbers } from '../exercise/exercise-form';
import { hasEquipment, plannedFieldsOf, type Recording } from '../exercise/exercise-type';
import { absentFrom, recordedSets } from '../exercise/recorded-form';
import type { ExerciseFields, SetValues } from '../model/exercise';
import { NO_PROGRAM_DIFFERENCES, type ProgramDifferences } from '../model/program';
import type { OwnInProgram } from './program-exercise';

// What an exercise does not have cannot differ in a program (requirements 3.2 «Тип в истории»).

/** What a row may not say anew, as the exercise does not have it: each field with what it holds then. */
export const absentDifferences = (exercise: ExerciseFields): Partial<ProgramDifferences> => ({
  ...Object.fromEntries(
    Object.entries(absentFrom(exercise)).filter(([field]) => field in NO_PROGRAM_DIFFERENCES),
  ),
  ...(hasEquipment(exercise) ? {} : { changesEquipment: false }),
});

/** The sets with only what the exercise records; none when no number is left: they are the library's then. */
export const setsLeft = <S extends SetValues>(
  exercise: Recording,
  sets: readonly S[],
): readonly S[] => {
  const left = recordedSets(exercise, sets);
  return areWithoutNumbers(left) ? [] : left;
};

/**
 * What is left of the differences once the library has the exercise as `after` (requirements 3.2 «Тип в истории»).
 * Another type takes the sets, and what it does not have; a field that cardio records no more takes its numbers, and the
 * sets once none of them has another.
 */
export const differencesLeft = <S extends SetValues>(
  { sets, ...own }: OwnInProgram<S>,
  before: ExerciseFields,
  after: ExerciseFields,
): OwnInProgram<S> => {
  if (before.type !== after.type) {
    return { ...own, ...absentDifferences(after), sets: [] };
  }
  const isLess = plannedFieldsOf(before).some((field) => !plannedFieldsOf(after).includes(field));
  return { ...own, sets: isLess ? setsLeft(after, sets) : sets };
};
