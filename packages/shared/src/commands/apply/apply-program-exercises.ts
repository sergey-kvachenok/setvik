import { TABLE_NAME } from '../../model/row-change-tables';
import { NO_PROGRAM_DIFFERENCES } from '../../model/program';
import { REFUSAL_REASON } from '../refusal';
import { COMMAND_KIND } from '../vocabulary';
import type { Applier } from './apply-result';
import { rowsInBlocks, supersetIdsOf, withCardBack, withoutCards } from './block-changes';
import { isForm } from './is-form';
import { knownProgramWorkout, openProgramWorkout } from './known-programs';
import { libraryExerciseOf, openExerciseOf } from './library-exercise-of';
import { rowsJoined, rowsLeft, rowsOrdered, rowsUnjoined } from './list-gestures';
import { placeAtEnd } from './place-changes';
import {
  knownProgramExercise,
  openProgramExercise,
  programBlocks,
  programExercisesDeleted,
  programExercisesInserted,
  programExercisesWritten,
  rowOf,
  storedInPrograms,
  storedProgramExercise,
} from './program-exercises';
import { applied, refuse } from './row-change-builders';
import { placed } from './set-changes';

// The exercises of a workout of a program (requirements 6.2): each names one of the library, its place and what differs
// there, which goes and comes back with it (apply-program-differences.ts writes it). The gestures are those of the
// running workout (list-gestures.ts), and nothing in a workout changes with them.

/** «+ Упражнение»: the last one. Its inverse is for «+ Из библиотеки» of a superset, as in a workout. */
export const applyAddProgramExercise: Applier<typeof COMMAND_KIND.AddProgramExercise> = (
  model,
  { payload },
) => {
  const workout = openProgramWorkout(model, payload.programWorkoutId);
  if (!workout.ok) return workout;
  if (model.rows(TABLE_NAME.ProgramExercises, [payload.id]).length > 0) {
    return refuse(REFUSAL_REASON.ProgramExerciseExists);
  }
  const found = openExerciseOf(model, payload);
  if (!found.ok) return found;
  const position = placeAtEnd(model.getProgramExercises([payload.programWorkoutId]));
  const row = { ...payload, position, isWithPrevious: false, ...NO_PROGRAM_DIFFERENCES, sets: [] };
  return applied(programExercisesInserted([row]), {
    kind: COMMAND_KIND.RemoveProgramExercise,
    payload: { id: payload.id },
  });
};

/** «Убрать из тренировки». */
export const applyRemoveProgramExercise: Applier<typeof COMMAND_KIND.RemoveProgramExercise> = (
  model,
  { payload },
) => {
  const found = storedProgramExercise(model, payload.id);
  if (!found.ok) return found;
  const { exercise, blocks } = found;
  const others = withoutCards(blocks, ({ id }) => id === exercise.id);
  return applied(
    [...programExercisesDeleted([exercise]), ...programExercisesWritten(rowsInBlocks(others))],
    {
      kind: COMMAND_KIND.RestoreProgramExercise,
      payload: {
        exercise,
        replacedById: null,
        superset: [...supersetIdsOf(blocks, exercise.id)],
      },
    },
  );
};

/**
 * «Заменить упражнение»: the new one takes the place and the superset of the old one, and the sets the gesture says.
 * What else the old one had of its own goes with it.
 */
export const applyReplaceProgramExercise: Applier<typeof COMMAND_KIND.ReplaceProgramExercise> = (
  model,
  { payload },
) => {
  const { replacedId, sets, ...entering } = payload;
  const found = storedProgramExercise(model, replacedId);
  if (!found.ok) return found;
  if (model.rows(TABLE_NAME.ProgramExercises, [entering.id]).length > 0) {
    return refuse(REFUSAL_REASON.ProgramExerciseExists);
  }
  const next = openExerciseOf(model, entering);
  if (!next.ok) return next;
  if (!isForm(next.exercise, payload)) return refuse(REFUSAL_REASON.InvalidPayload);
  const { exercise, blocks } = found;
  const { programWorkoutId, position, isWithPrevious } = exercise;
  const place = { programWorkoutId, position, isWithPrevious };
  return applied(
    [
      ...programExercisesDeleted([exercise]),
      ...programExercisesInserted([
        { ...entering, ...place, ...NO_PROGRAM_DIFFERENCES, sets: [...placed(sets)] },
      ]),
    ],
    {
      kind: COMMAND_KIND.RestoreProgramExercise,
      payload: {
        exercise,
        replacedById: entering.id,
        superset: [...supersetIdsOf(blocks, exercise.id)],
      },
    },
  );
};

