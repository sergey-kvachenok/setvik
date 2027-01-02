import { stepInUse } from '../../exercise/exercise-settings';
import { groupOf, listAfterReturn, WITHOUT_GROUP_LIST } from '../../exercise/groups';
import { groupName } from '../../i18n/group-names';
import { MESSAGE_KEY } from '../../i18n/keys';
import { exerciseArchivedMessage, programArchivedMessage } from '../../i18n/program-messages';
import { removedMessage, supersetMessage, weightRaisedMessage } from '../../i18n/workout-messages';
import { FALLBACK_LOCALE, type Locale } from '../../model/constants';
import { exerciseKeyOf, type NamedExercise } from '../../model/named-exercise';
import { TABLE_NAME } from '../../model/row-change-tables';
import { activeOnceGone } from '../../program/programs';
import { type ProgramWith, programsWith } from '../../program/programs-with';
import { doneCount, hasDoneSet } from '../../workout/card-sets';
import { warmUpsOf } from '../../workout/set-kinds';
import { blockWith } from '../../workout/superset';
import { type Blocks, joinedBlocks, type PlacedRow } from '../apply/block-changes';
import { knownGroups } from '../apply/known-groups';
import { knownProgram, knownProgramWorkout } from '../apply/known-programs';
import { libraryExerciseOf } from '../apply/library-exercise-of';
import { donePastSetOf, GOES_WITH_SET, goesWithPastSet } from '../apply/past-of';
import { knownProgramExercise } from '../apply/program-exercises';
import { changesProgram } from '../apply/program-lineup';
import type { ReadModel } from '../apply/read-model';
import { standingBlocks } from '../apply/workout-blocks';
import type { ImplementedKind } from '../payloads';
import { REFUSAL_REASON } from '../refusal';
import { COMMAND_KIND } from '../vocabulary';
import { type Describer, type Description, say } from './description';

const localeOf = (model: ReadModel): Locale => model.getSettings()?.locale ?? FALLBACK_LOCALE;

/** «Суперсет: Жим ногами + Планка», of the one that the exercise `id` is in once it is made. */
const supersetMade = <C extends PlacedRow & NamedExercise>(
  model: ReadModel,
  blocks: Blocks<C> | undefined,
  id: string,
): Description => {
  const names: string[] = [];
  for (const one of blockWith(blocks ?? [], id)) {
    const found = libraryExerciseOf(model, one, localeOf(model));
    if (!found.ok) return found;
    names.push(found.exercise.name);
  }
  return names.length === 0
    ? { ok: false, refusal: REFUSAL_REASON.ExercisesTogether }
    : { ok: true, message: supersetMessage(names) };
};

/** The programs an exercise stands in; it stays there in the archive (requirements 4.9). */
const programsHolding = (model: ReadModel, named: NamedExercise): readonly ProgramWith[] => {
  const key = exerciseKeyOf(named);
  const places = key === null ? [] : model.getPlacesInPrograms(key);
  if (places.length === 0) return [];
  const ids = [...new Set(places.map(({ programWorkoutId }) => programWorkoutId))];
  const workouts = model.rows(TABLE_NAME.ProgramWorkouts, ids);
  return programsWith(places, workouts, model.rows(TABLE_NAME.Programs));
};

const M = MESSAGE_KEY;
const K = COMMAND_KIND;

