import { TABLE_NAME } from '../../model/row-change-tables';
import {
  isStanding,
  type StandingCard,
  type WorkoutExercise,
  type WorkoutSet,
} from '../../model/workout';
import { hasDoneSet, isDone } from '../../workout/card-sets';
import { blocksOf } from '../../workout/superset';
import { type StoredCard, storedCardOf } from '../payloads/workout';
import { REFUSAL_REASON } from '../refusal';
import { COMMAND_KIND } from '../vocabulary';
import type { Applier, ApplySuccess, Found } from './apply-result';
import {
  movedBlocks,
  standingBlocks,
  supersetIdsOf,
  withCardBack,
  withInstead,
  withoutCards,
} from './block-changes';
import { movedSets, newCard } from './card-changes';
import { standingIn } from './cards-of-workout';
import { standingCardOf } from './changeable-of';
import { libraryExerciseOf } from './library-exercise-of';
import { newCardOf } from './new-card-of';
import { partialOrder } from './partial-order';
import { withRowsBack } from './place-changes';
import type { ReadModel } from './read-model';
import type { RowChange } from './row-change';
import { applied, deleteRow, insertRow, refuse, upsertRow } from './row-change-builders';
import { runningWorkoutOf } from './running-workout-of';
import { timersOfSets, timersRemoved, timersRestored } from './timer-changes';

// A card that is taken out of the running workout or replaced, and its «Отменить» (requirements 5.5;
// decisions/commands.md, "Replace and remove keep done sets"), and the cards in another order (5.2). The timer
// of no other card stands in their way.

/** Where a card stands that was taken out. */
const PLACELESS = { position: null, isWithPrevious: false } as const;

type Left = {
  /** It keeps its done sets, and so stays in the workout. */
  readonly isKept: boolean;
  readonly changes: readonly RowChange[];
  /** What brings it back, with the card that came instead of it. */
  readonly inverse: (replacedById: string | null) => NonNullable<ApplySuccess['inverse']>;
};

/** The sets of a card that are not done go, with the timer of the card; without a done one the card goes too. */
const leftOf = (model: ReadModel, card: StandingCard, superset: readonly string[]): Left => {
  const sets = model.getWorkoutSets([card.id]);
  const done = sets.filter(isDone);
  // The rest that is over stays: the done set it followed does, and the next set done records it.
  const { timer } = timersOfSets(model, sets);
  const isKept = done.length > 0;
  return {
    isKept,
    changes: [
      ...timersRemoved({ timer, endedRest: null }),
      ...sets.filter((set) => !isDone(set)).map(({ id }) => deleteRow(TABLE_NAME.WorkoutSets, id)),
      ...(isKept ? movedSets(done) : [deleteRow(TABLE_NAME.WorkoutExercises, card.id)]),
    ],
    inverse: (replacedById) => ({
      kind: COMMAND_KIND.RestoreWorkoutExercise,
      payload: {
        card: storedCardOf(card, sets),
        timer,
        replacedById,
        superset: [...superset],
      },
    }),
  };
};

/** «Убрать из тренировки»: a card with done sets stands nowhere until the finish, and keeps only those. */
export const applyRemoveWorkoutExercise: Applier<typeof COMMAND_KIND.RemoveWorkoutExercise> = (
  model,
  command,
) => {
  const found = standingCardOf(model, command.payload.id);
  if (!found.ok) return found;
  const { card } = found;
  const blocks = standingBlocks(model, card.workoutId);
  const { isKept, changes, inverse } = leftOf(model, card, supersetIdsOf(blocks, card.id));
  return applied(
    [
      ...changes,
      ...(isKept ? [upsertRow(TABLE_NAME.WorkoutExercises, { ...card, ...PLACELESS })] : []),
      ...movedBlocks(withoutCards(blocks, ({ id }) => id === card.id)),
    ],
    inverse(null),
  );
};

/** «Заменить упражнение»: the new card stands in the place of the old one, or right after what is left of it,
 * and in its superset. */
export const applyReplaceWorkoutExercise: Applier<typeof COMMAND_KIND.ReplaceWorkoutExercise> = (
  model,
  command,
) => {
  const { replacedId, ...entering } = command.payload;
  const found = standingCardOf(model, replacedId);
  if (!found.ok) return found;
  const old = found.card;
  // Both are of one workout: no two run.
  const next = newCardOf(model, entering);
  if (!next.ok) return next;
  const before = blocksOf(next.cards);
  const { isKept, changes, inverse } = leftOf(model, old, supersetIdsOf(before, old.id));
  const { card, rows } = next.at(isKept ? old.position + 1 : old.position);
  const blocks = withInstead(before, old, { card, isAfter: isKept });
  return applied([...changes, ...rows, ...movedBlocks(blocks)], inverse(card.id));
};

