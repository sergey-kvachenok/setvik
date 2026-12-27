import { describe, expect, it } from 'vitest';

import { EMPTY_SET_VALUES } from '../../exercise/set-editor';
import { formatMessage } from '../../i18n/format';
import { TABLE_NAME } from '../../model/row-change-tables';
import {
  createMemoryModel,
  inverseOf,
  makeCommand,
  makeExercise,
  makeSettings,
  makeWorkout,
  makeWorkoutExercise,
  makeWorkoutSet,
  type MemoryModel,
  TEST_ID,
  testIsoAt,
  testUuid,
} from '../../testing';
import { isDone } from '../../workout/card-sets';
import { blocksOf } from '../../workout/superset';
import type { Command } from '../command';
import { describeCommand } from '../describe/describe-command';
import { COMMAND_KIND } from '../vocabulary';
import { standingIn } from './cards-of-workout';

// Supersets of the running workout (requirements 5.6, 5.5, 4.7). A workout is written as «[AB]C»: A and B are
// a superset, C stands alone. The sets of A are A1, A2, …; the times are seconds since TEST_NOW.

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const at = (letter: string) => LETTERS.indexOf(letter);
const card = (letter: string) => testUuid(200 + at(letter));
const own = (letter: string) => testUuid(160 + at(letter));
const set = (name: string) => testUuid(300 + at(name.charAt(0)) * 10 + Number(name.slice(1)));

type Row = Parameters<typeof makeWorkoutExercise>[0];
/** Three sets each, none done; `rows` changes the card of a letter. Its exercise is «Упр A», its rest 1:30. */
const workoutOf = (shape: string, rows: Readonly<Record<string, Row>> = {}): MemoryModel => {
  const letters = Array.from(shape).filter((letter) => at(letter) >= 0);
  const isWithPrevious = (letter: string) => {
    const before = shape.slice(0, shape.indexOf(letter));
    return before.lastIndexOf('[') > before.lastIndexOf(']') && !before.endsWith('[');
  };
  return createMemoryModel({
    [TABLE_NAME.UserSettings]: [makeSettings()],
    [TABLE_NAME.Exercises]: Array.from('ABCDN').map((letter) =>
      makeExercise({ id: own(letter), name: `Упр ${letter}` }),
    ),
    [TABLE_NAME.Workouts]: [makeWorkout()],
    [TABLE_NAME.WorkoutExercises]: letters.map((letter, position) =>
      makeWorkoutExercise({
        id: card(letter),
        position,
        isWithPrevious: isWithPrevious(letter),
        exerciseId: own(letter),
        restSec: 90,
        ...rows[letter],
      }),
    ),
    [TABLE_NAME.WorkoutSets]: letters.flatMap((letter) =>
      [1, 2, 3].map((number) =>
        makeWorkoutSet({
          id: set(`${letter}${String(number)}`),
          workoutExerciseId: card(letter),
          position: number - 1,
          ...(rows[letter]?.type === 'time' ? { timeSec: 20 } : { weight: 100, reps: 5 }),
        }),
      ),
    ),
  });
};

const shapeOf = (model: MemoryModel): string => {
  const standing = standingIn(model, TEST_ID.Workout);
  expect(standing.map(({ position }) => position)).toEqual([...standing.keys()]);
  expect(standing[0]?.isWithPrevious ?? false).toBe(false);
  return blocksOf(standing)
    .map((block) =>
      block
        .map(({ id }) => Array.from(LETTERS).find((letter) => card(letter) === id) ?? '?')
        .join(''),
    )
    .map((letters) => (letters.length > 1 ? `[${letters}]` : letters))
    .join('');
};

const run = (model: MemoryModel, command: Command): Command | null => {
  const result = model.execute(command);
  if (!result.ok) throw new Error(`refused: ${result.refusal}`);
  return inverseOf(result);
};
const undone = (model: MemoryModel, undo: Command | null): void => {
  if (undo === null) throw new Error('no «Отменить»');
  run(model, undo);
};
const join = (id: string, withId: string) =>
  makeCommand(COMMAND_KIND.JoinSuperset, { id: card(id), withId: card(withId) });