/**
 * describeCommand row per kind whose gesture has an «Отменить»: its toast is the one shown. Some have none,
 * and the gesture gives the text: of ArchiveGroup it says how many exercises the library lists in the group
 * (groupArchivedMessage), ReplaceWorkoutExercise and ReplaceProgramExercise may name one the same gesture creates
 * (replacedMessage), and SaveExercise, SaveCatalogExercise and ChangeWorkoutSides say what they did whether they have
 * an «Отменить» or not.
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
    if (!found.ok) return found;
    const message = exerciseArchivedMessage(found.exercise.name, programsHolding(model, payload));
    return { ok: true, message };
  },
  [K.UnarchiveExercise]: ({ payload }, model) => {
    const found = libraryExerciseOf(model, payload, localeOf(model));
    if (!found.ok) return found;
    const list = listAfterReturn(found.list);
    const group = list === WITHOUT_GROUP_LIST ? { key: M.GroupNotChosen } : groupName(list);
    const returned = { key: M.ToastReturned, params: { name: found.exercise.name } };
    return say(M.ToastExerciseReturned, { returned, group });
  },
  [K.TakeReadyProgram]: ({ payload: { name } }) => say(M.ToastProgramTaken, { name }),
  [K.ActivateProgram]: ({ payload: { id } }, model) => {
    const found = knownProgram(model, id);
    return found.ok ? say(M.ToastProgramActive, { name: found.program.name }) : found;
  },
  [K.ArchiveProgram]: ({ payload: { id } }, model) => {
    const found = knownProgram(model, id);
    if (!found.ok) return found;
    const { program, programs } = found;
    const next = activeOnceGone(programs, program)?.inItsPlace ?? null;
    return { ok: true, message: programArchivedMessage(program.name, next?.name ?? null) };
  },
  [K.UnarchiveProgram]: ({ payload: { id } }, model) => {
    const found = knownProgram(model, id);
    return found.ok ? say(M.ToastReturned, { name: found.program.name }) : found;
  },
  [K.DeleteProgram]: ({ payload: { id } }, model) => {
    const found = knownProgram(model, id);
    return found.ok ? say(M.ToastDeleted, { name: found.program.name }) : found;
  },
  [K.MakeProgramWorkoutNext]: ({ payload: { id } }, model) => {
    const found = knownProgramWorkout(model, id);
    return found.ok ? say(M.ToastProgramWorkoutNext, { name: found.workout.name }) : found;
  },
  [K.DeleteProgramWorkout]: ({ payload: { id } }, model) => {
    const found = knownProgramWorkout(model, id);
    return found.ok ? say(M.ToastDeleted, { name: found.workout.name }) : found;
  },
  [K.FinishWorkout]: ({ payload: { id, lineup } }, model) => {
    const workout = lineup === null ? null : model.getWorkout(id);
    return workout !== null && changesProgram(model, workout)
      ? say(M.ToastWorkoutSavedInProgram, { saved: { key: M.ToastWorkoutSaved } })
      : say(M.ToastWorkoutSaved);
  },
  [K.CancelWorkout]: () => say(M.ToastWorkoutCancelled),
  [K.DeleteWorkout]: () => say(M.ToastWorkoutDeleted),
  [K.DeletePastSet]: ({ payload: { id } }, model) => {
    const found = donePastSetOf(model, id);
    if (!found.ok) return found;
    return goesWithPastSet(model, found) === GOES_WITH_SET.Workout
      ? say(M.ToastWorkoutDeleted)
      : say(M.ToastSetDeleted);
  },
  [K.RemoveWorkoutExercise]: ({ payload: { id } }, model) => {
    const card = model.getWorkoutExercise(id);
    if (card === null) return { ok: false, refusal: REFUSAL_REASON.WorkoutCardNotFound };
    const found = libraryExerciseOf(model, card, localeOf(model));
    if (!found.ok) return found;
    const sets = model.getWorkoutSets([id]);
    const isWarmUpDone = hasDoneSet(warmUpsOf(sets));
    const message = removedMessage(found.exercise.name, doneCount(sets), isWarmUpDone);
    return { ok: true, message };
  },
  [K.RaiseWorkoutWeights]: ({ payload: { id } }, model) => {
    const card = model.getWorkoutExercise(id);
    if (card === null) return { ok: false, refusal: REFUSAL_REASON.WorkoutCardNotFound };
    const found = libraryExerciseOf(model, card, localeOf(model));
    if (!found.ok) return found;
    const message = weightRaisedMessage(found.exercise.name, stepInUse(card), card.weightUnit);
    return { ok: true, message };
  },
  [K.JoinSuperset]: ({ payload: { id, withId } }, model) => {
    const card = model.getWorkoutExercise(id);
    const blocks = card === null ? [] : standingBlocks(model, card.workoutId);
    return supersetMade(model, joinedBlocks(blocks, id, withId)?.blocks, id);
  },
  [K.RemoveProgramExercise]: ({ payload: { id } }, model) => {
    const found = knownProgramExercise(model, id);
    if (!found.ok) return found;
    const known = libraryExerciseOf(model, found.row, localeOf(model));
    return known.ok ? { ok: true, message: removedMessage(known.exercise.name, 0, false) } : known;
  },
  [K.JoinProgramSuperset]: ({ payload: { id, withId } }, model) => {
    const found = knownProgramExercise(model, id);
    return found.ok
      ? supersetMade(model, joinedBlocks(found.blocks, id, withId)?.blocks, id)
      : found;
  },
  [K.DeleteWorkoutSet]: () => say(M.ToastSetDeleted),
  [K.UnarchiveGroup]: ({ payload }, model) => {
    const group = groupOf(knownGroups(model), payload);
    return group === null
      ? { ok: false, refusal: REFUSAL_REASON.GroupNotFound }
      : say(M.ToastGroupReturned, { name: groupName(group) });
  },
};
