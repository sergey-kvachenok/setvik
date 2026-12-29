import { TABLE_NAME } from '../../model/row-change-tables';
import type { StandingCard, WorkoutExercise } from '../../model/workout';
import { blocksOf } from '../../workout/superset';
import { type Blocks, rowsInBlocks } from './block-changes';
import { standingIn } from './cards-of-workout';
import type { ReadModel } from './read-model';
import type { RowChange } from './row-change';
import { upsertRow } from './row-change-builders';

// The cards of a workout as blocks (block-changes.ts), and the rows that say where they stand.

/** The cards that stand in a workout, in their blocks. */
export const standingBlocks = (model: ReadModel, workoutId: string): Blocks<StandingCard> =>
  blocksOf(standingIn(model, workoutId));

/** The cards as they are to be written. */
export const cardsWritten = (cards: readonly WorkoutExercise[]): readonly RowChange[] =>
  cards.map((card) => upsertRow(TABLE_NAME.WorkoutExercises, card));

/** The cards that do not stand as the blocks have them, at their places. */
export const movedBlocks = (blocks: Blocks<WorkoutExercise>): readonly RowChange[] =>
  cardsWritten(rowsInBlocks(blocks));