const leave = (id: string) => makeCommand(COMMAND_KIND.LeaveSuperset, { id: card(id) });
const remove = (id: string) => makeCommand(COMMAND_KIND.RemoveWorkoutExercise, { id: card(id) });
const order = (letters: string) =>
  makeCommand(COMMAND_KIND.OrderWorkoutExercises, {
    workoutId: TEST_ID.Workout,
    order: Array.from(letters).map(card),
  });
const complete = (name: string, second: number) =>
  makeCommand(COMMAND_KIND.CompleteWorkoutSet, { id: set(name), doneAt: testIsoAt(second) });
/** N, a new card of its exercise with one set. */
const entering = {
  id: card('N'),
  workoutId: TEST_ID.Workout,
  exerciseSlug: null,
  exerciseId: own('N'),
  numbersFrom: null,
  sets: [{ ...EMPTY_SET_VALUES, id: set('N1'), weight: 20, weightUnit: 'kg' as const, reps: 8 }],
};
const replace = (letter: string) =>
  makeCommand(COMMAND_KIND.ReplaceWorkoutExercise, { ...entering, replacedId: card(letter) });
const said = (model: MemoryModel, command: Command) => {
  const description = describeCommand(command, model);
  return description?.ok === true && formatMessage('ru', description.message);
};
/** The set after which the rest runs, and when it is over; null: none runs. */
const restOf = (model: MemoryModel) => {
  const timer = model.getCurrentTimer();
  return timer?.restEndsAt ? [timer.setId, timer.restEndsAt] : null;
};

describe('JoinSuperset', () => {
  it.each([
    // Of two that stand alone the later one comes to the earlier, whichever was asked.
    ['the next one', 'ABC', 'A', 'B', '[AB]C'],
    ['the last with the first', 'ABC', 'C', 'A', '[AC]B'],
    ['the first with the last', 'ABC', 'A', 'C', '[AC]B'],
    // One comes to the end of a superset, wherever it stood.
    ['one after it', '[AB]CD', 'D', 'A', '[ABD]C'],
    ['one before it', 'A[BC]', 'A', 'C', '[BCA]'],
    ['one asked for from inside it', '[AB]CD', 'B', 'D', '[ABD]C'],
    // One of another superset leaves that one; the only one left in it stands alone.
    ['of two supersets', '[AB][CD]', 'A', 'C', 'B[CDA]'],
    ['one of three', '[ABC]D', 'B', 'D', '[ABCD]'],
  ])('%s, and its «Отменить»', (_name, before, id, withId, after) => {
    const model = workoutOf(before);
    const state = model.domainState();
    const undo = run(model, join(id, withId));
    expect(shapeOf(model)).toBe(after);
    undone(model, undo);
    expect(model.domainState()).toEqual(state);
  });

  it('says the names of the whole superset in its order', () => {
    expect(said(workoutOf('ABC'), join('C', 'A'))).toBe('Суперсет: Упр A + Упр C');
    expect(said(workoutOf('[AB]C'), join('A', 'C'))).toBe('Суперсет: Упр A + Упр B + Упр C');
  });

  it('is refused for one of the same superset, and with one that is not in the workout', () => {
    const model = workoutOf('[AB]C');
    expect(model.execute(join('A', 'B'))).toEqual({ ok: false, refusal: 'workout_cards_together' });
    expect(model.execute(join('A', 'D'))).toMatchObject({ refusal: 'workout_card_not_found' });
  });

  it('its «Отменить» leaves the order that was made since, and what was done', () => {
    const model = workoutOf('ABCD');
    const undo = run(model, join('A', 'C'));
    run(model, order('DACB'));
    run(model, complete('A1', 0));
    undone(model, undo);
    // C is back at the third place.
    expect(shapeOf(model)).toBe('DACB');
    expect(model.getWorkoutSet(set('A1'))?.doneAt).toBe(testIsoAt(0));
  });

  it('with one of the library: one «Отменить» after another takes both away', () => {
    const model = workoutOf('A');
    const state = model.domainState();
    const undoAdd = run(model, makeCommand(COMMAND_KIND.AddWorkoutExercise, entering));
    const undoJoin = run(model, join('A', 'N'));
    expect(shapeOf(model)).toBe('[AN]');
    undone(model, undoJoin);
    undone(model, undoAdd);
    expect(model.domainState()).toEqual(state);
  });
});

