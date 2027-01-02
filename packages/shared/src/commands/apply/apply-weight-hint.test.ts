import { describe, expect, it } from 'vitest';

import { formatMessage } from '../../i18n/format';
import { TABLE_NAME } from '../../model/row-change-tables';
import type { WorkoutExercise } from '../../model/workout';
import {
  createMemoryModel,
  inverseOf,
  makeCommand,
  makeExercise,
  makeRestTimer,
  makeSettings,
  makeWorkout,
  makeWorkoutExercise,
  makeWorkoutSet,
  type MemoryModel,
  roundTrip,
  TEST_ID,
  testIsoAt,
  testUuid,
} from '../../testing';
import type { Command } from '../command';
import { describeCommand } from '../describe/describe-command';
import { COMMAND_KIND } from '../vocabulary';

// «Взять 105 кг» and «✕» (requirements 5.2). When they are offered: program/weight-hint.test.ts.

const { UserSettings, Exercises, Workouts, WorkoutExercises, WorkoutSets } = TABLE_NAME;
const [CARD, OTHER] = [TEST_ID.WorkoutExercise, testUuid(250)];
const setId = (at: number) => testUuid(300 + at);
const set = (at: number, weight: number | null, workoutExerciseId: string = CARD) =>
  makeWorkoutSet({ id: setId(at), workoutExerciseId, position: at % 10, weight, reps: 5 });

/** Squats of 100, 90, no weight and 90, and another exercise of 100. */
const workoutOf = (card: Partial<WorkoutExercise> = {}): MemoryModel =>
  createMemoryModel({
    [UserSettings]: [makeSettings()],
    [Exercises]: [makeExercise({ name: 'Приседания' })],
    [Workouts]: [makeWorkout()],
    [WorkoutExercises]: [
      makeWorkoutExercise({ programExerciseId: testUuid(500), weightUnit: 'kg', ...card }),
      makeWorkoutExercise({ id: OTHER, position: 1, weightUnit: 'kg' }),
    ],
    [WorkoutSets]: [set(0, 100), set(1, 90), set(2, null), set(3, 90), set(10, 100, OTHER)],
  });
const take = makeCommand(COMMAND_KIND.RaiseWorkoutWeights, { id: CARD });
const hide = makeCommand(COMMAND_KIND.HideWeightHint, { id: CARD });
const run = (model: MemoryModel, command: Command): Command | null => {
  const result = model.execute(command);
  if (!result.ok) throw new Error(`refused: ${result.refusal}`);
  return inverseOf(result);
};
const weights = (model: MemoryModel) =>
  [CARD, OTHER].flatMap((id) => model.getWorkoutSets([id]).map(({ weight }) => weight));
const isAnswered = (model: MemoryModel) => model.getWorkoutExercise(CARD)?.isWeightHintAnswered;
const refused = (refusal: string) => ({ ok: false, refusal });

describe('«Взять 105 кг»', () => {
  it('gives the step to every set of the exercise with a weight, and is said with it', () => {
    const model = workoutOf();
    const description = describeCommand(take, model);
    const text = description?.ok === true && formatMessage('ru', description.message);
    expect(text).toBe('Приседания: +2,5 кг');
    run(model, take);
    expect(weights(model)).toEqual([102.5, 92.5, null, 92.5, 100]);
    expect(isAnswered(model)).toBe(true);
    expect(model.execute(take)).toEqual(refused('weight_hint_answered'));
    expect(weights(model)).toEqual([102.5, 92.5, null, 92.5, 100]);
  });

  it('is undone to what there was, and the hint is there again', () => {
    const { before, undoResult, after } = roundTrip(workoutOf(), take);
    expect(undoResult?.ok).toBe(true);
    expect(after).toEqual(before);
  });

  it('is undone but for the sets that were done or changed since', () => {
    const model = workoutOf();
    const undo = run(model, take);
    run(model, makeCommand(COMMAND_KIND.EditWorkoutSet, { id: setId(1), weight: 95 }));
    run(
      model,
      makeCommand(COMMAND_KIND.CompleteWorkoutSet, { id: setId(0), doneAt: testIsoAt(1) }),
    );
    run(model, makeCommand(COMMAND_KIND.DeleteWorkoutSet, { id: setId(2) }));
    if (undo === null) throw new Error('no «Отменить»');
    run(model, undo);
    expect(weights(model)).toEqual([102.5, 95, 90, 100]);
    expect(isAnswered(model)).toBe(false);
  });

  it.each<[string, Partial<WorkoutExercise>, readonly RowOfSet[], string]>([
    ['one of its sets is done', {}, [[0, 100, true]], 'workout_set_done'],
    ['one of them would pass the most there is', {}, [[1, 999, false]], 'value_not_recorded'],
    ['it is of no program', { programExerciseId: null }, [], 'value_not_recorded'],
    ['it records no weight and repetitions', { type: 'bodyweight' }, [], 'value_not_recorded'],
  ])('is refused when %s, and nothing changes', (_name, card, sets, refusal) => {
    const model = workoutOf(card);
    model.commit(
      sets.map(([at, weight, isDone]) => ({
        table: WorkoutSets,
        op: 'upsert' as const,
        id: setId(at),
        row: { ...set(at, weight), isDone, doneAt: isDone ? testIsoAt(0) : null },
      })),
    );
    const before = model.domainState();
    expect(model.execute(take)).toEqual(refused(refusal));
    expect(model.domainState()).toEqual(before);
  });

  it('waits for the rest of another exercise, as its numbers do', () => {
    const model = workoutOf();
    const timer = makeRestTimer({ setId: setId(10) });
    model.commit([{ table: TABLE_NAME.CurrentTimer, op: 'insert', id: timer.id, row: timer }]);
    expect(model.execute(take)).toEqual(refused('workout_card_locked'));
  });
});

type RowOfSet = readonly [at: number, weight: number, isDone: boolean];

describe('«✕»', () => {
  it('leaves the numbers as they are; it is not said and has no «Отменить»', () => {
    const model = workoutOf();
    expect(describeCommand(hide, model)).toBeNull();
    expect(run(model, hide)).toBeNull();
    expect(weights(model)).toEqual([100, 90, null, 90, 100]);
    expect(isAnswered(model)).toBe(true);
    for (const command of [hide, take]) {
      expect(model.execute(command)).toEqual(refused('weight_hint_answered'));
    }
  });

  it('is of an exercise of the program only', () => {
    expect(workoutOf({ programExerciseId: null }).execute(hide)).toEqual(
      refused('program_exercise_not_found'),
    );
  });
});
