import { hasEquipment, recordingOf } from '../../exercise/exercise-type';
import { foreignFields } from '../../exercise/recorded-form';
import { EMPTY_EXERCISE_SETTINGS, type ExerciseFields } from '../../model/exercise';
import { NO_GROUP } from '../../model/group';
import type { ProgramDifferences } from '../../model/program';
import { exerciseInProgram } from '../../program/program-exercise';
import { REFUSAL_REASON } from '../refusal';
import type { COMMAND_KIND } from '../vocabulary';
import type { Applier } from './apply-result';
import { isForm } from './is-form';
import { libraryExerciseOf } from './library-exercise-of';
import { programExerciseWritten, storedProgramExercise } from './program-exercises';
import { applied, refuse } from './row-change-builders';
import { placed } from './set-changes';

/** Whether the exercise has everything that is said to differ. */
const mayDiffer = (exercise: ExerciseFields, differences: ProgramDifferences): boolean => {
  const said = {
    ...EMPTY_EXERCISE_SETTINGS,
    ...NO_GROUP,
    ...differences,
    ...recordingOf(exercise),
  };
  return (
    foreignFields(said).length === 0 && (!differences.changesEquipment || hasEquipment(exercise))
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
  if (!isWhole || !mayDiffer(exercise, differences)) return refuse(REFUSAL_REASON.InvalidPayload);
  return applied(
    programExerciseWritten(found.exercise, { ...differences, sets: [...placed(sets)] }),
  );
};
