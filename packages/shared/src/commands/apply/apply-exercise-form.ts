import { isSame, keysOf } from '../../exercise/exercise-parts';
import type { ExerciseSet } from '../../model/exercise';
import { TABLE_NAME } from '../../model/row-change-tables';
import type { CommandOf } from '../command';
import { undoSaveExercisePayloadOf } from '../payloads/undo-save-exercise';
import { REFUSAL_REASON } from '../refusal';
import { COMMAND_KIND } from '../vocabulary';
import type { Applier } from './apply-result';
import { knownGroups, putRefusal } from './known-groups';
import { openOwnExerciseOf } from './library-exercise-of';
import { isSaveUndoable, placesFollowing, placesGivenBack } from './places-following';
import type { RowChange } from './row-change';
import { applied, insertRow, refuse, upsertRow } from './row-change-builders';
import { isSameSets, placed, setChanges } from './set-changes';

type FormCommand = CommandOf<typeof COMMAND_KIND.CreateExercise | typeof COMMAND_KIND.SaveExercise>;

/**
 * The exercise and every set of the form as whole rows, changed or not (decisions/commands.md, "The form
 * of an own exercise is one command"). Of the `stored` sets, one the form has no more goes.
 */
const formChanges = (
  { kind, payload }: FormCommand,
  stored: readonly ExerciseSet[],
): readonly RowChange[] => {
  const { sets, ...fields } = payload;
  const written = kind === COMMAND_KIND.CreateExercise ? insertRow : upsertRow;
  const parent = { exerciseId: fields.id };
  return [
    written(TABLE_NAME.Exercises, fields),
    ...setChanges(TABLE_NAME.ExerciseSets, parent, { sets: placed(sets), stored }),
  ];
};

/** A new own exercise with its sets (requirements 4.6). It destroys nothing, so it has no inverse. */
export const applyCreateExercise: Applier<typeof COMMAND_KIND.CreateExercise> = (model, command) =>
  model.getExercise(command.payload.id) === null
    ? (putRefusal(knownGroups(model), command.payload) ?? applied(formChanges(command, [])))
    : refuse(REFUSAL_REASON.ExerciseExists);

/**
 * The form of an own exercise saved (requirements 4.7): the exercise and its sets become the form's, and the programs
 * lose what the exercise does not have any more. Only a save that took something from one has an inverse.
 */
export const applySaveExercise: Applier<typeof COMMAND_KIND.SaveExercise> = (model, command) => {
  const { payload } = command;
  const { id } = payload;
  const found = openOwnExerciseOf(model, id);
  if (!found.ok) return found;
  const refusal = putRefusal(found.groups, payload);
  if (refusal !== null) return refusal;
  const stored = model.getExerciseSets(id);
  const following = placesFollowing(model, id, { before: found.exercise, after: payload });
  const changes = [...formChanges(command, stored), ...following.changes];
  if (!isSaveUndoable(following)) return applied(changes);
  return applied(changes, {
    kind: COMMAND_KIND.UndoSaveExercise,
    payload: undoSaveExercisePayloadOf(
      found.own,
      { sets: stored, places: following.places },
      payload,
    ),
  });
};

/**
 * The «Отменить» of a save: the rows as they were, whether a form could save them or not. Refused once the exercise is
 * not what the save left, or stands in the archive, and when the group it was in has gone there. The programs:
 * placesGivenBack.
 */
export const applyUndoSaveExercise: Applier<typeof COMMAND_KIND.UndoSaveExercise> = (
  model,
  command,
) => {
  const { sets, places, saved, ...exercise } = command.payload;
  const { id } = exercise;
  const found = openOwnExerciseOf(model, id);
  if (!found.ok) return found;
  const stored = model.getExerciseSets(id);
  const { sets: savedSets, ...left } = saved;
  if (!isSame(left, found.own, keysOf(left)) || !isSameSets(placed(savedSets), stored)) {
    return refuse(REFUSAL_REASON.EditsChanged);
  }
  const change = { before: exercise, after: found.exercise };
  return (
    putRefusal(found.groups, exercise) ??
    applied([
      upsertRow(TABLE_NAME.Exercises, exercise),
      ...setChanges(TABLE_NAME.ExerciseSets, { exerciseId: id }, { sets, stored }),
      ...placesGivenBack(model, id, change, places),
    ])
  );
};
