import { TABLE_NAME } from '../../model/row-change-tables';
import { isCardOfOwn } from '../../workout/entry';
import { restoreExercisePayloadOf } from '../payloads/delete-exercise';
import { REFUSAL_REASON } from '../refusal';
import { COMMAND_KIND } from '../vocabulary';
import type { Applier } from './apply-result';
import { cardsRemoved, cardsRestored } from './card-changes';
import { openOwnExerciseOf } from './library-exercise-of';
import { placesRemoved, placesRestored } from './program-exercises';
import { applied, deleteRow, insertRow, refuse } from './row-change-builders';
import { setChanges } from './set-changes';
import { timersOfSets, timersRemoved, timersRestored } from './timer-changes';

/**
 * «Удалить упражнение» (requirements 4.7): the user's own exercise with every set of it, with its cards in the
 * running workout and with its places in the programs. One that has a finished workout is archived instead.
 */
export const applyDeleteExercise: Applier<typeof COMMAND_KIND.DeleteExercise> = (
  model,
  command,
) => {
  const { id } = command.payload;
  const found = openOwnExerciseOf(model, id);
  if (!found.ok) return found;
  if (model.countFinishedWorkouts(id) > 0) return refuse(REFUSAL_REASON.ExerciseHasHistory);
  const sets = model.getExerciseSets(id);
  const running = model.getRunningWorkout();
  const { changes, removed, supersets } =
    running === null
      ? { changes: [], removed: [], supersets: [] }
      : cardsRemoved(model, running.id, isCardOfOwn(id));
  const inPrograms = placesRemoved(model, id);
  const timers = timersOfSets(
    model,
    removed.flatMap((card) => card.sets),
  );
  return applied(
    [
      ...timersRemoved(timers),
      ...changes,
      ...inPrograms.changes,
      ...sets.map((set) => deleteRow(TABLE_NAME.ExerciseSets, set.id)),
      deleteRow(TABLE_NAME.Exercises, id),
    ],
    {
      kind: COMMAND_KIND.RestoreExercise,
      payload: restoreExercisePayloadOf(
        found.own,
        sets,
        {
          cards: removed,
          places: inPrograms.places,
          supersets: [...supersets, ...inPrograms.supersets],
        },
        timers,
      ),
    },
  );
};

/** The «Отменить» of a delete: the rows as they were, whether a form could save them or not. */
export const applyRestoreExercise: Applier<typeof COMMAND_KIND.RestoreExercise> = (
  model,
  command,
) => {
  const { sets, cards, places, supersets, timer, endedRest, ...exercise } = command.payload;
  if (model.getExercise(exercise.id) !== null) return refuse(REFUSAL_REASON.ExerciseExists);
  const running = model.getRunningWorkout();
  if (cards.some(({ workoutId }) => workoutId !== running?.id)) {
    return refuse(REFUSAL_REASON.WorkoutNotFound);
  }
  return applied([
    insertRow(TABLE_NAME.Exercises, exercise),
    ...setChanges(TABLE_NAME.ExerciseSets, { exerciseId: exercise.id }, { sets, stored: [] }),
    ...(running === null ? [] : cardsRestored(model, running.id, { removed: cards, supersets })),
    ...placesRestored(model, { places, supersets }),
    ...timersRestored(
      model,
      { timer, endedRest },
      cards.flatMap((card) => card.sets),
    ),
  ]);
};
