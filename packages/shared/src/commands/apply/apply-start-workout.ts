import { type StartedFrom, STARTED_FROM_NONE } from '../../model/program';
import { TABLE_NAME } from '../../model/row-change-tables';
import { OF_NO_PROGRAM, type Workout, WORKOUT_STATE } from '../../model/workout';
import type { PayloadOf } from '../command';
import { exerciseInProgram } from '../../program/program-exercise';
import { REFUSAL_REASON } from '../refusal';
import type { COMMAND_KIND } from '../vocabulary';
import type { Applier, Found } from './apply-result';
import { knownProgram, knownProgramWorkout } from './known-programs';
import { libraryFieldsOf } from './library-exercise-of';
import { newCardRows } from './new-card-of';
import { partialOrder } from './partial-order';
import type { ReadModel } from './read-model';
import type { RowChange } from './row-change';
import { applied, insertRow, refuse } from './row-change-builders';

// How a workout begins (requirements 5.1, 6.2): empty, or as a workout of a program. One runs at a time; the
// table's unique index says the same.

type Begun = PayloadOf<typeof COMMAND_KIND.StartWorkout>;

/** The row of a new running workout; refused while another one runs. */
const begunWorkout = (
  model: ReadModel,
  { id, startedAt, localDay }: Begun,
  startedFrom: StartedFrom,
): Found<{ readonly change: RowChange }> => {
  if (model.getWorkout(id) !== null) return refuse(REFUSAL_REASON.WorkoutExists);
  if (model.getRunningWorkout() !== null) return refuse(REFUSAL_REASON.ActiveWorkoutExists);
  const workout: Workout = {
    id,
    startedAt,
    localDay,
    state: WORKOUT_STATE.Running,
    finishedAt: null,
    pausedSec: 0,
    lastActionAt: startedAt,
    ...startedFrom,
  };
  return { ok: true, change: insertRow(TABLE_NAME.Workouts, workout) };
};

/** «Пустая тренировка». */
export const applyStartWorkout: Applier<typeof COMMAND_KIND.StartWorkout> = (
  model,
  { payload },
) => {
  const begun = begunWorkout(model, payload, STARTED_FROM_NONE);
  return begun.ok ? applied([begun.change]) : begun;
};

/** The cards of the exercises of a workout of a program, each at its place and in its superset. */
const programCards = (
  model: ReadModel,
  { id: workoutId, programWorkoutId, cards }: PayloadOf<typeof COMMAND_KIND.StartProgramWorkout>,
): Found<{ readonly rows: readonly RowChange[] }> => {
  const exercises = model.getProgramExercises([programWorkoutId]);
  if (exercises.length === 0) return refuse(REFUSAL_REASON.ProgramWorkoutEmpty);
  const given = new Map(cards.map((card) => [card.programExerciseId, card]));
  if (exercises.filter(({ id }) => given.has(id)).length < given.size) {
    return refuse(REFUSAL_REASON.ProgramExerciseNotFound);
  }
  const named = cards.map(({ programExerciseId }) => programExerciseId);
  const partial = partialOrder(named, exercises.length);
  if (partial !== null) return partial;
  const defaults = model.getSettings();
  if (defaults === null) return refuse(REFUSAL_REASON.SettingsNotFound);
  // One of the archive begins too (requirements 4.9).
  const library = libraryFieldsOf(model, exercises);
  if (!library.ok) return library;
  const rows: RowChange[] = [];
  for (const row of exercises) {
    const { position, isWithPrevious, exerciseSlug, exerciseId } = row;
    const card = given.get(row.id);
    const fields = library.fieldsOf(row);
    if (card === undefined || fields === null) return refuse(REFUSAL_REASON.ExerciseNotFound);
    const next = newCardRows(
      {
        id: card.id,
        workoutId,
        exerciseSlug,
        exerciseId,
        ...OF_NO_PROGRAM,
        programExerciseId: row.id,
        numbersFrom: card.numbersFrom,
      },
      {
        exercise: exerciseInProgram(fields, row, defaults),
        defaults,
        sets: card.sets,
        warmUp: card.warmUp,
      },
    );
    if (!next.ok) return next;
    rows.push(...next.at({ position, isWithPrevious }).rows);
  }
  return { ok: true, rows };
};

/**
 * «Начать эту тренировку»: the exercises of a workout of a program with its order and supersets, in as many
 * statements whatever their number. It keeps what it was started from, each card too, and nothing of the program follows it
 * afterwards. It destroys nothing, so it has no inverse.
 */
export const applyStartProgramWorkout: Applier<typeof COMMAND_KIND.StartProgramWorkout> = (
  model,
  { payload },
) => {
  const found = knownProgramWorkout(model, payload.programWorkoutId);
  if (!found.ok) return found;
  const { workout } = found;
  const of = knownProgram(model, workout.programId);
  if (!of.ok) return of;
  const begun = begunWorkout(model, payload, {
    programWorkoutId: workout.id,
    programWorkoutName: workout.name,
    programName: of.program.name,
  });
  if (!begun.ok) return begun;
  const cards = programCards(model, payload);
  return cards.ok ? applied([begun.change, ...cards.rows]) : cards;
};
