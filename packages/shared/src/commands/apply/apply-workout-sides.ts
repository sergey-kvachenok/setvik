import { chosenSides, sidesOf } from '../../exercise/exercise-settings';
import { hasSides } from '../../exercise/exercise-type';
import { inSidesOf, repsTogether } from '../../exercise/sides';
import type { ExerciseSettings } from '../../model/exercise';
import { SIDES } from '../../model/exercise-constants';
import { NO_CATALOG_EDITS } from '../../model/exercise-edits';
import type { NamedExercise } from '../../model/named-exercise';
import { TABLE_NAME } from '../../model/row-change-tables';
import type { WorkoutSet } from '../../model/workout';
import { isDone } from '../../workout/card-sets';
import type { PayloadOf } from '../command';
import { storedSetsOf } from '../payloads/stored-sets';
import { REFUSAL_REASON } from '../refusal';
import { COMMAND_KIND } from '../vocabulary';
import { editsWritten } from './apply-catalog-edits';
import type { Applier } from './apply-result';
import { standingCardOf } from './changeable-of';
import { type KnownExercise, libraryExerciseOf } from './library-exercise-of';
import type { ReadModel } from './read-model';
import type { RowChange } from './row-change';
import { applied, refuse, upsertRow } from './row-change-builders';

// «Стороны» in «⋯» of the running workout (requirements 5.5, «5.2б»): the card with its sets that are not done, and the
// exercise in the library. A done set keeps what was recorded, whatever is switched. It waits for no timer.

type Undo = PayloadOf<typeof COMMAND_KIND.UndoChangeWorkoutSides>;

/** What the user's row of the exercise says of the sides. */
const storedSides = ({ own, edits }: KnownExercise): ExerciseSettings['sides'] =>
  (own ?? edits)?.sides ?? null;

/** The library with `sides` in the user's row of the exercise, and nothing else of it changed. */
const sidesWritten = (
  model: ReadModel,
  { exerciseSlug }: NamedExercise,
  { own, edits }: KnownExercise,
  { sides, editsId }: NonNullable<Undo['library']>,
): readonly RowChange[] => {
  if (own !== null) return [upsertRow(TABLE_NAME.Exercises, { ...own, sides })];
  if (exerciseSlug === null) return [];
  const row = edits ?? { id: editsId, exerciseSlug, ...NO_CATALOG_EDITS };
  const sets = edits === null ? [] : model.getExerciseEditSets(edits.id);
  return editsWritten(model, { ...row, sides, sets: storedSetsOf(sets) });
};

/** What the switch and its «Отменить» change of a card, a warm-up too. */
const setsToDo = (model: ReadModel, cardId: string): readonly WorkoutSet[] =>
  model.getWorkoutSets([cardId]).filter((set) => !isDone(set));

/**
 * The switch: every set of this card that is not done, at once. The library takes it for the next workouts, in the archive
 * too, unless it says so already or its exercise has no sides any more. «Вместе» leaves the weaker side, so it alone has an
 * inverse.
 */
export const applyChangeWorkoutSides: Applier<typeof COMMAND_KIND.ChangeWorkoutSides> = (
  model,
  { payload: { id, sides, editsId } },
) => {
  const found = standingCardOf(model, id);
  if (!found.ok) return found;
  if (!hasSides(found.card)) return refuse(REFUSAL_REASON.ValueNotRecorded);
  if (found.card.sides === sides) return applied([]);
  const known = libraryExerciseOf(model, found.card);
  if (!known.ok) return known;
  const card = { ...found.card, sides };
  const sets = setsToDo(model, id);
  const isRemembered = !hasSides(known.exercise) || sidesOf(known.exercise) === sides;
  const chosen = { sides: chosenSides(known.catalog, sides), editsId };
  const changes = [
    upsertRow(TABLE_NAME.WorkoutExercises, card),
    ...sets.map((set) => upsertRow(TABLE_NAME.WorkoutSets, inSidesOf(card, set))),
    ...(isRemembered ? [] : sidesWritten(model, card, known, chosen)),
  ];
  if (sides === SIDES.Apart) return applied(changes);
  const library = { sides: storedSides(known), editsId: known.edits?.id ?? editsId };
  return applied(changes, {
    kind: COMMAND_KIND.UndoChangeWorkoutSides,
    payload: {
      id,
      sets: sets.map(({ id: setId, repsLeft, repsRight }) => ({ id: setId, repsLeft, repsRight })),
      library: isRemembered ? null : library,
    },
  });
};

/** Whether the set still has what the switch left of `was`. */
const isAsLeft = (set: WorkoutSet, was: Undo['sets'][number]): boolean =>
  set.reps === repsTogether({ ...was, reps: null });

/**
 * The «Отменить» of «Вместе»: the sides are apart again, each set not done with the two numbers it had. One that was changed
 * or added since has what it has now on both sides, and one that was done since keeps what was recorded. The setting of the
 * library is as it was, unless it was chosen anew since.
 */
export const applyUndoChangeWorkoutSides: Applier<typeof COMMAND_KIND.UndoChangeWorkoutSides> = (
  model,
  { payload: { id, sets: before, library } },
) => {
  const found = standingCardOf(model, id);
  if (!found.ok) return found;
  if (found.card.sides === SIDES.Apart) return refuse(REFUSAL_REASON.EditsChanged);
  const known = libraryExerciseOf(model, found.card);
  if (!known.ok) return known;
  const card = { ...found.card, sides: SIDES.Apart };
  const isLibraryAsLeft =
    hasSides(known.exercise) && storedSides(known) === chosenSides(known.catalog, SIDES.Together);
  return applied([
    upsertRow(TABLE_NAME.WorkoutExercises, card),
    ...setsToDo(model, id).map((set) => {
      const was = before.find((one) => one.id === set.id);
      const { repsLeft, repsRight } =
        was !== undefined && isAsLeft(set, was) ? was : inSidesOf(card, set);
      return upsertRow(TABLE_NAME.WorkoutSets, { ...set, reps: null, repsLeft, repsRight });
    }),
    ...(library !== null && isLibraryAsLeft ? sidesWritten(model, card, known, library) : []),
  ]);
};
