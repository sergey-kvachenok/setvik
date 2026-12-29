import { hasWeight } from '../../exercise/exercise-type';
import { isWithinBounds } from '../../exercise/recorded-form';
import { mayStepBy } from '../../exercise/step-change';
import { STARTED_FROM_NONE } from '../../model/program';
import { TABLE_NAME } from '../../model/row-change-tables';
import { WORKOUT_STATE, type WorkoutSet } from '../../model/workout';
import { runningSetIdOf } from '../../workout/current-timer';
import { setsTaking } from '../../workout/taken-numbers';
import { REFUSAL_REASON } from '../refusal';
import { COMMAND_KIND } from '../vocabulary';
import type { Applier } from './apply-result';
import { changeableCardOf } from './changeable-of';
import { newCardOf } from './new-card-of';
import { placeAtEnd } from './place-changes';
import { applied, deleteRow, insertRow, refuse, upsertRow } from './row-change-builders';

// The running workout and its cards (requirements 5.1, 5.5); its sets: apply-workout-sets.ts,
// a card taken out or replaced: apply-workout-cards.ts. Which of the
// gestures have an inverse: decisions/commands.md, "A workout is written by its gestures".

/** «Пустая тренировка». One workout runs at a time; the table's unique index says the same. */
export const applyStartWorkout: Applier<typeof COMMAND_KIND.StartWorkout> = (model, command) => {
  if (model.getWorkout(command.payload.id) !== null) return refuse(REFUSAL_REASON.WorkoutExists);
  if (model.getRunningWorkout() !== null) return refuse(REFUSAL_REASON.ActiveWorkoutExists);
  const workout = {
    ...command.payload,
    state: WORKOUT_STATE.Running,
    finishedAt: null,
    pausedSec: 0,
    lastActionAt: command.payload.startedAt,
    ...STARTED_FROM_NONE,
  };
  return applied([insertRow(TABLE_NAME.Workouts, workout)]);
};

/**
 * «+ Упражнение»: the exercise as the last card (requirements 5.5). Its inverse is for a gesture that does more
 * with it («+ Из библиотеки» of a superset, 5.6); by itself it is said without an «Отменить».
 */
export const applyAddWorkoutExercise: Applier<typeof COMMAND_KIND.AddWorkoutExercise> = (
  model,
  command,
) => {
  const next = newCardOf(model, command.payload);
  return next.ok
    ? applied(next.at(placeAtEnd(next.cards)).rows, {
        kind: COMMAND_KIND.RemoveWorkoutExercise,
        payload: { id: command.payload.id },
      })
    : next;
};

/**
 * «Как в прошлый раз», «Как в лучший раз» (requirements 3.2): each set that is not done takes the numbers of the
 * set of the same place, read in the units of the card, and there are as many as that time had.
 */
export const applyTakeWorkoutNumbers: Applier<typeof COMMAND_KIND.TakeWorkoutNumbers> = (
  model,
  command,
) => {
  const { id, numbersFrom, sets: given } = command.payload;
  const found = changeableCardOf(model, id);
  if (!found.ok) return found;
  const { card } = found;
  const sets = model.getWorkoutSets([id]);
  const runningId = runningSetIdOf(model.getCurrentTimer());
  if (sets.some((set) => set.id === runningId)) return refuse(REFUSAL_REASON.WorkoutSetRuns);
  if (!given.every((set) => isWithinBounds(card, set))) {
    return refuse(REFUSAL_REASON.ValueNotRecorded);
  }
  const next = setsTaking(card, sets, given);
  const isThere = ({ id: setId }: WorkoutSet) => sets.some((set) => set.id === setId);
  return applied([
    upsertRow(TABLE_NAME.WorkoutExercises, { ...card, numbersFrom }),
    ...sets
      .filter((set) => !next.some((left) => left.id === set.id))
      .map((set) => deleteRow(TABLE_NAME.WorkoutSets, set.id)),
    ...next.map((set) =>
      isThere(set)
        ? upsertRow(TABLE_NAME.WorkoutSets, set)
        : insertRow(TABLE_NAME.WorkoutSets, set),
    ),
  ]);
};

/** «Шаг веса» in a workout (requirements 5.2): of this card only, never of the library. */
export const applyChangeWorkoutWeightStep: Applier<typeof COMMAND_KIND.ChangeWorkoutWeightStep> = (
  model,
  command,
) => {
  const { id, change } = command.payload;
  const found = changeableCardOf(model, id);
  if (!found.ok) return found;
  const { card } = found;
  if (!hasWeight(card) || !mayStepBy(change, card.weightUnit)) {
    return refuse(REFUSAL_REASON.ValueNotRecorded);
  }
  return applied([upsertRow(TABLE_NAME.WorkoutExercises, { ...card, ...change })]);
};