/**
 * The cards that stand in the running workout in a new order, one command per completed drag. One without a place
 * is not named and gets none. A superset moves as a whole. The requirements give it no «Отменить», so it has no
 * inverse.
 */
export const applyOrderWorkoutExercises: Applier<typeof COMMAND_KIND.OrderWorkoutExercises> = (
  model,
  command,
) => {
  const { workoutId, order } = command.payload;
  const running = runningWorkoutOf(model, workoutId);
  if (!running.ok) return running;
  const cards = new Map(standingIn(model, workoutId).map((card) => [card.id, card]));
  const named = order.flatMap((id) => cards.get(id) ?? []);
  if (named.length < order.length) return refuse(REFUSAL_REASON.WorkoutCardNotFound);
  const partial = partialOrder(order, cards.size);
  if (partial !== null) return partial;
  const before = standingIn(model, workoutId);
  const isTorn = named.some(
    ({ isWithPrevious, position }, at) =>
      isWithPrevious && named[at - 1]?.id !== before[position - 1]?.id,
  );
  return isTorn ? refuse(REFUSAL_REASON.OrderTearsSuperset) : applied(movedBlocks(blocksOf(named)));
};

/** The sets of the card that came instead, while none of them is done: with one it stays, and so does all else. */
const setsToGiveUp = (
  model: ReadModel,
  id: string | null,
): Found<{ readonly sets: readonly WorkoutSet[] }> => {
  if (id === null) return { ok: true, sets: [] };
  const found = standingCardOf(model, id);
  if (!found.ok) return found;
  const sets = model.getWorkoutSets([id]);
  return hasDoneSet(sets) ? refuse(REFUSAL_REASON.WorkoutSetDone) : { ok: true, sets };
};

type Back = {
  readonly card: WorkoutExercise;
  /** Its sets as they are then. */
  readonly sets: readonly Pick<WorkoutSet, 'id' | 'doneAt'>[];
  readonly rows: readonly RowChange[];
};

/**
 * The card that comes back. What it kept in the workout stays as it is now: a done set was left to it, so one
 * that is there no more was deleted since, and stays so.
 */
const backAsStored = (model: ReadModel, { sets, ...card }: StoredCard): Back => {
  const kept = model.getWorkoutExercise(card.id);
  if (kept === null) return { card, sets, rows: newCard(card, sets) };
  const back = { ...kept, position: card.position, isWithPrevious: card.isWithPrevious };
  const now = model.getWorkoutSets([card.id]);
  const isThere = ({ id }: { readonly id: string }) => now.some((set) => set.id === id);
  const missing = sets
    .filter((set) => !isDone(set) || isThere(set))
    .map((set, position) => ({ ...set, position, workoutExerciseId: card.id }))
    .filter((set) => !isThere(set));
  return {
    card: back,
    sets: [...now, ...missing],
    rows: [
      upsertRow(TABLE_NAME.WorkoutExercises, back),
      ...missing.map((set) => insertRow(TABLE_NAME.WorkoutSets, set)),
      ...movedSets(withRowsBack(now, missing)),
    ],
  };
};

/** The «Отменить» of both: the card with every set at its place and its timer, and the one instead of it gone. */
export const applyRestoreWorkoutExercise: Applier<typeof COMMAND_KIND.RestoreWorkoutExercise> = (
  model,
  command,
) => {
  const { card: stored, timer, replacedById, superset } = command.payload;
  const running = runningWorkoutOf(model, stored.workoutId);
  if (!running.ok) return running;
  // One of the archive comes back as it stood; of a deleted one there is nothing to come back to.
  const known = libraryExerciseOf(model, stored);
  if (!known.ok) return known;
  const leaving = setsToGiveUp(model, replacedById);
  if (!leaving.ok) return leaving;
  const { card, sets, rows } = backAsStored(model, stored);
  const others = withoutCards(
    standingBlocks(model, stored.workoutId),
    ({ id }) => id === replacedById || id === stored.id,
  );
  return applied([
    ...timersRemoved({ timer: timersOfSets(model, leaving.sets).timer, endedRest: null }),
    ...leaving.sets.map(({ id }) => deleteRow(TABLE_NAME.WorkoutSets, id)),
    ...(replacedById === null ? [] : [deleteRow(TABLE_NAME.WorkoutExercises, replacedById)]),
    ...rows,
    ...movedBlocks(isStanding(card) ? withCardBack(others, card, superset) : others),
    ...timersRestored(model, { timer, endedRest: null }, sets, leaving.sets),
  ]);
};
