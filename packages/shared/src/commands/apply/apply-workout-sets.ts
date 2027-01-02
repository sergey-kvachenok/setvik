import { hasTime } from '../../exercise/exercise-type';
import { setToRepeat } from '../../exercise/set-editor';
import { inSidesOf } from '../../exercise/sides';
import { TABLE_NAME } from '../../model/row-change-tables';
import { NOT_DONE, type WorkoutSet } from '../../model/workout';
import {
  canBeDone,
  cardOfSet,
  hasDoneWorkingSet,
  isDone,
  isOnlyWorkingSet,
} from '../../workout/card-sets';
import { warmUpsOf, workingSetsOf } from '../../workout/set-kinds';
import { WARM_UP_OFFER, WARM_UP_SETS, warmUpOffer } from '../../workout/warm-up';
import { REFUSAL_REASON } from '../refusal';
import { COMMAND_KIND } from '../vocabulary';
import type { Applier } from './apply-result';
import { warmUpsSkipped } from './card-changes';
import {
  cardOfNewSet,
  refusedIfFull,
  setBack,
  setEdited,
  setGone,
  setLike,
  setsToJoin,
} from './card-set-changes';
import { changeableCardOf, changeableSetOf, doableSetOf, standingCardOf } from './changeable-of';
import { placeAtEnd } from './place-changes';
import { applied, insertRow, refuse } from './row-change-builders';
import { setDone } from './set-done';
import {
  refusedByOtherCard,
  refusedIfRuns,
  timersOfSets,
  timersRemoved,
  timersRestored,
} from './timer-changes';

// The sets of the running workout (requirements 5.2). Which of the gestures have an inverse:
// decisions/commands.md, "A workout is written by its gestures".

/**
 * The numbers of one set, and of no other. A done one is corrected: it stays done, and when it was, in the kind of
 * repetitions it was recorded with. The time of one that runs is its plan until it ends.
 */
export const applyEditWorkoutSet: Applier<typeof COMMAND_KIND.EditWorkoutSet> = (
  model,
  command,
) => {
  const { id, ...changed } = command.payload;
  const found = changeableSetOf(model, id);
  if (!found.ok) return found;
  const runs = changed.timeSec === undefined ? null : refusedIfRuns(model, id);
  if (runs !== null) return runs;
  const edited = setEdited(found, changed);
  return edited.ok ? applied(edited.changes) : edited;
};

/**
 * «Готово»: the set is done with the numbers it has and the rest before it, and the rest after it begins; the
 * later sets get the numbers they have none of (setsOnDone).
 */
export const applyCompleteWorkoutSet: Applier<typeof COMMAND_KIND.CompleteWorkoutSet> = (
  model,
  command,
) => {
  const { id, doneAt } = command.payload;
  const found = doableSetOf(model, id);
  if (!found.ok) return found;
  const { card, set } = found;
  if (isDone(set)) return refuse(REFUSAL_REASON.WorkoutSetDone);
  if (hasTime(card)) return refuse(REFUSAL_REASON.WorkoutSetTimed);
  if (!canBeDone(card, set)) return refuse(REFUSAL_REASON.WorkoutSetIncomplete);
  return setDone(model, found, { doneAt, goesOn: false });
};

/** «+ Подход»: one more working set at the end, to be done, with the numbers of the last in the sides the card has now. */
export const applyAddWorkoutSet: Applier<typeof COMMAND_KIND.AddWorkoutSet> = (model, command) => {
  const { id } = command.payload;
  const found = cardOfNewSet(model, command.payload, standingCardOf);
  if (!found.ok) return found;
  const full = refusedIfFull(found.sets, { isWarmUp: false });
  if (full !== null) return full;
  const locked = refusedByOtherCard(model, found.card);
  if (locked !== null) return locked;
  const sets = workingSetsOf(found.sets);
  const last = setToRepeat(sets);
  if (last === undefined) return refuse(REFUSAL_REASON.WorkoutSetNotFound);
  const row = { id, isWarmUp: false, position: placeAtEnd(sets), ...NOT_DONE };
  return applied([insertRow(TABLE_NAME.WorkoutSets, setLike(found.card, last, row))]);
};

