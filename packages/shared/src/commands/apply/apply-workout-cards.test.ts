import { describe, expect, it } from 'vitest';

import { EMPTY_SET_VALUES } from '../../exercise/set-editor';
import { formatMessage } from '../../i18n/format';
import { TABLE_NAME } from '../../model/row-change-tables';
import {
  createMemoryModel,
  inverseOf,
  makeCatalog,
  makeCommand,
  makeEndedRest,
  makeExercise,
  makeFinishedWorkout,
  makeProgramExercise,
  makeSettings,
  makeWorkout,
  makeWorkoutExercise,
  makeWorkoutSet,
  type MemoryModel,
  ownChangesOf,
  roundTrip,
  SQUAT,
  TEST_ID,
  testIsoAt,
  testUuid,
} from '../../testing';
import type { Command, PayloadOf } from '../command';
import { describeCommand } from '../describe/describe-command';
import { COMMAND_KIND } from '../vocabulary';

// A card taken out of the running workout or replaced, and the choice of its numbers (requirements 3.2, 5.5).
// The times are seconds since TEST_NOW.

const {
  UserSettings,
  Exercises,
  Workouts,
  WorkoutExercises,
  WorkoutSets,
  CurrentTimer,
  EndedRest,
} = TABLE_NAME;
const refused = (refusal: string) => ({ ok: false, refusal });

const [PRESS, PLANK, LUNGE] = [0, 1, 2].map((at) => testUuid(200 + at)) as [string, string, string];
const NEW = testUuid(210);
const own = (at: number) => testUuid(160 + at);
/** The set at `at` of the card at `card`: 300, 301, …; 310, 311, … */
const setId = (card: number, at: number) => testUuid(300 + card * 10 + at);
const [PLANNED, DONE] = [null, testIsoAt(0)];

/** A leg press, a plank of 2 × 0:20 and lunges run; `press` says when each set of the first was done. */
const workoutOf = (...press: readonly (string | null)[]): MemoryModel =>
  createMemoryModel(
    {
      [UserSettings]: [makeSettings()],
      [Exercises]: ['Жим ногами', 'Планка', 'Выпады'].map((name, at) =>
        makeExercise({ id: own(at), name, ...(at === 1 && { type: 'time' }) }),
      ),
      [Workouts]: [makeWorkout()],
      [WorkoutExercises]: [PRESS, PLANK, LUNGE].map((id, at) =>
        makeWorkoutExercise({
          id,
          position: at,
          exerciseId: own(at),
          ...(at === 1 && { type: 'time' }),
        }),
      ),
      [WorkoutSets]: [
        ...press.map((doneAt, at) =>
          makeWorkoutSet({
            id: setId(0, at),
            workoutExerciseId: PRESS,
            position: at,
            weight: 100 + at,
            reps: 5,
            doneAt,
          }),
        ),
        ...[0, 1].map((at) =>
          makeWorkoutSet({
            id: setId(1, at),
            workoutExerciseId: PLANK,
            position: at,
            weight: null,
            reps: null,
            timeSec: 20,
          }),
        ),
        makeWorkoutSet({ id: setId(2, 0), workoutExerciseId: LUNGE, weight: 20, reps: 10 }),
      ],
    },
    makeCatalog(1, SQUAT),
  );

const run = (model: MemoryModel, command: Command) => {
  const result = model.execute(command);
  if (!result.ok) throw new Error(`refused: ${result.refusal}`);
  return result;
};
/** The cards at their places, and those without one. */
const places = (model: MemoryModel) =>
  model.getWorkoutExercises(TEST_ID.Workout).map(({ id, position }) => [id, position]);
/** The sets of a card: «✓» and its weight for a done one. */
const setsOf = (model: MemoryModel, card: string) =>
  model.getWorkoutSets([card]).map(({ position, weight, reps, doneAt }) => {
    const numbers = `${String(weight ?? '—')}×${String(reps)}`;
    return `${String(position)} ${doneAt === null ? '' : '✓ '}${numbers}`;
  });

