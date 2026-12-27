import type { Command, CommandOf, PayloadOf } from '../commands/command';
import type { ApplyResult } from '../commands/apply/apply-result';
import { ROW_CHANGE_OP, type RowChange } from '../commands/apply/row-change';
import type { ImplementedKind } from '../commands/payloads';
import type { COMMAND_KIND } from '../commands/vocabulary';
import { newSet } from '../exercise/set-editor';
import { EMPTY_EXERCISE_SETTINGS } from '../model/exercise';
import { groupPartOf } from '../model/group';
import { TABLE_NAME } from '../model/row-change-tables';
import { TEST_ID } from './ids';
import { makeExercise } from './rows';

export const makeCommand = <K extends ImplementedKind>(
  kind: K,
  payload: PayloadOf<K>,
): CommandOf<K> => ({ kind, payload }) as CommandOf<K>;

type ExerciseForm = PayloadOf<typeof COMMAND_KIND.SaveExercise>;

/** The form of an own exercise nobody set, with one empty set (makeExercise, makeExerciseSet). */
export const makeExerciseForm = (overrides: Partial<ExerciseForm> = {}): ExerciseForm => {
  const exercise = makeExercise();
  const { id, name, type } = exercise;
  const sets = [newSet(TEST_ID.ExerciseSet)];
  return {
    id,
    name,
    type,
    ...groupPartOf(exercise),
    ...EMPTY_EXERCISE_SETTINGS,
    sets,
    ...overrides,
  };
};

/** What an applied command wrote beside the last action of the workout, which every one that changes it writes. */
export const ownChangesOf = (result: ApplyResult): readonly RowChange[] =>
  result.ok
    ? result.changes.filter(
        (change) => change.table !== TABLE_NAME.Workouts || change.op !== ROW_CHANGE_OP.Update,
      )
    : [];

/** The inverse of an applied result, or null when there is none. */
export const inverseOf = (result: ApplyResult): Command | null =>
  result.ok ? (result.inverse ?? null) : null;