/** The «Отменить» of both: the exercise at its place and in its superset, and the one instead of it gone. */
export const applyRestoreProgramExercise: Applier<typeof COMMAND_KIND.RestoreProgramExercise> = (
  model,
  { payload },
) => {
  const { exercise, replacedById, superset } = payload;
  const workout = knownProgramWorkout(model, exercise.programWorkoutId);
  if (!workout.ok) return workout;
  // One of the archive comes back as it stood; of a deleted one there is nothing to come back to.
  const known = libraryExerciseOf(model, exercise);
  if (!known.ok) return known;
  const blocks = programBlocks(model, exercise.programWorkoutId);
  const rows = blocks.flat();
  if (rows.some(({ id }) => id === exercise.id)) {
    return refuse(REFUSAL_REASON.ProgramExerciseExists);
  }
  const leaving = rows.filter(({ id }) => id === replacedById);
  if (replacedById !== null && leaving.length === 0) {
    return refuse(REFUSAL_REASON.ProgramExerciseNotFound);
  }
  const others = withoutCards(blocks, ({ id }) => id === replacedById);
  return applied([
    ...programExercisesDeleted(storedInPrograms(model, leaving)),
    ...programExercisesInserted([exercise]),
    ...programExercisesWritten(rowsInBlocks(withCardBack(others, rowOf(exercise), superset))),
  ]);
};

/** The exercises in a new order, one command per completed drag. The requirements give it no «Отменить». */
export const applyOrderProgramExercises: Applier<typeof COMMAND_KIND.OrderProgramExercises> = (
  model,
  { payload: { programWorkoutId, order } },
) => {
  const workout = openProgramWorkout(model, programWorkoutId);
  if (!workout.ok) return workout;
  const rows = model.getProgramExercises([programWorkoutId]);
  const ordered = rowsOrdered(rows, order, REFUSAL_REASON.ProgramExerciseNotFound);
  return ordered.ok ? applied(programExercisesWritten(ordered.moved)) : ordered;
};

/** «Суперсет с…», and one exercise dragged onto another of the same workout. */
export const applyJoinProgramSuperset: Applier<typeof COMMAND_KIND.JoinProgramSuperset> = (
  model,
  { payload: { id, withId } },
) => {
  const found = openProgramExercise(model, id);
  if (!found.ok) return found;
  if (!found.blocks.flat().some((row) => row.id === withId)) {
    return refuse(REFUSAL_REASON.ProgramExerciseNotFound);
  }
  const joined = rowsJoined(found.blocks, id, withId);
  return joined.ok
    ? applied(programExercisesWritten(joined.moved), {
        kind: COMMAND_KIND.UndoJoinProgramSuperset,
        payload: joined.undo,
      })
    : joined;
};

/** The «Отменить» of that. */
export const applyUndoJoinProgramSuperset: Applier<typeof COMMAND_KIND.UndoJoinProgramSuperset> = (
  model,
  { payload },
) => {
  const found = knownProgramExercise(model, payload.id);
  return found.ok
    ? applied(programExercisesWritten(rowsUnjoined(found.blocks, found.row, payload)))
    : found;
};

/** «Убрать из суперсета». The requirements give it no «Отменить», so it has no inverse. */
export const applyLeaveProgramSuperset: Applier<typeof COMMAND_KIND.LeaveProgramSuperset> = (
  model,
  { payload },
) => {
  const found = openProgramExercise(model, payload.id);
  if (!found.ok) return found;
  const left = rowsLeft(found.blocks, found.row);
  return left.ok ? applied(programExercisesWritten(left.moved)) : left;
};
