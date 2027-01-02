import { setToRepeat } from '../../exercise/set-editor';
import { TABLE_NAME } from '../../model/row-change-tables';
import { DONE_SOMETIME, type WorkoutSet } from '../../model/workout';
import { DONE_SET, isDone } from '../../workout/card-sets';
import { workingSetsOf } from '../../workout/set-kinds';
import { storedCardOf } from '../payloads/workout';
import { REFUSAL_REASON } from '../refusal';
import { COMMAND_KIND } from '../vocabulary';
import type { Applier } from './apply-result';
import { cardsRemoved, cardsRestored } from './card-changes';
import {
  cardOfNewSet,
  refusedIfFull,
  setBack,
  setEdited,
  setGone,
  setLike,
  setsToJoin,
} from './card-set-changes';
import {
  appliedInPast,
  donePastSetOf,
  GOES_WITH_SET,
  goesWithPastSet,
  pastCardOf,
  pastWorkoutOf,
} from './past-of';
import { deleteRow, refuse } from './row-change-builders';
import { hasOwnExercises, workoutDeleted } from './whole-workout';

// A past workout is corrected (requirements 7.1 «Поправить прошлую тренировку»; decisions/commands.md, "A past workout is
// corrected by commands of its own").

/** The numbers of one done set, and of no other; when it was done stays. */
export const applyEditPastSet: Applier<typeof COMMAND_KIND.EditPastSet> = (model, command) => {
  const { id, ...changed } = command.payload;
  const found = donePastSetOf(model, id);
  if (!found.ok) return found;
  const edited = setEdited(found, changed);
  return edited.ok ? appliedInPast(edited.changes) : edited;
};

/**
 * Where one more done set stands among the working `sets`, and the one that was not done whose place it takes: the first
 * of those after the last done one, or, when none is there, the last of those before it. Null: there was none.
 */
const placeOfDone = (
  sets: readonly WorkoutSet[],
): { readonly position: number; readonly instead: WorkoutSet | null } => {
  const next = sets.map(isDone).lastIndexOf(true) + 1;
  const after = sets[next];
  if (after !== undefined) return { position: next, instead: after };
  const instead = sets.filter((set) => !isDone(set)).at(-1) ?? null;
  return { position: instead === null ? sets.length : sets.length - 1, instead };
};

/** «+ Подход»: one more done working set, nobody knows when, with the numbers of the last done one. */
export const applyAddPastSet: Applier<typeof COMMAND_KIND.AddPastSet> = (model, command) => {
  const { id } = command.payload;
  const found = cardOfNewSet(model, command.payload, pastCardOf);
  if (!found.ok) return found;
  // The warm-ups stand first, so it is one of them only while no working set is done.
  const last = setToRepeat(found.sets.filter(isDone));
  if (last === undefined) return refuse(REFUSAL_REASON.WorkoutSetNotFound);
  const { position, instead } = placeOfDone(workingSetsOf(found.sets));
  const left = found.sets.filter((set) => set !== instead);
  const full = refusedIfFull(left, { isWarmUp: false });
  if (full !== null) return full;
  const row = { id, isWarmUp: false, position, ...DONE_SOMETIME };
  return appliedInPast([
    ...(instead === null ? [] : [deleteRow(TABLE_NAME.WorkoutSets, instead.id)]),
    ...setBack(left, setLike(found.card, last, row)),
  ]);
};

/**
 * «Удалить» at a done set, the only one too. The last done one takes its exercise along with the sets that were not done,
 * and the last exercise the workout (goesWithPastSet); the others close up.
 */
export const applyDeletePastSet: Applier<typeof COMMAND_KIND.DeletePastSet> = (model, command) => {
  const found = donePastSetOf(model, command.payload.id);
  if (!found.ok) return found;
  const { set, card } = found;
  const sets = model.getWorkoutSets([card.id]);
  const goes = goesWithPastSet(model, found);
  if (goes === GOES_WITH_SET.Workout) {
    const past = pastWorkoutOf(model, card.workoutId);
    return past.ok ? workoutDeleted(model, past.workout) : past;
  }
  if (goes === GOES_WITH_SET.Nothing) {
    const inverse = { kind: COMMAND_KIND.RestorePastSet, payload: { ...set, isDone: DONE_SET.is } };
    return appliedInPast(setGone(sets, set.id), inverse);
  }
  const { changes, supersets } = cardsRemoved(model, card.workoutId, ({ id }) => id === card.id);
  return appliedInPast(changes, {
    kind: COMMAND_KIND.RestorePastExercise,
    // It was in one superset at most.
    payload: { card: storedCardOf(card, sets), superset: supersets.flat() },
  });
};

/** Its «Отменить»: the set as it was, at its place. */
export const applyRestorePastSet: Applier<typeof COMMAND_KIND.RestorePastSet> = (
  model,
  command,
) => {
  const found = setsToJoin(model, command.payload, pastCardOf);
  return found.ok ? appliedInPast(setBack(found.sets, command.payload)) : found;
};

/** The same of an exercise that went with its last done set: all its sets, at its place and in its superset. */
export const applyRestorePastExercise: Applier<typeof COMMAND_KIND.RestorePastExercise> = (
  model,
  command,
) => {
  const { card, superset } = command.payload;
  const found = pastWorkoutOf(model, card.workoutId);
  if (!found.ok) return found;
  if (model.getWorkoutExercise(card.id) !== null) return refuse(REFUSAL_REASON.WorkoutCardExists);
  if (!hasOwnExercises(model, [card])) return refuse(REFUSAL_REASON.ExerciseNotFound);
  const back = { removed: [card], supersets: [superset] };
  return appliedInPast(cardsRestored(model, card.workoutId, back));
};
