import { NO_PROGRAM_DIFFERENCES, type ProgramExercise } from '../../model/program';
import { TABLE_NAME } from '../../model/row-change-tables';
import type { StandingCard, Workout } from '../../model/workout';
import { type Lineup, lineupOf, type LineupPlace } from '../../program/lineup';
import type { StoredProgramExercise } from '../payloads/program-exercises';
import type { LineupBefore, NewInProgram } from '../payloads/workout';
import { REFUSAL_REASON } from '../refusal';
import type { Found } from './apply-result';
import { type Blocks, rowsAtPlaces } from './block-changes';
import { standingIn } from './cards-of-workout';
import { isForm } from './is-form';
import { openFieldsOf } from './library-exercise-of';
import {
  programExercisesBack,
  programExercisesDeleted,
  programExercisesInserted,
  programExercisesWritten,
  rowOf,
  storedInPrograms,
} from './program-exercises';
import type { ReadModel } from './read-model';
import type { RowChange } from './row-change';
import { refuse } from './row-change-builders';
import { placed } from './set-changes';

// «Записать эти изменения в программу» (requirements 3.2 «Состав в программу», 5.5): the workout of the program that a
// workout was started from takes its exercises, and their «Отменить». What differs only lineupOf says.

type Place = LineupPlace<StandingCard, ProgramExercise>;

type Compared = {
  readonly programWorkoutId: string;
  readonly rows: readonly ProgramExercise[];
  readonly lineup: Lineup<StandingCard, ProgramExercise>;
  readonly fieldsOf: Extract<ReturnType<typeof openFieldsOf>, { ok: true }>['fieldsOf'];
};

/** A running workout against its program as it is now; null: it is of none, or its workout there is gone. */
const comparedOf = (
  model: ReadModel,
  { id, programWorkoutId }: Workout,
): Found<{ readonly compared: Compared | null }> => {
  const isThere =
    programWorkoutId !== null &&
    model.rows(TABLE_NAME.ProgramWorkouts, [programWorkoutId]).length > 0;
  if (!isThere) return { ok: true, compared: null };
  const cards = standingIn(model, id);
  const rows = model.getProgramExercises([programWorkoutId]);
  const library = openFieldsOf(model, cards);
  if (!library.ok) return library;
  const { fieldsOf, isOpen } = library;
  const lineup = lineupOf(cards, rows, isOpen);
  return { ok: true, compared: { programWorkoutId, rows, lineup, fieldsOf } };
};

/** Whether a finish that is asked to write the exercises to the program changes it. */
export const changesProgram = (model: ReadModel, workout: Workout): boolean => {
  const found = comparedOf(model, workout);
  return found.ok && (found.compared?.lineup.changes.length ?? 0) > 0;
};

type Written = { readonly changes: readonly RowChange[]; readonly before: LineupBefore };
const NOTHING_WRITTEN: Written = { changes: [], before: null };

/** The rows of the exercises that are new to the program, by their cards; their places come with rowsAtPlaces. */
const newRowsOf = (
  model: ReadModel,
  { programWorkoutId, lineup, fieldsOf }: Compared,
  given: NewInProgram,
): Found<{ readonly rows: ReadonlyMap<string, StoredProgramExercise> }> => {
  const cards = lineup.blocks.flat().flatMap((place) => (place.isNew ? [place.card] : []));
  const rows = new Map<string, StoredProgramExercise>();
  for (const { id: cardId, exerciseSlug, exerciseId, position, isWithPrevious } of cards) {
    const own = given.find((one) => one.cardId === cardId);
    const fields = fieldsOf({ exerciseSlug, exerciseId });
    // Only a gesture that saw other exercises than there are leaves one out.
    if (own === undefined || fields === null || !isForm(fields, own)) {
      return refuse(REFUSAL_REASON.InvalidPayload);
    }
    rows.set(cardId, {
      id: own.id,
      programWorkoutId,
      exerciseSlug,
      exerciseId,
      position,
      isWithPrevious,
      ...NO_PROGRAM_DIFFERENCES,
      sets: [...placed(own.sets)],
    });
  }
  const ids = [...rows.values()].map(({ id }) => id);
  const isTaken = ids.length > 0 && model.rows(TABLE_NAME.ProgramExercises, ids).length > 0;
  return isTaken ? refuse(REFUSAL_REASON.ProgramExerciseExists) : { ok: true, rows };
};

/**
 * What a finish writes to the program: `given` is what the gesture gives of the exercises (FinishWorkout), null when the
 * user did not ask for it. An exercise that stays keeps its row and all that differs there, and nothing is written of
 * one that stands where it stood. Without a difference the program is not touched.
 */
export const lineupAfter = (
  model: ReadModel,
  workout: Workout,
  given: NewInProgram | null,
): Found<Written> => {
  if (given === null) return { ok: true, ...NOTHING_WRITTEN };
  const found = comparedOf(model, workout);
  if (!found.ok) return found;
  const { compared } = found;
  if (compared === null || compared.lineup.changes.length === 0) {
    return { ok: true, ...NOTHING_WRITTEN };
  }
  const entering = newRowsOf(model, compared, given);
  if (!entering.ok) return entering;
  const { programWorkoutId, rows, lineup } = compared;
  const stored = storedInPrograms(model, rows);
  const rowAt = (place: Place): StoredProgramExercise | undefined =>
    place.isNew ? entering.rows.get(place.card.id) : stored.find(({ id }) => id === place.row.id);
  const blocks: Blocks<StoredProgramExercise> = lineup.blocks.map((block) =>
    block.flatMap((place) => rowAt(place) ?? []),
  );
  const next = rowsAtPlaces(blocks);
  const isStored = ({ id }: ProgramExercise) => rows.some((row) => row.id === id);
  return {
    ok: true,
    changes: [
      ...programExercisesDeleted(stored.filter(({ id }) => !next.some((row) => row.id === id))),
      // A row that stands where it stood is the same object.
      ...programExercisesWritten(
        next.filter((row) => isStored(row) && !stored.includes(row)).map(rowOf),
      ),
      ...programExercisesInserted(next.filter((row) => !isStored(row))),
    ],
    before: { programWorkoutId, exercises: [...stored] },
  };
};

/**
 * The exercises of the workout of the program as they were before the finish, whatever was made of them since. A workout
 * that was deleted by now has none to get back.
 */
export const lineupBefore = (model: ReadModel, before: LineupBefore): readonly RowChange[] => {
  if (before === null) return [];
  const { programWorkoutId, exercises } = before;
  if (model.rows(TABLE_NAME.ProgramWorkouts, [programWorkoutId]).length === 0) return [];
  const now = storedInPrograms(model, model.getProgramExercises([programWorkoutId]));
  // The changes of a row are merged before they are written, so one that goes and comes back is written over.
  return [...programExercisesDeleted(now), ...programExercisesBack(model, exercises)];
};