describe('LeaveSuperset', () => {
  it.each([
    ['the first of two', '[AB]C', 'A', 'BAC'],
    ['the last of two', '[AB]C', 'B', 'ABC'],
    ['the middle of three', '[ABC]D', 'B', '[AC]BD'],
  ])('%s stands right after it', (_name, before, id, after) => {
    const model = workoutOf(before);
    expect(run(model, leave(id))).toBeNull();
    expect(shapeOf(model)).toBe(after);
  });

  it('is refused for one that is in none', () => {
    const refused = { ok: false, refusal: 'workout_card_alone' };
    expect(workoutOf('[AB]C').execute(leave('C'))).toEqual(refused);
  });
});

describe('a superset in another order of the exercises', () => {
  it('moves as a whole', () => {
    const model = workoutOf('[AB]CD');
    run(model, order('CABD'));
    expect(shapeOf(model)).toBe('C[AB]D');
    run(model, order('CDAB'));
    expect(shapeOf(model)).toBe('CD[AB]');
  });

  it.each(['ACBD', 'BACD', 'BCDA', 'CBAD'])('is refused by one that takes it apart: %s', (torn) => {
    const model = workoutOf('[AB]CD');
    expect(model.execute(order(torn))).toEqual({ ok: false, refusal: 'order_tears_superset' });
    expect(shapeOf(model)).toBe('[AB]CD');
  });
});

describe('an exercise of a superset that goes', () => {
  it.each([
    ['[AB]C', 'A', 'BC'],
    ['[AB]C', 'B', 'AC'],
    ['[ABC]D', 'A', '[BC]D'],
    ['[ABC]D', 'B', '[AC]D'],
    ['A[BC][D]', 'A', '[BC]D'],
  ])('%s without %s is %s, and as it was after «Отменить»', (before, id, after) => {
    for (const isBegun of [false, true]) {
      const model = workoutOf(before);
      if (isBegun) run(model, complete(`${id}1`, 0));
      const state = model.domainState();
      const undo = run(model, remove(id));
      expect(shapeOf(model)).toBe(after);
      undone(model, undo);
      expect(model.domainState()).toEqual(state);
    }
  });

  it('comes back between the others of it, wherever they stand by then', () => {
    const model = workoutOf('[ABC]D');
    const undo = run(model, remove('B'));
    run(model, order('DAC'));
    undone(model, undo);
    expect(shapeOf(model)).toBe('D[ABC]');
  });

  it('alone comes back beside a superset, never inside of one that was made since', () => {
    const model = workoutOf('ABC');
    const undo = run(model, remove('B'));
    run(model, join('A', 'C'));
    undone(model, undo);
    expect(shapeOf(model)).toBe('[AC]B');
  });

  it.each([
    ['[AB]C', 'A', '[NB]C', '[ANB]C'],
    ['[AB]C', 'B', '[AN]C', '[ABN]C'],
    ['[AB]C', 'C', '[AB]N', '[AB]CN'],
  ])('replaced: %s, %s', (before, id, fresh, begun) => {
    for (const [isBegun, after] of [
      [false, fresh],
      [true, begun],
    ] as const) {
      const model = workoutOf(before);
      if (isBegun) run(model, complete(`${id}1`, 0));
      const state = model.domainState();
      const undo = run(model, replace(id));
      expect(shapeOf(model)).toBe(after);
      undone(model, undo);
      expect(model.domainState()).toEqual(state);
    }
  });

  it('deleted from the library, twice in it: one left is no superset, and «Отменить» brings it back', () => {
    const model = workoutOf('[AB][CD]', { C: { exerciseId: own('A') } });
    run(model, complete('A1', 0));
    const state = model.domainState();
    const undo = run(model, makeCommand(COMMAND_KIND.DeleteExercise, { id: own('A') }));
    expect(shapeOf(model)).toBe('BD');
    undone(model, undo);
    expect(model.domainState()).toEqual(state);
  });

  it('with the whole workout comes back with it', () => {
    const model = workoutOf('A[BC]');
    const state = model.domainState();
    undone(model, run(model, makeCommand(COMMAND_KIND.CancelWorkout, { id: TEST_ID.Workout })));
    expect(model.domainState()).toEqual(state);
  });

  it('at the finish: those with nothing done go, and what was taken out stands alone at the end', () => {
    const model = workoutOf('[ABC]D');
    for (const [second, name] of ['A1', 'C1'].entries()) run(model, complete(name, second));
    run(model, remove('C'));
    run(model, complete('D1', 2));
    run(
      model,
      makeCommand(COMMAND_KIND.FinishWorkout, {
        id: TEST_ID.Workout,
        finishedAt: testIsoAt(60),
        isLeft: false,
      }),
    );
    expect(shapeOf(model)).toBe('ADC');
    const kept = workoutOf('[ABC]');
    for (const [second, name] of ['A1', 'C1'].entries()) run(kept, complete(name, second));
    run(
      kept,
      makeCommand(COMMAND_KIND.FinishWorkout, {
        id: TEST_ID.Workout,
        finishedAt: testIsoAt(60),
        isLeft: false,
      }),
    );
    expect(shapeOf(kept)).toBe('[AC]');
  });
});