const remove = (id: string) => makeCommand(COMMAND_KIND.RemoveWorkoutExercise, { id });
const complete = (id: string, at: number) =>
  makeCommand(COMMAND_KIND.CompleteWorkoutSet, { id, doneAt: testIsoAt(at) });
const startSet = (id: string, at: number) =>
  makeCommand(COMMAND_KIND.StartTimedSet, { id, startedAt: testIsoAt(at) });
const replace = (replacedId: string, card: Partial<PayloadOf<'ReplaceWorkoutExercise'>> = {}) =>
  makeCommand(COMMAND_KIND.ReplaceWorkoutExercise, {
    id: NEW,
    replacedId,
    workoutId: TEST_ID.Workout,
    exerciseSlug: SQUAT.slug,
    exerciseId: null,
    numbersFrom: null,
    warmUp: [],
    sets: [70, 70].map((weight, at) => ({
      ...EMPTY_SET_VALUES,
      id: testUuid(400 + at),
      weight,
      weightUnit: 'kg' as const,
      reps: 6,
    })),
    ...card,
  });
const undoOf = (result: ReturnType<MemoryModel['execute']>): Command => {
  const undo = inverseOf(result);
  if (undo === null) throw new Error('no inverse');
  return undo;
};
const said = (model: MemoryModel, command: Command) => {
  const description = describeCommand(command, model);
  return description?.ok === true && formatMessage('ru', description.message);
};
/** What brings back exactly what was there. */
const expectUndone = (model: MemoryModel, command: Command) => {
  const { before, result, undoResult, after } = roundTrip(model, command);
  expect(result.ok).toBe(true);
  expect(undoResult?.ok).toBe(true);
  expect(after).toEqual(before);
};

describe('the exercise of the program a card was made of', () => {
  const ROW = testUuid(600);
  /** The workout, begun from a program that still has the exercise, or has it no more. */
  const ofProgram = (hasRow: boolean, ...press: readonly (string | null)[]) => {
    const seeded = workoutOf(...press);
    const card = seeded.getWorkoutExercise(PRESS)!;
    const row = makeProgramExercise({ id: ROW, exerciseId: own(0) });
    seeded.commit([
      {
        table: WorkoutExercises,
        op: 'upsert',
        id: PRESS,
        row: { ...card, numbersFrom: 'last', programExerciseId: ROW },
      },
      ...(hasRow
        ? [{ table: TABLE_NAME.ProgramExercises, op: 'insert' as const, id: ROW, row }]
        : []),
    ]);
    return seeded;
  };
  const ofCard = (model: MemoryModel, id: string) =>
    model.getWorkoutExercise(id)?.programExerciseId;

  it('stays with a card that was taken out, and is of none for the one that comes instead', () => {
    const model = ofProgram(true, DONE, PLANNED);
    expectUndone(model, remove(PRESS));
    expectUndone(model, replace(PRESS));
    run(model, replace(PRESS));
    expect([ofCard(model, PRESS), ofCard(model, NEW)]).toEqual([ROW, null]);
    const without = ofProgram(true, PLANNED);
    run(without, undoOf(run(without, remove(PRESS))));
    expect(ofCard(without, PRESS)).toBe(ROW);
  });

  const standsFor = (model: MemoryModel, id: string) =>
    model.getWorkoutExercise(id)?.replacedProgramExerciseId;
  const NEXT = testUuid(211);

  it('is what the one that comes instead stands in place of, also when it is replaced again', () => {
    for (const press of [PLANNED, DONE]) {
      const model = ofProgram(true, press);
      run(model, replace(PRESS));
      expect([standsFor(model, NEW), ofCard(model, NEW)]).toEqual([ROW, null]);
      expectUndone(model, replace(NEW, { id: NEXT }));
      run(model, replace(NEW, { id: NEXT }));
      expect(standsFor(model, NEXT)).toBe(ROW);
    }
    // One that was put in by hand stands in place of none, and so does the one that replaces it.
    const model = workoutOf(PLANNED);
    run(model, replace(PRESS));
    expect(standsFor(model, NEW)).toBeNull();
  });

  it('keeps its answer to the hint of more weight when it is taken out and comes back', () => {
    const model = ofProgram(true, PLANNED);
    run(model, makeCommand(COMMAND_KIND.HideWeightHint, { id: PRESS }));
    expectUndone(model, remove(PRESS));
    expectUndone(model, replace(PRESS));
    run(model, replace(PRESS));
    expect(model.getWorkoutExercise(NEW)?.isWeightHintAnswered).toBe(false);
  });

  const take = (numbersFrom: 'last' | null, ...weights: readonly number[]) =>
    makeCommand(COMMAND_KIND.TakeWorkoutNumbers, {
      id: PRESS,
      numbersFrom,
      sets: weights.map((weight, at) => ({
        ...EMPTY_SET_VALUES,
        id: testUuid(620 + at),
        weight,
        weightUnit: 'kg' as const,
        reps: 6,
      })),
    });

  it('«Как в программе» writes that the numbers are of no time, and leaves the done sets', () => {
    const model = ofProgram(true, DONE, PLANNED, PLANNED);
    run(model, take(null, 50, 55));
    expect(model.getWorkoutExercise(PRESS)).toMatchObject({
      numbersFrom: null,
      programExerciseId: ROW,
    });
    expect(setsOf(model, PRESS)).toEqual(['0 ✓ 100×5', '1 55×6']);
  });

  it('«Как в программе» is refused without it, and changes nothing', () => {
    for (const model of [workoutOf(PLANNED), ofProgram(false, PLANNED)]) {
      const before = model.domainState();
      expect(model.execute(take(null, 50))).toEqual(refused('program_exercise_not_found'));
      expect(model.domainState()).toEqual(before);
      expect(model.execute(take('last', 50)).ok).toBe(true);
    }
  });
});

