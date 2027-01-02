import type { SettingDefaults } from '../../exercise/exercise-settings';
import type { ExerciseFields } from '../../model/exercise';
import type { NamedExercise } from '../../model/named-exercise';
import { type StartedFrom, STARTED_FROM_NONE } from '../../model/program';
import { TABLE_NAME } from '../../model/row-change-tables';
import {
  OF_NO_PROGRAM,
  type StandingCard,
  type Workout,
  WORKOUT_STATE,
  type WorkoutExercise,
} from '../../model/workout';
import type { PayloadOf } from '../command';
import { exerciseInProgram } from '../../program/program-exercise';
import { REFUSAL_REASON, type RefusalReason } from '../refusal';
import type { COMMAND_KIND } from '../vocabulary';
import type { Applier, Found } from './apply-result';
import { standingIn } from './cards-of-workout';
import { openProgramWorkout } from './known-programs';
import { libraryFieldsOf } from './library-exercise-of';
import { newCardRows } from './new-card-of';
import { partialOrder } from './partial-order';
import { pastWorkoutOf } from './past-of';
import type { ReadModel } from './read-model';
import type { RowChange } from './row-change';
import { applied, insertRow, refuse } from './row-change-builders';

// How a workout begins (requirements 3.2, 5.1, 6.2): empty, as a workout of a program, or as one of the history. One runs
// at a time; the table's unique index says the same.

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

type StartCard = Omit<PayloadOf<typeof COMMAND_KIND.RepeatWorkout>['cards'][number], 'pastCardId'>;
/** An exercise where the new workout is begun from: in a program, or in a past workout. */
type StandsThere = NamedExercise & Pick<StandingCard, 'id' | 'position' | 'isWithPrevious'>;
type From<R extends StandsThere> = {
  /** All that stand there. */
  readonly rows: readonly R[];
  /** The card the gesture made for each, and the id of the one it is for. */
  readonly given: readonly (StartCard & { readonly forId: string })[];
  readonly notThere: RefusalReason;
  /** What the card says of the program, and the exercise as it is there, by what the library has of it. */
  readonly of: (
    row: R,
    fields: ExerciseFields,
    defaults: SettingDefaults,
  ) => {
    readonly ofProgram: Pick<WorkoutExercise, keyof typeof OF_NO_PROGRAM>;
    readonly exercise: ExerciseFields;
  };
};

/** A card for each of the rows and for no other, at its place and in its superset. */
const cardsFrom = <R extends StandsThere>(
  model: ReadModel,
  workoutId: string,
  { rows, given, notThere, of }: From<R>,
): Found<{ readonly changes: readonly RowChange[] }> => {
  const cards = new Map(given.map((card) => [card.forId, card]));
  if (rows.filter(({ id }) => cards.has(id)).length < cards.size) return refuse(notThere);
  const named = given.map(({ forId }) => forId);
  const partial = partialOrder(named, rows.length);
  if (partial !== null) return partial;
  const defaults = model.getSettings();
  if (defaults === null) return refuse(REFUSAL_REASON.SettingsNotFound);
  // One of the archive begins too (requirements 4.9).
  const library = libraryFieldsOf(model, rows);
  if (!library.ok) return library;
  const changes: RowChange[] = [];
  for (const row of rows) {
    const { position, isWithPrevious, exerciseSlug, exerciseId } = row;
    const card = cards.get(row.id);
    const fields = library.fieldsOf(row);
    if (card === undefined || fields === null) return refuse(REFUSAL_REASON.ExerciseNotFound);
    const { id, numbersFrom, sets, warmUp } = card;
    const { ofProgram, exercise } = of(row, fields, defaults);
    const next = newCardRows(
      { id, workoutId, exerciseSlug, exerciseId, ...ofProgram, numbersFrom },
      { exercise, defaults, sets, warmUp },
    );
    if (!next.ok) return next;
    changes.push(...next.at({ position, isWithPrevious }).rows);
  }
  return { ok: true, changes };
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
  const found = openProgramWorkout(model, payload.programWorkoutId);
  if (!found.ok) return found;
  const { workout, program } = found;
  const begun = begunWorkout(model, payload, {
    programWorkoutId: workout.id,
    name: workout.name,
    programName: program.name,
  });
  if (!begun.ok) return begun;
  const rows = model.getProgramExercises([workout.id]);
  if (rows.length === 0) return refuse(REFUSAL_REASON.ProgramWorkoutEmpty);
  const cards = cardsFrom(model, payload.id, {
    rows,
    given: payload.cards.map((card) => ({ ...card, forId: card.programExerciseId })),
    notThere: REFUSAL_REASON.ProgramExerciseNotFound,
    of: (row, fields, defaults) => ({
      ofProgram: { ...OF_NO_PROGRAM, programExerciseId: row.id },
      exercise: exerciseInProgram(fields, row, defaults),
    }),
  });
  return cards.ok ? applied([begun.change, ...cards.changes]) : cards;
};

/**
 * «Повторить тренировку»: the name of a past workout and its exercises with their order and supersets, each as the library
 * has it now. It is of no program, whatever that one was, so no round moves at its finish. It has no inverse either.
 */
export const applyRepeatWorkout: Applier<typeof COMMAND_KIND.RepeatWorkout> = (
  model,
  { payload },
) => {
  const past = pastWorkoutOf(model, payload.pastWorkoutId);
  if (!past.ok) return past;
  const { id, name } = past.workout;
  const begun = begunWorkout(model, payload, { ...STARTED_FROM_NONE, name });
  if (!begun.ok) return begun;
  const cards = cardsFrom(model, payload.id, {
    rows: standingIn(model, id),
    given: payload.cards.map((card) => ({ ...card, forId: card.pastCardId })),
    notThere: REFUSAL_REASON.WorkoutCardNotFound,
    of: (_row, exercise) => ({ ofProgram: OF_NO_PROGRAM, exercise }),
  });
  return cards.ok ? applied([begun.change, ...cards.changes]) : cards;
};