describe('the rest after a round', () => {
  /** A1 and B1 are done, and the rest of A, 1:30, runs after B1. */
  const resting = (rows: Readonly<Record<string, Row>> = { B: { restSec: 30 } }) => {
    const model = workoutOf('[AB]C', rows);
    run(model, complete('A1', 0));
    expect(restOf(model)).toBeNull();
    run(model, complete('B1', 10));
    expect(restOf(model)).toEqual(REST);
    return model;
  };
  const REST = [set('B1'), testIsoAt(100)];

  it.each([
    ['removed', remove],
    ['replaced', replace],
  ])('goes with B when it is %s, and comes back with it', (_name, gone) => {
    const model = resting();
    const undo = run(model, gone('B'));
    expect(restOf(model)).toBeNull();
    undone(model, undo);
    expect(restOf(model)).toEqual(REST);
  });

  it.each([
    ['A is removed', () => remove('A')],
    ['A is replaced', () => replace('A')],
    ['A leaves', () => leave('A')],
    ['B leaves', () => leave('B')],
    ['C comes', () => join('C', 'A')],
    ['it is dragged', () => order('CAB')],
  ])('goes on when %s', (_name, gesture) => {
    const model = resting();
    run(model, gesture());
    expect(restOf(model)).toEqual(REST);
  });

  it('goes and comes back with its set, and with the own exercise that is deleted', () => {
    for (const command of [
      makeCommand(COMMAND_KIND.DeleteWorkoutSet, { id: set('B1') }),
      makeCommand(COMMAND_KIND.DeleteExercise, { id: own('B') }),
    ]) {
      const model = resting();
      const undo = run(model, command);
      expect(restOf(model)).toBeNull();
      undone(model, undo);
      expect(restOf(model)).toEqual(REST);
    }
  });

  it('is recorded with the first set of the next round, and holds up none of the superset', () => {
    const model = resting();
    expect(model.execute(complete('C1', 20))).toEqual({
      ok: false,
      refusal: 'workout_card_locked',
    });
    run(model, complete('A2', 100));
    expect(model.getWorkoutSet(set('A2'))).toMatchObject({ restBeforeSec: 90 });
    expect(restOf(model)).toBeNull();
  });

  it('is after the last that has a set to do: one added or deleted in the middle counts', () => {
    const model = workoutOf('[AB]');
    for (const name of ['B2', 'B3']) {
      run(model, makeCommand(COMMAND_KIND.DeleteWorkoutSet, { id: set(name) }));
    }
    run(model, complete('A1', 0));
    run(model, complete('B1', 10));
    // B has none left: the round is over with A.
    run(model, complete('A2', 200));
    expect(restOf(model)).toEqual([set('A2'), testIsoAt(290)]);
    run(
      model,
      makeCommand(COMMAND_KIND.AddWorkoutSet, { id: set('B2'), workoutExerciseId: card('B') }),
    );
    run(model, complete('A3', 300));
    expect(restOf(model)).toBeNull();
  });
});