describe('«Убрать из тренировки»', () => {
  it('takes an exercise without a done set away with its sets', () => {
    const model = workoutOf(PLANNED, PLANNED);
    expect(said(model, remove(PRESS))).toBe('Убрано: Жим ногами');
    expectUndone(model, remove(PRESS));
    run(model, remove(PRESS));
    expect(places(model)).toEqual([
      [PLANK, 0],
      [LUNGE, 1],
    ]);
    expect(setsOf(model, PRESS)).toEqual([]);
  });

  it('leaves one with done sets only those, and no place', () => {
    const model = workoutOf(DONE, PLANNED, testIsoAt(5), PLANNED);
    expect(said(model, remove(PRESS))).toBe(
      'Убрано: Жим ногами · 2 сделанных подхода сохранятся в истории',
    );
    expectUndone(model, remove(PRESS));
    run(model, remove(PRESS));
    expect(places(model)).toEqual([
      [PLANK, 0],
      [LUNGE, 1],
      [PRESS, null],
    ]);
    expect(setsOf(model, PRESS)).toEqual(['0 ✓ 100×5', '1 ✓ 102×5']);
    // It is as good as gone for every gesture.
    for (const command of [remove(PRESS), replace(PRESS)]) {
      expect(model.execute(command)).toEqual(refused('workout_card_not_found'));
    }
  });

  it('may take the last one', () => {
    for (const sets of [[PLANNED], [DONE]]) {
      const model = workoutOf(...sets);
      for (const card of [PLANK, LUNGE]) run(model, remove(card));
      expectUndone(model, remove(PRESS));
      run(model, remove(PRESS));
      expect(places(model)).toEqual(sets[0] === null ? [] : [[PRESS, null]]);
    }
  });

  it('stops its rest, which «Отменить» brings back as if it had never stopped', () => {
    const model = workoutOf(PLANNED, PLANNED);
    run(model, complete(setId(0, 0), 10));
    const rest = model.getCurrentTimer();
    expect(rest).toMatchObject({ setId: setId(0, 0), restEndsAt: testIsoAt(100) });
    const undo = undoOf(run(model, remove(PRESS)));
    expect(model.getCurrentTimer()).toBeNull();
    run(model, undo);
    expect(model.getCurrentTimer()).toEqual(rest);
  });

  it('stops its set, which «Отменить» brings back', () => {
    const model = workoutOf(PLANNED);
    run(model, startSet(setId(1, 0), 10));
    expectUndone(model, remove(PLANK));
    run(model, remove(PLANK));
    expect(model.getCurrentTimer()).toBeNull();
  });

  it('leaves the rest of another exercise, and a newer one on «Отменить»', () => {
    const model = workoutOf(PLANNED, PLANNED);
    run(model, complete(setId(0, 0), 0));
    const rest = model.getCurrentTimer();
    run(model, remove(LUNGE));
    expect(model.getCurrentTimer()).toEqual(rest);
    const undo = undoOf(run(model, remove(PRESS)));
    run(model, startSet(setId(1, 0), 30));
    const newer = model.getCurrentTimer();
    run(model, undo);
    expect(model.getCurrentTimer()).toEqual(newer);
  });

  it('keeps the rest that is over for the next set done', () => {
    const model = workoutOf(DONE, PLANNED);
    const row = makeEndedRest({ setId: setId(0, 0), endedAt: testIsoAt(60) });
    model.commit([{ table: EndedRest, op: 'upsert', id: row.id, row }]);
    expectUndone(model, remove(PRESS));
    run(model, remove(PRESS));
    run(model, complete(setId(2, 0), 200));
    expect(model.getWorkoutSet(setId(2, 0))).toMatchObject({
      restBeforeSec: 60,
      isRestApproximate: false,
    });
  });

  it('is not undone once its own exercise was deleted, or the workout is over', () => {
    const model = workoutOf(DONE, PLANNED);
    const undo = undoOf(run(model, remove(PRESS)));
    const over = workoutOf(DONE, PLANNED);
    run(over, remove(PRESS));
    run(
      over,
      makeCommand(COMMAND_KIND.FinishWorkout, {
        id: TEST_ID.Workout,
        finishedAt: testIsoAt(100),
        isLeft: false,
        lineup: null,
      }),
    );
    expect(over.execute(undo)).toEqual(refused('workout_finished'));
    run(model, makeCommand(COMMAND_KIND.DeleteExercise, { id: own(0) }));
    // Its done sets go with it (requirements 4.7).
    expect(setsOf(model, PRESS)).toEqual([]);
    expect(model.execute(undo)).toEqual(refused('exercise_not_found'));
  });
});

