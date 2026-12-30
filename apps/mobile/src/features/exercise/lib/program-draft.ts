import { openedSets, recordedForm, saysAnything, setsOrNew } from '@setvik/shared/exercise';
import {
  type ExerciseFields,
  NO_PROGRAM_DIFFERENCES,
  type PlannedSet,
  plannedSetOf,
  type ProgramExercise,
} from '@setvik/shared/model';
import {
  differencesOf,
  exerciseInProgram,
  programDifferencesOf,
  type SetsOfEach,
  setsInProgram,
} from '@setvik/shared/program';

import type { ExerciseDraft, NewId, OpenedForm, OriginOf } from './exercise-draft';

type Shown = Pick<OpenedForm, 'defaults' | 'returnTo'> & {
  readonly id: string;
  readonly origin: OriginOf<'program'>;
};
/** The form of what the program has: the library's with its own over it. */
const formOf = ({ id, origin, defaults, returnTo }: Shown): OpenedForm => {
  const { library, own } = origin;
  const stored = setsInProgram(library.sets, own.sets);
  const exercise = exerciseInProgram(library, own, defaults);
  return {
    returnTo,
    origin,
    draft: { ...exercise, id, sets: [...openedSets(exercise, stored, defaults)] },
    stored,
    defaults,
  };
};

type InProgram = Pick<Shown, 'defaults'> & {
  readonly row: ProgramExercise;
  readonly workoutName: string;
  readonly library: ExerciseFields;
  readonly sets: SetsOfEach<PlannedSet>;
  readonly newId: NewId;
  readonly returnTo: string;
};

/** An exercise as the program has it. The sets of the library get ids of their own, as they may be stored there. */
export const openInProgram = ({
  row,
  workoutName,
  library,
  sets,
  newId,
  ...form
}: InProgram): OpenedForm => {
  const inLibrary = sets.library.map((set) => ({ ...plannedSetOf(set), id: newId() }));
  return formOf({
    ...form,
    id: row.id,
    origin: {
      kind: 'program',
      workoutName,
      library: { ...library, sets: setsOrNew(inLibrary, newId) },
      own: { ...differencesOf(row), sets: sets.own.map(plannedSetOf) },
    },
  });
};

/**
 * The form as if the program had nothing of its own (requirements 6.3), so that its save leaves nothing there; null:
 * it would leave nothing now either, or it is the form of the library itself.
 */
export const asInLibrary = (
  { origin, defaults, returnTo }: OpenedForm,
  draft: ExerciseDraft,
): OpenedForm | null => {
  if (origin.kind !== 'program') return null;
  const { library, own } = origin;
  const { sets, ...left } = programDifferencesOf(library, own, recordedForm(draft), defaults);
  if (!saysAnything(left, NO_PROGRAM_DIFFERENCES, sets)) return null;
  const none = { ...NO_PROGRAM_DIFFERENCES, sets: [] };
  return formOf({ id: draft.id, origin: { ...origin, own: none }, defaults, returnTo });
};
