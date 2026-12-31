import {
  exerciseAsEdited,
  hasCatalogEdits,
  isSameEdits,
  resetEdits,
} from '../../exercise/catalog-edits';
import { saysAnything } from '../../exercise/exercise-parts';
import type { ExerciseFields } from '../../model/exercise';
import {
  type CatalogEdits,
  type ExerciseEdits,
  NO_CATALOG_EDITS,
} from '../../model/exercise-edits';
import type { GroupFields } from '../../model/group';
import { TABLE_NAME } from '../../model/row-change-tables';
import type { PayloadOf } from '../command';
import { restoreCatalogExercisePayloadOf } from '../payloads/catalog-edits';
import { REFUSAL_REASON } from '../refusal';
import { COMMAND_KIND } from '../vocabulary';
import type { Applier } from './apply-result';
import { isForm } from './is-form';
import { catalogExerciseOf, openCatalogExerciseOf } from './library-exercise-of';
import { putRefusal } from './known-groups';
import { isSaveUndoable, placesFollowing, placesGivenBack } from './places-following';
import type { ReadModel } from './read-model';
import type { RowChange } from './row-change';
import { applied, deleteRow, insertRow, refuse, upsertRow } from './row-change-builders';
import { isSameSets, placed, setChanges } from './set-changes';

// The user's edits of a catalog exercise (requirements 4.7): the row and the sets become what the
// command says, whole; the catalog stays as it is.

type StoredEdits = Omit<PayloadOf<typeof COMMAND_KIND.RestoreCatalogExercise>, 'places' | 'saved'>;

/**
 * The edits of an exercise and their sets, whole. There is a row only while it says something; the one
 * there is keeps its id.
 */
export const editsWritten = (
  model: ReadModel,
  { sets, ...edits }: StoredEdits,
): readonly RowChange[] => {
  const row = model.getExerciseEdits(edits.exerciseSlug);
  const { id } = row ?? edits;
  const stored = row === null ? [] : model.getExerciseEditSets(id);
  const setRows = setChanges(TABLE_NAME.ExerciseEditSets, { editsId: id }, { sets, stored });
  if (saysAnything(edits, NO_CATALOG_EDITS, sets)) {
    const written = row === null ? insertRow : upsertRow;
    return [written(TABLE_NAME.ExerciseEdits, { ...edits, id }), ...setRows];
  }
  return row === null ? [] : [...setRows, deleteRow(TABLE_NAME.ExerciseEdits, id)];
};

/**
 * The group the edits put `exercise`, which they make, in. An edited one is stored whatever the type is; one that is
 * not is the catalog's, if the type has any.
 */
const groupSaid = (edits: CatalogEdits, exercise: ExerciseFields): GroupFields =>
  edits.changesGroup ? edits : exercise;

/**
 * The form saved; the programs lose what the exercise does not have any more. Only a save that took something from one
 * has an inverse (requirements 4.7).
 */
export const applySaveCatalogExercise: Applier<typeof COMMAND_KIND.SaveCatalogExercise> = (
  model,
  command,
) => {
  const found = openCatalogExerciseOf(model, command.payload.exerciseSlug);
  if (!found.ok) return found;
  const exercise = exerciseAsEdited(found.catalog, command.payload);
  if (!isForm(exercise, command.payload)) return refuse(REFUSAL_REASON.InvalidPayload);
  const { sets, ...edits } = command.payload;
  const refusal = putRefusal(found.groups, groupSaid(edits, exercise));
  if (refusal !== null) return refusal;
  const change = { before: found.exercise, after: exercise };
  const following = placesFollowing(model, edits.exerciseSlug, change);
  const changes = [
    ...editsWritten(model, { ...edits, sets: [...placed(sets)] }),
    ...following.changes,
  ];
  if (!isSaveUndoable(following)) return applied(changes);
  const row = found.edits ?? { ...edits, ...NO_CATALOG_EDITS };
  const stored = found.edits === null ? [] : model.getExerciseEditSets(row.id);
  return applied(changes, {
    kind: COMMAND_KIND.RestoreCatalogExercise,
    payload: restoreCatalogExercisePayloadOf(
      row,
      { sets: stored, places: following.places },
      command.payload,
    ),
  });
};

/**
 * «Сбросить свои правки»: no edit is left, and the programs follow as after a save. The inverse says all of the edits
 * again, and what the programs lost.
 */
export const applyResetCatalogExercise: Applier<typeof COMMAND_KIND.ResetCatalogExercise> = (
  model,
  command,
) => {
  const { exerciseSlug } = command.payload;
  const found = openCatalogExerciseOf(model, exerciseSlug);
  if (!found.ok) return found;
  const { edits: row, isCatalogGroupArchived } = found;
  const stored = row === null ? [] : model.getExerciseEditSets(row.id);
  if (row === null || !hasCatalogEdits(row, stored, isCatalogGroupArchived)) {
    return refuse(REFUSAL_REASON.NothingEdited);
  }
  const none = { id: row.id, exerciseSlug, ...resetEdits(isCatalogGroupArchived), sets: [] };
  const after = exerciseAsEdited(found.catalog, none);
  const following = placesFollowing(model, exerciseSlug, { before: found.exercise, after });
  return applied([...editsWritten(model, none), ...following.changes], {
    kind: COMMAND_KIND.RestoreCatalogExercise,
    payload: restoreCatalogExercisePayloadOf(row, { sets: stored, places: following.places }, null),
  });
};

/**
 * Whether the edits are still what the command to undo left. Of a reset, or of a return from the archive after it, that
 * is at most that the exercise has no group (`saved`: null).
 */
const isAsLeft = (
  model: ReadModel,
  row: ExerciseEdits | null,
  saved: PayloadOf<typeof COMMAND_KIND.RestoreCatalogExercise>['saved'],
): boolean => {
  const stored = row === null ? [] : model.getExerciseEditSets(row.id);
  if (saved === null) return row === null || !hasCatalogEdits(row, stored, true);
  return isSameEdits(row ?? NO_CATALOG_EDITS, saved) && isSameSets(placed(saved.sets), stored);
};

/**
 * The «Отменить» of a reset, and of a save that took something from a program: the rows as they were, whether a form
 * could save them or not. They are not checked against the catalog, which may have changed since they were saved.
 * Refused once the exercise is edited anew. The archive holds no edits and does not stop that of a reset; that of a
 * save is refused there, and when the group the exercise was in has gone there. The programs: placesGivenBack.
 */
export const applyRestoreCatalogExercise: Applier<typeof COMMAND_KIND.RestoreCatalogExercise> = (
  model,
  command,
) => {
  const { places, saved, ...edits } = command.payload;
  const isOfSave = saved !== null;
  const known = isOfSave ? openCatalogExerciseOf : catalogExerciseOf;
  const found = known(model, edits.exerciseSlug);
  if (!found.ok) return found;
  if (!isAsLeft(model, found.edits, saved)) return refuse(REFUSAL_REASON.EditsChanged);
  const change = { before: exerciseAsEdited(found.catalog, edits), after: found.exercise };
  return (
    (isOfSave ? putRefusal(found.groups, groupSaid(edits, change.before)) : null) ??
    applied([
      ...editsWritten(model, edits),
      ...placesGivenBack(model, edits.exerciseSlug, change, places),
    ])
  );
};