describe('«Заменить упражнение»', () => {
  it('puts the new one in the place of one without a done set', () => {
    const model = workoutOf(PLANNED, PLANNED);
    expectUndone(model, replace(PRESS));
    run(model, replace(PRESS));
    expect(places(model)).toEqual([
      [NEW, 0],
      [PLANK, 1],
      [LUNGE, 2],
    ]);
    expect(setsOf(model, NEW)).toEqual(['0 70×6', '1 70×6']);
    expect(setsOf(model, PRESS)).toEqual([]);
  });

  it('puts it right after one with done sets, which keeps only those', () => {
    const model = workoutOf(DONE, PLANNED, testIsoAt(5), PLANNED);
    expectUndone(model, replace(PRESS));
    run(model, replace(PRESS));
    expect(places(model)).toEqual([
      [PRESS, 0],
      [NEW, 1],
      [PLANK, 2],
      [LUNGE, 3],
    ]);
    expect(setsOf(model, PRESS)).toEqual(['0 ✓ 100×5', '1 ✓ 102×5']);
  });

  it('stops the timer of the old one, also when it is «Отменить» that finds a set of the new one running', () => {
    const resting = workoutOf(DONE, PLANNED);
    run(resting, complete(setId(0, 1), 10));
    const rest = resting.getCurrentTimer();
    const again = replace(PRESS, {
      exerciseSlug: null,
      exerciseId: own(1),
      sets: [{ ...EMPTY_SET_VALUES, id: testUuid(400), timeSec: 30 }],
    });
    expectUndone(resting, again);
    const undo = undoOf(run(resting, again));
    expect(resting.getCurrentTimer()).toBeNull();
    run(resting, startSet(testUuid(400), 20));
    run(resting, undo);
    expect(resting.getCurrentTimer()).toEqual(rest);

    const running = workoutOf(PLANNED);
    run(running, startSet(setId(1, 1), 10));
    expectUndone(running, replace(PLANK));
    run(running, replace(PLANK));
    expect(running.getCurrentTimer()).toBeNull();
  });

  it('works while another exercise rests, and leaves that rest', () => {
    const model = workoutOf(PLANNED, PLANNED);
    run(model, complete(setId(0, 0), 0));
    const rest = model.getCurrentTimer();
    run(model, replace(LUNGE));
    expect(model.getCurrentTimer()).toEqual(rest);
  });

  it('is not undone once a set of the new one was done: nothing is lost', () => {
    const model = workoutOf(DONE, PLANNED);
    const undo = undoOf(run(model, replace(PRESS)));
    run(model, complete(testUuid(400), 50));
    const before = model.domainState();
    expect(model.execute(undo)).toEqual(refused('workout_set_done'));
    expect(model.domainState()).toEqual(before);
  });

  it('is undone with a done set as it was corrected since', () => {
    const model = workoutOf(DONE, PLANNED);
    const undo = undoOf(run(model, replace(PRESS)));
    run(model, makeCommand(COMMAND_KIND.EditWorkoutSet, { id: setId(0, 0), reps: 4 }));
    run(model, undo);
    expect(setsOf(model, PRESS)).toEqual(['0 ✓ 100×4', '1 101×5']);
  });

  it('is undone without a done set that was deleted since, and the others stand as they did', () => {
    const model = workoutOf(DONE, testIsoAt(5), PLANNED);
    const undo = undoOf(run(model, replace(PRESS)));
    run(model, makeCommand(COMMAND_KIND.DeleteWorkoutSet, { id: setId(0, 0) }));
    run(model, undo);
    expect(setsOf(model, PRESS)).toEqual(['0 ✓ 101×5', '1 102×5']);

    const between = workoutOf(DONE, PLANNED, testIsoAt(5));
    const back = undoOf(run(between, replace(PRESS)));
    run(between, makeCommand(COMMAND_KIND.DeleteWorkoutSet, { id: setId(0, 0) }));
    run(between, back);
    expect(setsOf(between, PRESS)).toEqual(['0 101×5', '1 ✓ 102×5']);
  });

  it('is undone without the rest of a done set that was deleted since', () => {
    const model = workoutOf(DONE, PLANNED, PLANNED);
    run(model, complete(setId(0, 1), 10));
    const undo = undoOf(run(model, replace(PRESS)));
    run(model, makeCommand(COMMAND_KIND.DeleteWorkoutSet, { id: setId(0, 1) }));
    run(model, undo);
    expect(setsOf(model, PRESS)).toEqual(['0 ✓ 100×5', '1 102×5']);
    expect(model.getCurrentTimer()).toBeNull();
  });

  it('is refused for an exercise there is not, and changes nothing', () => {
    const model = workoutOf(DONE, PLANNED);
    const before = model.domainState();
    const unknown = replace(PRESS, { exerciseSlug: 'none' });
    expect(model.execute(unknown)).toEqual(refused('catalog_exercise_not_found'));
    expect(model.execute(replace(testUuid(299)))).toEqual(refused('workout_card_not_found'));
    expect(model.domainState()).toEqual(before);
  });
});

