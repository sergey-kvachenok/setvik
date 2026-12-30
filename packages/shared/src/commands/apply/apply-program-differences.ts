import { keysOf } from '../../exercise/exercise-parts';
import type { ExerciseFields } from '../../model/exercise';
import type { ProgramDifferences } from '../../model/program';
import { absentDifferences } from '../../program/differences-left';
import { exerciseInProgram } from '../../program/program-exercise';
import { REFUSAL_REASON } from '../refusal';
import type { COMMAND_KIND } from '../vocabulary';
import type { Applier } from './apply-result';
import { isForm } from './is-form';
import { libraryExerciseOf } from './library-exercise-of';
import { programExerciseWritten, storedProgramExercise } from './program-exercises';
import { applied, refuse } from './row-change-builders';
import { placed } from './set-changes';

/** Whether what is said to differ is of the exercise; what is not may only stay as the row has it, for the day it is. */
const mayDiffer = (
  exercise: ExerciseFields,
  differences: ProgramDifferences,
  row: ProgramDifferences,
): boolean => {
  const absent = absentDifferences(exercise);
  return keysOf(absent).every(
    (field) => differences[field] === absent[field] || differences[field] === row[field],
  );
};

/**
 * «Сохранить» of an exercise of a program (requirements 6.3): what differs there from the library becomes what the
 * command says, whole. One of the archive is saved as any other. The requirements give it no «Отменить», so it has no
 * inverse.
 */
export const applySaveProgramExercise: Applier<typeof COMMAND_KIND.SaveProgramExercise> = (
  model,
  { payload },
) => {
  const found = storedProgramExercise(model, payload.id);
  if (!found.ok) return found;
  const defaults = model.getSettings();
  if (defaults === null) return refuse(REFUSAL_REASON.SettingsNotFound);
  const library = libraryExerciseOf(model, found.exercise);
  if (!library.ok) return library;
  const { sets, ...differences } = payload;
  const { exercise } = library;
  const isWhole = isForm(exerciseInProgram(exercise, differences, defaults), payload);
  if (!isWhole || !mayDiffer(exercise, differences, found.exercise)) {
    return refuse(REFUSAL_REASON.InvalidPayload);
  }
  return applied(
    programExerciseWritten(found.exercise, { ...differences, sets: [...placed(sets)] }),
  );
};