describe('timed exercises of a superset', () => {
  const timed = { type: 'time', restSec: 15 } as const;
  const start = (name: string, second: number) =>
    makeCommand(COMMAND_KIND.StartTimedSet, { id: set(name), startedAt: testIsoAt(second) });
  const end = (name: string, second: number) =>
    makeCommand(COMMAND_KIND.EndTimedSet, { id: set(name), endedAt: testIsoAt(second) });

  it('begin by «Старт» only: a set that came to its 0 is done, and nothing follows by itself', () => {
    const model = workoutOf('[AB]', { A: timed, B: timed });
    run(model, start('A1', 0));
    run(model, end('A1', 25));
    expect(model.getWorkoutSet(set('A1'))).toMatchObject({ doneAt: testIsoAt(25), timeSec: 20 });
    expect(model.getCurrentTimer()).toBeNull();
    run(model, start('B1', 40));
    run(model, end('B1', 65));
    // The rest after the round is an ordinary one, and its end begins no set.
    expect(model.getCurrentTimer()).toMatchObject({ setId: set('B1'), goesOn: false });
    run(model, makeCommand(COMMAND_KIND.EndRest, { setId: set('B1'), endedAt: testIsoAt(80) }));
    expect(model.getCurrentTimer()).toBeNull();
  });

  it('that were joined during the rest of a chain wait too, and go on once apart', () => {
    const model = workoutOf('AB', { A: timed, B: timed });
    run(model, start('A1', 0));
    run(model, end('A1', 25));
    const undo = run(model, join('A', 'B'));
    const over = makeCommand(COMMAND_KIND.EndRest, { setId: set('A1'), endedAt: testIsoAt(40) });
    const apart = workoutOf('AB', { A: timed, B: timed });
    run(model, over);
    expect(model.getCurrentTimer()).toBeNull();
    undone(model, undo);
    run(apart, start('A1', 0));
    run(apart, end('A1', 25));
    run(apart, over);
    expect(apart.getCurrentTimer()).toMatchObject({ setId: set('A2') });
  });

  it('while one runs the other may be prepared, not started, done or stopped by it', () => {
    const model = workoutOf('[AB]C', { A: timed, C: timed });
    run(model, start('A1', 0));
    const held = { ok: false, refusal: 'workout_set_locked' };
    expect(model.execute(complete('B1', 10))).toEqual(held);
    expect(model.execute(start('A2', 10))).toEqual(held);
    run(model, makeCommand(COMMAND_KIND.EditWorkoutSet, { id: set('B1'), reps: 12 }));
    run(
      model,
      makeCommand(COMMAND_KIND.TakeWorkoutNumbers, {
        id: card('B'),
        numbersFrom: 'last',
        sets: entering.sets,
      }),
    );
    const edit = makeCommand(COMMAND_KIND.EditWorkoutSet, { id: set('A2'), timeSec: 30 });
    expect(model.execute(edit)).toEqual(held);
    expect(model.getCurrentTimer()).toMatchObject({ setId: set('A1') });
    expect(model.getWorkoutSets([card('A')]).some(isDone)).toBe(false);
  });
});