describe('the exercises in another order', () => {
  /** A card of a workout that is over. */
  const OTHER = testUuid(220);
  const order = (cards: readonly string[], workoutId: string = TEST_ID.Workout) =>
    makeCommand(COMMAND_KIND.OrderWorkoutExercises, { workoutId, order: [...cards] });
  /** The cards that a command wrote, each with its new place, and any other row by its table. */
  const written = (model: MemoryModel, cards: readonly string[]) =>
    ownChangesOf(run(model, order(cards))).map((change) =>
      change.table === WorkoutExercises && change.op === 'upsert'
        ? [change.id, change.row.position]
        : change.table,
    );

  it('the first goes last, the last first, and neighbours change places', () => {
    const model = workoutOf(PLANNED);
    run(model, order([PLANK, LUNGE, PRESS]));
    expect(places(model)).toEqual([
      [PLANK, 0],
      [LUNGE, 1],
      [PRESS, 2],
    ]);
    run(model, order([PRESS, PLANK, LUNGE]));
    expect(places(model)).toEqual([
      [PRESS, 0],
      [PLANK, 1],
      [LUNGE, 2],
    ]);
    // Only the two that change places are written, and nothing else of the workout.
    expect(written(model, [PRESS, LUNGE, PLANK])).toEqual([
      [LUNGE, 1],
      [PLANK, 2],
    ]);
    expect(places(model)).toEqual([
      [PRESS, 0],
      [LUNGE, 1],
      [PLANK, 2],
    ]);
  });

  it('the same order writes nothing, and no order has an «Отменить» or a text', () => {
    const model = workoutOf(PLANNED);
    expect(written(model, [PRESS, PLANK, LUNGE])).toEqual([]);
    const other = order([LUNGE, PLANK, PRESS]);
    expect(describeCommand(other, model)).toBeNull();
    expect(inverseOf(run(model, other))).toBeNull();
  });

  it('one that was taken out with done sets keeps no place, and is not named', () => {
    const model = workoutOf(DONE, PLANNED);
    // It stood between the two others.
    run(model, order([PLANK, PRESS, LUNGE]));
    run(model, remove(PRESS));
    for (const named of [
      [LUNGE, PRESS, PLANK],
      [LUNGE, PLANK, PRESS],
    ]) {
      expect(model.execute(order(named))).toEqual(refused('workout_card_not_found'));
    }
    run(model, order([LUNGE, PLANK]));
    expect(places(model)).toEqual([
      [LUNGE, 0],
      [PLANK, 1],
      [PRESS, null],
    ]);
    expect(setsOf(model, PRESS)).toEqual(['0 ✓ 100×5']);
  });

  it('one that comes back by «Отменить» after it stands at its number again, the others in the new order', () => {
    const model = workoutOf(PLANNED);
    const undo = undoOf(run(model, remove(PRESS)));
    run(model, order([LUNGE, PLANK]));
    run(model, undo);
    expect(places(model)).toEqual([
      [PRESS, 0],
      [LUNGE, 1],
      [PLANK, 2],
    ]);
  });

  it('moves no number, no set and no timer', () => {
    const model = workoutOf(DONE, PLANNED);
    run(model, complete(setId(0, 1), 10));
    const other = () => [WorkoutSets, CurrentTimer, EndedRest, Workouts].map((t) => model.rows(t));
    const before = other();
    run(model, order([LUNGE, PLANK, PRESS]));
    expect(other()).toEqual(before);
    expect(model.getCurrentTimer()).toMatchObject({ setId: setId(0, 1) });
  });

  it('is refused unless it names each card that stands in the running workout once', () => {
    const model = workoutOf(PLANNED);
    const stranger = makeWorkoutExercise({
      id: OTHER,
      workoutId: testUuid(230),
      exerciseId: own(0),
    });
    model.commit([
      {
        table: Workouts,
        op: 'insert',
        id: testUuid(230),
        row: makeFinishedWorkout({ id: testUuid(230) }),
      },
      { table: WorkoutExercises, op: 'insert', id: OTHER, row: stranger },
    ]);
    const before = model.domainState();
    const of = (cards: readonly string[], workoutId?: string) =>
      model.execute(order(cards, workoutId));
    expect(of([LUNGE, PLANK])).toEqual(refused('order_leaves_out'));
    expect(of([])).toEqual(refused('order_leaves_out'));
    expect(of([LUNGE, PLANK, PRESS, LUNGE])).toEqual(refused('order_names_twice'));
    expect(of([LUNGE, PLANK, LUNGE])).toEqual(refused('order_names_twice'));
    expect(of([LUNGE, PLANK, PRESS, testUuid(299)])).toEqual(refused('workout_card_not_found'));
    expect(of([LUNGE, PLANK, OTHER])).toEqual(refused('workout_card_not_found'));
    expect(of([OTHER], testUuid(230))).toEqual(refused('workout_finished'));
    expect(of([LUNGE, PLANK, PRESS], testUuid(298))).toEqual(refused('workout_not_found'));
    expect(model.domainState()).toEqual(before);
  });
});