/** What «+ Разминка» is refused with when the card has no button for it, or an inactive one. */
const NO_WARM_UP = {
  [WARM_UP_OFFER.None]: REFUSAL_REASON.WarmUpNotOffered,
  [WARM_UP_OFFER.NoWeight]: REFUSAL_REASON.WorkoutSetIncomplete,
  [WARM_UP_OFFER.TooLight]: REFUSAL_REASON.WarmUpTooLight,
} as const;

/** «+ Разминка» (requirements «5.2а»): the sets of warmUpOffer, to be done, before the working ones. */
export const applyAddWarmUp: Applier<typeof COMMAND_KIND.AddWarmUp> = (
  model,
  { payload: { id, setIds } },
) => {
  const found = changeableCardOf(model, id);
  if (!found.ok) return found;
  const offer = warmUpOffer(found.card, model.getWorkoutSets([id]));
  if (offer.kind !== WARM_UP_OFFER.Ready) return refuse(NO_WARM_UP[offer.kind]);
  if (model.rows(TABLE_NAME.WorkoutSets, setIds).length > 0) {
    return refuse(REFUSAL_REASON.WorkoutSetExists);
  }
  return applied(
    // There is an id for each of the sets there may be, and there may be fewer.
    setIds.slice(0, offer.sets.length).flatMap((setId, position) => {
      const numbers = offer.sets[position];
      if (numbers === undefined) return [];
      const row = { id: setId, workoutExerciseId: id, isWarmUp: true, position, ...numbers };
      return [insertRow(TABLE_NAME.WorkoutSets, { ...row, ...NOT_DONE })];
    }),
  );
};

/** «Удалить» at a set, done or not, with the rest that follows it; the later ones close up. The only working one
 * stays, and one that runs is stopped first. */
export const applyDeleteWorkoutSet: Applier<typeof COMMAND_KIND.DeleteWorkoutSet> = (
  model,
  command,
) => {
  const { id } = command.payload;
  const found = changeableSetOf(model, id);
  if (!found.ok) return found;
  const runs = refusedIfRuns(model, id);
  if (runs !== null) return runs;
  const sets = model.getWorkoutSets([found.card.id]);
  if (isOnlyWorkingSet(sets, found.set)) return refuse(REFUSAL_REASON.WorkoutSetOnly);
  const timers = timersOfSets(model, [found.set]);
  return applied([...timersRemoved(timers), ...setGone(sets, id)], {
    kind: COMMAND_KIND.RestoreWorkoutSet,
    payload: { ...found.set, ...timers },
  });
};

/**
 * Whether a warm-up that is not done has no place any more: a working set was done, or there are as many as
 * «+ Разминка» puts in, so it was used since.
 */
const isWarmUpOver = (sets: readonly WorkoutSet[]): boolean =>
  hasDoneWorkingSet(sets) || warmUpsOf(sets).length >= WARM_UP_SETS.length;

/**
 * The «Отменить» of a delete: the row as it was, at its place, whichever exercise rests by then; one that is not done in
 * the sides the card has by then. A warm-up that is not
 * done never stands beside a working set that is: it does not come back to one, and goes when that one comes back
 * (requirements «5.2а» «Пропустить»). Nor does it come back beside a whole new warm-up.
 */
export const applyRestoreWorkoutSet: Applier<typeof COMMAND_KIND.RestoreWorkoutSet> = (
  model,
  command,
) => {
  const { timer, endedRest, ...stored } = command.payload;
  const found = setsToJoin(model, stored, standingCardOf);
  if (!found.ok) return found;
  const set = inSidesOf(cardOfSet(found.card, stored), stored);
  const isToDo = !isDone(set);
  if (set.isWarmUp && isToDo && isWarmUpOver(found.sets)) return applied([]);
  const { left, gone } =
    set.isWarmUp || isToDo ? { left: found.sets, gone: [] } : warmUpsSkipped(found.sets);
  return applied([
    ...gone,
    ...setBack(left, set),
    ...timersRestored(model, { timer, endedRest }, [set]),
  ]);
};
