import {
  newExerciseSets,
  openedSets,
  recordedForm,
  type SettingDefaults,
} from '@tally/shared/exercise';
import {
  type ExerciseFields,
  type PlannedSet,
  plannedSetOf,
  type ProgramExercise,
} from '@tally/shared/model';
import {
  exerciseInProgram,
  hasDifferences,
  programDifferencesOf,
  type SetsOfEach,
  setsInProgram,
} from '@tally/shared/program';

import type { ExerciseDraft, NewId, OpenedForm } from './exercise-draft';

type InProgram = {
  readonly row: ProgramExercise;
  readonly workoutName: string;
  readonly library: ExerciseFields;
  readonly sets: SetsOfEach<PlannedSet>;
  readonly defaults: SettingDefaults;
  readonly newId: NewId;
  readonly returnTo: string;
};

/** An exercise as the program has it. The sets of the library get ids of their own, as they may be stored there. */
export const openInProgram = ({
  row,
  workoutName,
  library,
  sets,
  defaults,
  newId,
  returnTo,
}: InProgram): OpenedForm => {
  const inLibrary =
    sets.library.length === 0
      ? newExerciseSets(newId)
      : sets.library.map((set) => ({ ...plannedSetOf(set), id: newId() }));
  const stored = setsInProgram(inLibrary, sets.own).map(plannedSetOf);
  const exercise = exerciseInProgram(library, row, defaults);
  return {
    returnTo,
    origin: { kind: 'program', workoutName, library: { ...library, sets: inLibrary } },
    draft: { ...exercise, id: row.id, sets: [...openedSets(exercise, stored, defaults)] },
    stored,
    defaults,
  };
};

/**
 * The draft of a form of a program with the settings of the library (requirements 6.3); null: it has them, or it is
 * the form of the library itself.
 */
export const asInLibrary = (
  { origin, defaults }: OpenedForm,
  draft: ExerciseDraft,
): ExerciseDraft | null => {
  if (origin.kind !== 'program') return null;
  const { library } = origin;
  return hasDifferences(programDifferencesOf(library, recordedForm(draft), defaults))
    ? { ...draft, ...library, id: draft.id, sets: [...openedSets(library, library.sets, defaults)] }
    : null;
};