describe('«Как в прошлый раз» and «Как в лучший раз»', () => {
  const take = (...numbers: readonly (readonly [number, number])[]) =>
    makeCommand(COMMAND_KIND.TakeWorkoutNumbers, {
      id: PRESS,
      numbersFrom: 'last',
      sets: numbers.map(([weight, reps], at) => ({
        ...EMPTY_SET_VALUES,
        id: testUuid(400 + at),
        weight,
        weightUnit: 'kg',
        reps,
      })),
    });

  it('give each set that is not done the numbers of its place, and as many as there were', () => {
    // The example of requirements 3.2: 5 sets, the 1st and the 4th done, last time 90×5 · 95×5 · 100×5.
    const model = workoutOf(DONE, PLANNED, PLANNED, DONE, PLANNED);
    run(model, take([90, 5], [95, 5], [100, 5]));
    expect(setsOf(model, PRESS)).toEqual(['0 ✓ 100×5', '1 95×5', '2 100×5', '3 ✓ 103×5']);
    expect(model.getWorkoutExercise(PRESS)).toMatchObject({ numbersFrom: 'last' });
    // Any number of times: 4 more sets than that, then again only one.
    run(model, take([60, 8], [60, 8], [60, 8], [60, 8], [65, 8], [70, 8]));
    expect(setsOf(model, PRESS)).toEqual([
      '0 ✓ 100×5',
      '1 60×8',
      '2 60×8',
      '3 ✓ 103×5',
      '4 65×8',
      '5 70×8',
    ]);
    run(model, take([80, 5]));
    expect(setsOf(model, PRESS)).toEqual(['0 ✓ 100×5', '1 ✓ 103×5']);
  });

  it('are read in the units and by the step of the card, and have no «Отменить»', () => {
    const model = workoutOf(PLANNED);
    const card = model.getWorkoutExercise(PRESS);
    if (card === null) throw new Error('no card');
    const row = { ...card, weightUnit: 'lb' as const, weightStep: 5 };
    model.commit([{ table: WorkoutExercises, op: 'upsert', id: row.id, row }]);
    const result = run(model, take([100, 5], [102.5, 5]));
    expect(setsOf(model, PRESS)).toEqual(['0 220×5', '1 225×5']);
    expect(inverseOf(result)).toBeNull();
  });

  it('wait for the timer of another exercise and for a set of its own, not for its own rest', () => {
    const model = workoutOf(PLANNED, PLANNED);
    run(model, complete(setId(0, 0), 0));
    expect(model.execute(take([80, 5], [80, 5])).ok).toBe(true);
    const plank = makeCommand(COMMAND_KIND.TakeWorkoutNumbers, {
      id: PLANK,
      numbersFrom: 'best',
      sets: [{ ...EMPTY_SET_VALUES, id: testUuid(400), timeSec: 30 }],
    });
    expect(model.execute(plank)).toEqual(refused('workout_card_locked'));
    const running = workoutOf(PLANNED);
    run(running, startSet(setId(1, 0), 0));
    expect(running.execute(plank)).toEqual(refused('workout_set_runs'));
    expect(running.execute(take([80, 5]))).toEqual(refused('workout_card_locked'));
    expect(model.rows(CurrentTimer)).toHaveLength(1);
  });

  it('are refused out of the bounds of the exercise', () => {
    const model = workoutOf(PLANNED);
    expect(model.execute(take([1500, 5]))).toEqual(refused('value_not_recorded'));
  });
});
