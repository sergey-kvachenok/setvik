import { exerciseAsEdited, hasCatalogEdits, resetEdits } from '../../exercise/catalog-edits';
import { saysAnything } from '../../exercise/exercise-parts';
import { NO_CATALOG_EDITS } from '../../model/exercise-edits';
import { TABLE_NAME } from '../../model/row-change-tables';
import type { PayloadOf } from '../command';
import { restoreCatalogExercisePayloadOf } from '../payloads/catalog-edits';
import { REFUSAL_REASON } from '../refusal';
import { COMMAND_KIND } from '../vocabulary';
import type { Applier } from './apply-result';
import { isForm } from './is-form';
import { catalogExerciseOf, openCatalogExerciseOf } from './library-exercise-of';
import { putRefusal } from './known-groups';
import { placesFollowing, placesGivenBack } from './places-following';
import type { ReadModel } from './read-model';
import type { RowChange } from './row-change';
import { applied, deleteRow, insertRow, refuse, upsertRow } from './row-change-builders';
import { placed, setChanges } from './set-changes';

// The user's edits of a catalog exercise (requirements 4.7): the row and the sets become what the
// command says, whole; the catalog stays as it is.

type StoredEdits = Omit<PayloadOf<typeof COMMAND_KIND.RestoreCatalogExercise>, 'places'>;

/**
 * The edits of an exercise and their sets, whole. There is a row only while it says something; the one
 * there is keeps its id.
 */
const editsWritten = (model: ReadModel, { sets, ...edits }: StoredEdits): readonly RowChange[] => {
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
 * The form saved; the programs lose what the exercise does not have any more. The requirements give it no «Отменить»,
 * so it has no inverse.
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
  // An edited group is stored whatever the type is; one that is not is the catalog's, if the type has any.
  const group = edits.changesGroup ? edits : exercise;
  return (
    putRefusal(found.groups, group) ??
    applied([
      ...editsWritten(model, { ...edits, sets: [...placed(sets)] }),
      ...placesFollowing(model, edits.exerciseSlug, { before: found.exercise, after: exercise })
        .changes,
    ])
  );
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
  const places = placesFollowing(model, exerciseSlug, { before: found.exercise, after });
  return applied([...editsWritten(model, none), ...places.changes], {
    kind: COMMAND_KIND.RestoreCatalogExercise,
    payload: restoreCatalogExercisePayloadOf(row, stored, places.changed),
  });
};

/**
 * The «Отменить» of a reset: the rows as they were, whether a form could save them or not. They are not
 * checked against the catalog, which may have changed since they were saved, nor against the archive,
 * which holds no edits. Refused once the exercise is edited anew: what is left of a reset, or of a return
 * from the archive after it, is at most that it has no group. The programs: placesGivenBack.
 */
export const applyRestoreCatalogExercise: Applier<typeof COMMAND_KIND.RestoreCatalogExercise> = (
  model,
  command,
) => {
  const { places, ...edits } = command.payload;
  const found = catalogExerciseOf(model, edits.exerciseSlug);
  if (!found.ok) return found;
  const { edits: row, catalog, exercise } = found;
  if (row !== null && hasCatalogEdits(row, model.getExerciseEditSets(row.id), true)) {
    return refuse(REFUSAL_REASON.EditsChanged);
  }
  const reset = { before: exerciseAsEdited(catalog, edits), after: exercise };
  return applied([
    ...editsWritten(model, edits),
    ...placesGivenBack(model, edits.exerciseSlug, reset, places),
  ]);
};
