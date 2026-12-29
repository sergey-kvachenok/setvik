import { groupOf, listAfterReturn, WITHOUT_GROUP_LIST } from '../../exercise/groups';
import { groupName } from '../../i18n/group-names';
import { MESSAGE_KEY } from '../../i18n/keys';
import { removedMessage, supersetMessage } from '../../i18n/workout-messages';
import { FALLBACK_LOCALE, type Locale } from '../../model/constants';
import { doneCount } from '../../workout/card-sets';
import { blockWith } from '../../workout/superset';
import { joinedBlocks } from '../apply/block-changes';
import { knownGroups } from '../apply/known-groups';
import { knownProgram } from '../apply/known-programs';
import { libraryExerciseOf } from '../apply/library-exercise-of';
import type { ReadModel } from '../apply/read-model';
import { standingBlocks } from '../apply/workout-blocks';
import type { ImplementedKind } from '../payloads';
import { REFUSAL_REASON } from '../refusal';
import { COMMAND_KIND } from '../vocabulary';
import { type Describer, say } from './description';

const localeOf = (model: ReadModel): Locale => model.getSettings()?.locale ?? FALLBACK_LOCALE;

const M = MESSAGE_KEY;
const K = COMMAND_KIND;

/**
 * describeCommand row per kind whose gesture has an «Отменить»: its toast is the one shown. Two have none,
 * and the gesture gives the text: of ArchiveGroup it says how many exercises the library lists in the group
 * (groupArchivedMessage), and ReplaceWorkoutExercise may name one the same gesture creates (replacedMessage).
 */
export const DESCRIBERS: { readonly [Kind in ImplementedKind]?: Describer<Kind> } = {
  [K.UpdateSettings]: () => say(M.ToastUpdateSettings),
  [K.ResetCatalogExercise]: ({ payload: { exerciseSlug } }, model) => {
    const name = model.getCatalogEntry(exerciseSlug)?.names[localeOf(model)];
    return name === undefined
      ? { ok: false, refusal: REFUSAL_REASON.CatalogExerciseNotFound }
      : say(M.ToastAsInCatalog, { name });
  },
  [K.DeleteExercise]: ({ payload: { id } }, model) => {
    const exercise = model.getExercise(id);
    return exercise === null
      ? { ok: false, refusal: REFUSAL_REASON.ExerciseNotFound }
      : say(M.ToastDeleted, { name: exercise.name });
  },
  [K.ArchiveExercise]: ({ payload }, model) => {
    const found = libraryExerciseOf(model, payload, localeOf(model));
    return found.ok ? say(M.ToastExerciseArchived, { name: found.exercise.name }) : found;
  },
  [K.UnarchiveExercise]: ({ payload }, model) => {
    const found = libraryExerciseOf(model, payload, localeOf(model));
    if (!found.ok) return found;
    const list = listAfterReturn(found.list);
    const group = list === WITHOUT_GROUP_LIST ? { key: M.GroupNotChosen } : groupName(list);
    return say(M.ToastExerciseReturned, { name: found.exercise.name, group });
  },
  [K.ActivateProgram]: ({ payload: { id } }, model) => {
    const found = knownProgram(model, id);
    return found.ok ? say(M.ToastProgramActive, { name: found.program.name }) : found;
  },
  [K.DeleteProgram]: ({ payload: { id } }, model) => {
    const found = knownProgram(model, id);
    return found.ok ? say(M.ToastDeleted, { name: found.program.name }) : found;
  },
  [K.FinishWorkout]: () => say(M.ToastWorkoutSaved),
  [K.CancelWorkout]: () => say(M.ToastWorkoutCancelled),
  [K.RemoveWorkoutExercise]: ({ payload: { id } }, model) => {
    const card = model.getWorkoutExercise(id);
    if (card === null) return { ok: false, refusal: REFUSAL_REASON.WorkoutCardNotFound };
    const found = libraryExerciseOf(model, card, localeOf(model));
    if (!found.ok) return found;
    const message = removedMessage(found.exercise.name, doneCount(model.getWorkoutSets([id])));
    return { ok: true, message };
  },
  [K.JoinSuperset]: ({ payload: { id, withId } }, model) => {
    const card = model.getWorkoutExercise(id);
    const joined = card && joinedBlocks(standingBlocks(model, card.workoutId), id, withId);
    if (!joined) return { ok: false, refusal: REFUSAL_REASON.WorkoutCardNotFound };
    const names: string[] = [];
    for (const one of blockWith(joined.blocks, id)) {
      const found = libraryExerciseOf(model, one, localeOf(model));
      if (!found.ok) return found;
      names.push(found.exercise.name);
    }
    return { ok: true, message: supersetMessage(names) };
  },
  [K.DeleteWorkoutSet]: () => say(M.ToastSetDeleted),
  [K.UnarchiveGroup]: ({ payload }, model) => {
    const group = groupOf(knownGroups(model), payload);
    return group === null
      ? { ok: false, refusal: REFUSAL_REASON.GroupNotFound }
      : say(M.ToastGroupReturned, { name: groupName(group) });
  },
};
