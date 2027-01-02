import { describe, expect, it } from 'vitest';

import { formatMessage } from '../../i18n/format';
import { EXERCISE_SETS_MAX, EXERCISE_TYPE, SIDES } from '../../model/exercise-constants';
import { TABLE_NAME } from '../../model/row-change-tables';
import type { WorkoutSet } from '../../model/workout';
import {
  createMemoryModel,
  inverseOf,
  letterAt,
  makeCommand,
  makeExercise,
  makeHistory,
  makeRestTimer,
  makeSetTimer,
  makeSettings,
  makeWorkout,
  makeWorkoutExercise,
  makeWorkoutSet,
  type MemoryModel,
  type MemorySeed,
  type PastCard,
  pastWorkoutId,
  rowsOfShape,
  shapeOfRows,
  TEST_ID,
  TEST_NOW,
  testUuid,
} from '../../testing';
import { type Command, parseCommand, type PayloadOf } from '../command';
import { describeCommand } from '../describe/describe-command';
import { COMMAND_KIND } from '../vocabulary';

// A past workout corrected (requirements 7.1). The exercises are letters, as in superset-shape.ts.

const { Workouts, WorkoutExercises, WorkoutSets, Exercises, CurrentTimer } = TABLE_NAME;
const refused = (refusal: string) => ({ ok: false, refusal });

const PAST = pastWorkoutId(0);
/** The ids makeHistory gives the first workout, whose letters stand in their order. */
const card = (letter: string) => testUuid(8_000_100 + letterAt(letter) * 100);
const set = (letter: string, at: number) => testUuid(8_000_101 + letterAt(letter) * 100 + at);
const NEW = testUuid(700);

type Sets = PastCard['sets'];
const done = (weight: number, reps: number) => ({ weight, reps });
const notDone = (weight: number, reps: number) => ({ weight, reps, doneAt: null });
const warmUp = (weight: number, reps: number) => ({ weight, reps, isWarmUp: true });

/** A past workout of the shape: each exercise has two done sets and one that was not, or the `sets` of its letter. */
const seedOf = (
  shape: string,
  sets: Readonly<Record<string, Sets>> = {},
  settings: PastCard['settings'] = {},
): MemorySeed =>
  makeHistory([
    {
      cards: rowsOfShape(shape).map(({ letter, isWithPrevious }) => ({
        key: `exercise-${letter.toLowerCase()}`,
        settings: { isWithPrevious, ...settings },
        sets: sets[letter] ?? [done(100, 5), done(95, 6), notDone(90, 7)],
      })),
    },
  ]);
const pastOf = (...seed: Parameters<typeof seedOf>) => createMemoryModel(seedOf(...seed));

const edit = (id: string, numbers: Omit<PayloadOf<typeof COMMAND_KIND.EditPastSet>, 'id'>) =>
  makeCommand(COMMAND_KIND.EditPastSet, { id, ...numbers });
const add = (letter = 'A', id = NEW) =>
  makeCommand(COMMAND_KIND.AddPastSet, { id, workoutExerciseId: card(letter) });
const remove = (id: string) => makeCommand(COMMAND_KIND.DeletePastSet, { id });

const run = (model: MemoryModel, command: Command, at?: string) => {
  const result = model.execute(command, at);
  if (!result.ok) throw new Error(`refused: ${result.refusal}`);
  return result;
};
/** Its «Отменить», read as the phone reads it. */
const undoOf = (model: MemoryModel, command: Command, at?: string): Command => {
  const parsed = parseCommand(inverseOf(run(model, command, at)));
  if (!parsed.ok) throw new Error('no «Отменить»');
  return parsed.command;
};
const setsOf = (model: MemoryModel, letter = 'A') => model.getWorkoutSets([card(letter)]);
/** The sets as «100×5», one that was not done in brackets; they have to stand at 0..n-1 by their kind. */
const listOf = (model: MemoryModel, letter = 'A'): readonly string[] => {
  const sets = setsOf(model, letter);
  for (const isWarmUp of [true, false]) {
    const places = sets.filter((one) => one.isWarmUp === isWarmUp).map(({ position }) => position);
    expect(places).toEqual([...places.keys()]);
  }
  return sets.map(({ weight, reps, isDone, isWarmUp }) => {
    const numbers = `${isWarmUp ? 'р ' : ''}${String(weight)}×${String(reps)}`;
    return isDone ? numbers : `(${numbers})`;
  });
};
const shapeOf = (model: MemoryModel): string => {
  const cards = model.getWorkoutExercises(PAST);
  expect(cards.map(({ position }) => position)).toEqual([...cards.keys()]);
  return shapeOfRows(cards, card);
};

describe('EditPastSet', () => {
  it('changes the numbers of one set, whose time and rest stay', () => {
    const rest = { doneAt: TEST_NOW, restBeforeSec: 130 };
    const model = pastOf('A', { A: [done(100, 5), { ...done(95, 6), ...rest }, done(90, 7)] });
    const result = run(model, edit(set('A', 1), { weight: 97.5, reps: 8 }));
    expect(listOf(model)).toEqual(['100×5', '97.5×8', '90×7']);
    expect(model.getWorkoutSet(set('A', 1))).toMatchObject({ isDone: true, ...rest });
    expect(result).toMatchObject({ actionAt: null });
    expect(result.inverse).toBeUndefined();
  });

  it('of a set done at an unknown time leaves it so, and a warm-up is corrected as well', () => {
    const model = pastOf('A', {
      A: [warmUp(40, 10), { ...done(100, 5), isDone: true, doneAt: null }],
    });
    run(model, edit(set('A', 1), { reps: 6 }));
    run(model, edit(set('A', 0), { weight: 45 }));
    expect(model.getWorkoutSet(set('A', 1))).toMatchObject({ isDone: true, doneAt: null, reps: 6 });
    expect(model.getWorkoutSet(set('A', 0))).toMatchObject({ isWarmUp: true, weight: 45 });
  });

  it('empties no number the set has, and takes none its exercise does not record', () => {
    const model = pastOf('A');
    expect(model.execute(edit(set('A', 0), { reps: null }))).toEqual(
      refused('workout_set_incomplete'),
    );
    expect(model.execute(edit(set('A', 0), { timeSec: 30 }))).toEqual(
      refused('value_not_recorded'),
    );
    expect(listOf(model)).toEqual(['100×5', '95×6', '(90×7)']);
  });

  it('keeps each set in the kind of repetitions it was recorded in', () => {
    const sets = [{ weight: 30, repsLeft: 12, repsRight: 10 }, done(30, 11)];
    const model = pastOf('A', { A: sets }, { sides: SIDES.Apart });
    run(model, edit(set('A', 0), { repsRight: 11 }));
    run(model, edit(set('A', 1), { reps: 9 }));
    expect(setsOf(model)).toMatchObject([
      { reps: null, repsLeft: 12, repsRight: 11 },
      { reps: 9, repsLeft: null, repsRight: null },
    ]);
    expect(model.execute(edit(set('A', 1), { repsLeft: 9 }))).toEqual(
      refused('value_not_recorded'),
    );
  });

  it('is refused of a set that was not done', () => {
    expect(pastOf('A').execute(edit(set('A', 2), { reps: 8 }))).toEqual(
      refused('workout_set_not_done'),
    );
  });
});

describe('AddPastSet', () => {
  const full = Array.from({ length: EXERCISE_SETS_MAX }, (_, at) => done(100, at + 1));
  const cases: readonly (readonly [string, Sets, readonly string[]])[] = [
    ['at the end, like the last one', [done(100, 5), done(95, 6)], ['100×5', '95×6', '95×6']],
    [
      'in the place of the first one not done after the last done one',
      [done(100, 5), notDone(95, 6), notDone(90, 7)],
      ['100×5', '100×5', '(90×7)'],
    ],
    [
      'in the place after the last done one, and not of one before it',
      [notDone(100, 5), done(95, 6), notDone(90, 7)],
      ['(100×5)', '95×6', '95×6'],
    ],
    [
      'at the end when all not done stand before, and the last of those goes',
      [notDone(100, 5), notDone(95, 6), done(90, 7)],
      ['(100×5)', '90×7', '90×7'],
    ],
    [
      'like the last done working one, whatever the warm-up was',
      [warmUp(40, 10), { ...done(100, 5), position: 0 }],
      ['р 40×10', '100×5', '100×5'],
    ],
    [
      'like the last warm-up when only those were done, in the place of the first working one',
      [
        warmUp(40, 10),
        warmUp(60, 8),
        { ...notDone(100, 5), position: 0 },
        { ...notDone(95, 6), position: 1 },
      ],
      ['р 40×10', 'р 60×8', '60×8', '(95×6)'],
    ],
    [
      'like the last warm-up when the exercise has no working set',
      [warmUp(40, 10)],
      ['р 40×10', '40×10'],
    ],
  ];

  it.each(cases)('adds one %s', (_name, sets, expected) => {
    const model = pastOf('A', { A: sets });
    const result = run(model, add());
    expect(listOf(model)).toEqual(expected);
    expect(model.getWorkoutSet(NEW)).toMatchObject({
      isDone: true,
      doneAt: null,
      restBeforeSec: null,
      isRestApproximate: false,
      isWarmUp: false,
    });
    expect(result).toMatchObject({ actionAt: null });
  });

  it('adds one in the sides of the exercise', () => {
    const model = pastOf('A', { A: [done(30, 12)] }, { sides: SIDES.Apart });
    run(model, add());
    expect(model.getWorkoutSet(NEW)).toMatchObject({ reps: null, repsLeft: 12, repsRight: 12 });
  });

  it('adds none past the most an exercise may have, but takes the place of one not done', () => {
    expect(pastOf('A', { A: full }).execute(add())).toEqual(refused('workout_sets_full'));
    const model = pastOf('A', { A: [...full.slice(1), notDone(100, 5)] });
    run(model, add());
    expect(setsOf(model)).toHaveLength(EXERCISE_SETS_MAX);
    expect(setsOf(model).every(({ isDone }) => isDone)).toBe(true);
  });

  it('is refused under an id there is, and of an exercise there is not', () => {
    const model = pastOf('A');
    expect(model.execute(add('A', set('A', 0)))).toEqual(refused('workout_set_exists'));
    expect(model.execute(add('B'))).toEqual(refused('workout_card_not_found'));
  });
});

describe('DeletePastSet', () => {
  /** Deletes the set, looks at what is left, and expects «Отменить» to give every row as it was. */
  const expectDeleted = (model: MemoryModel, id: string, look: () => void): void => {
    const before = model.domainState();
    const undo = undoOf(model, remove(id));
    look();
    expect(run(model, undo)).toMatchObject({ actionAt: null });
    expect(model.domainState()).toEqual(before);
    expect(model.execute(undo).ok).toBe(false);
    expect(model.domainState()).toEqual(before);
  };
  const said = (model: MemoryModel, id: string) => {
    const words = describeCommand(remove(id), model);
    return words?.ok === true && formatMessage('ru', words.message);
  };

  it('a set goes, the later ones of its kind close up, and the number of those not done stays', () => {
    const model = pastOf('A');
    expect(said(model, set('A', 0))).toBe('Подход удалён');
    expectDeleted(model, set('A', 0), () => {
      expect(listOf(model)).toEqual(['95×6', '(90×7)']);
    });
  });

  it('a warm-up goes, and one that is the last done set takes its exercise along', () => {
    const sets = [warmUp(40, 10), warmUp(60, 8), { ...notDone(100, 5), position: 0 }];
    const model = pastOf('AB', { A: sets });
    expectDeleted(model, set('A', 0), () => {
      expect(listOf(model)).toEqual(['р 60×8', '(100×5)']);
    });
    run(model, remove(set('A', 0)));
    expect(said(model, set('A', 1))).toBe('Подход удалён');
    expectDeleted(model, set('A', 1), () => {
      expect(shapeOf(model)).toBe('B');
      expect(setsOf(model)).toEqual([]);
    });
  });

  const ONE: Sets = [done(100, 5), notDone(95, 6), notDone(90, 7)];
  it.each([
    ['one alone', 'ABC', 'B', 'AC'],
    ['the first of a superset of two', '[AB]C', 'A', 'BC'],
    ['the second of it', 'A[BC]', 'C', 'AB'],
    ['the first of a superset of three', '[ABC]D', 'A', '[BC]D'],
    ['the middle one', 'A[BCD]', 'C', 'A[BD]'],
    ['the last one', '[ABC]D', 'C', '[AB]D'],
  ])('an exercise goes with its last done set: %s', (_name, shape, letter, left) => {
    const model = pastOf(shape, { [letter]: ONE });
    expect(said(model, set(letter, 0))).toBe('Подход удалён');
    expectDeleted(model, set(letter, 0), () => {
      expect(shapeOf(model)).toBe(left);
      expect(setsOf(model, letter)).toEqual([]);
    });
    expect(shapeOf(model)).toBe(shape);
  });

  it('the workout goes with the last done set of its last exercise', () => {
    const model = pastOf('A', { A: ONE });
    expect(said(model, set('A', 0))).toBe('Тренировка удалена');
    expectDeleted(model, set('A', 0), () => {
      for (const table of [Workouts, WorkoutExercises, WorkoutSets]) {
        expect(model.rows(table)).toEqual([]);
      }
    });
  });

  it('is refused of a set that was not done, and of none', () => {
    const model = pastOf('A');
    expect(model.execute(remove(set('A', 2)))).toEqual(refused('workout_set_not_done'));
    expect(model.execute(remove(testUuid(299)))).toEqual(refused('workout_set_not_found'));
    expect(describeCommand(remove(set('A', 2)), model)).toEqual(refused('workout_set_not_done'));
  });

  // Requirements 4.7: an own exercise goes for good only once no workout of the history has it.
  it('an own exercise can be deleted once its only set is gone, and then the set does not come back', () => {
    const history = makeHistory([
      {
        cards: [
          { key: TEST_ID.Exercise, isOwn: true, sets: [done(60, 8)] },
          { key: 'squat', sets: [done(100, 5)] },
        ],
      },
    ]);
    const model = createMemoryModel({ ...history, [Exercises]: [makeExercise()] });
    const removeOwn = makeCommand(COMMAND_KIND.DeleteExercise, { id: TEST_ID.Exercise });
    expect(model.execute(removeOwn)).toEqual(refused('exercise_has_history'));
    const undo = undoOf(model, remove(set('A', 0)));
    expect(model.execute(removeOwn).ok).toBe(true);
    expect(model.execute(undo)).toEqual(refused('exercise_not_found'));
  });
});

describe('the «Отменить» of a deleted past set', () => {
  it('is refused once its exercise or its workout is gone, or the exercise is full', () => {
    const model = pastOf('AB', { A: [done(100, 5), done(95, 6)] });
    const undo = undoOf(model, remove(set('A', 0)));
    const undoCard = undoOf(model, remove(set('A', 1)));
    expect(model.execute(undo)).toEqual(refused('workout_card_not_found'));
    run(model, makeCommand(COMMAND_KIND.DeleteWorkout, { id: PAST }));
    expect(model.execute(undoCard)).toEqual(refused('workout_not_found'));

    const full = pastOf('A', {
      A: Array.from({ length: EXERCISE_SETS_MAX }, () => done(100, 5)),
    });
    const late = undoOf(full, remove(set('A', 0)));
    run(full, add());
    expect(full.execute(late)).toEqual(refused('workout_sets_full'));
  });

  it('takes no set that was not done', () => {
    const undo = undoOf(pastOf('A'), remove(set('A', 0)));
    if (undo.kind !== COMMAND_KIND.RestorePastSet) throw new Error(undo.kind);
    const payload: WorkoutSet = { ...undo.payload, isDone: false, doneAt: null };
    expect(parseCommand({ ...undo, payload }).ok).toBe(false);
  });
});

it('the past follows: the last time, the best one and the number of workouts', () => {
  const model = pastOf('AB', { A: [done(100, 5)] });
  const key = 'exercise-a';
  const seen = () => ({
    sets: model
      .getPastSets([key])
      .map(({ set: past }) => `${String(past.weight)}×${String(past.reps)}`),
    workouts: model.countFinishedWorkouts(key),
  });
  expect(seen()).toEqual({ sets: ['100×5'], workouts: 1 });
  run(model, edit(set('A', 0), { weight: 105 }));
  run(model, add());
  expect(seen()).toEqual({ sets: ['105×5', '105×5'], workouts: 1 });
  run(model, remove(NEW));
  const undo = undoOf(model, remove(set('A', 0)));
  expect(seen()).toEqual({ sets: [], workouts: 0 });
  run(model, undo);
  expect(seen()).toEqual({ sets: ['105×5'], workouts: 1 });
});

describe('beside a workout that runs', () => {
  const at = (time: string): string => `2026-01-05T${time}:00.000Z`;
  const TIMED = testUuid(301);
  const past = seedOf('[AB]', { A: [done(100, 5)] });
  const running = (timer: NonNullable<MemorySeed[typeof CurrentTimer]>): MemoryModel =>
    createMemoryModel({
      [TABLE_NAME.UserSettings]: [makeSettings()],
      [Workouts]: [
        ...(past[Workouts] ?? []),
        makeWorkout({ startedAt: at('19:00'), lastActionAt: at('19:40') }),
      ],
      [WorkoutExercises]: [
        ...(past[WorkoutExercises] ?? []),
        makeWorkoutExercise({ restSec: 180, type: EXERCISE_TYPE.Time }),
      ],
      [WorkoutSets]: [
        ...(past[WorkoutSets] ?? []),
        makeWorkoutSet({ timeSec: 60, doneAt: at('19:40') }),
        makeWorkoutSet({ id: TIMED, position: 1, timeSec: 60 }),
      ],
      [CurrentTimer]: timer,
    });
  const RESTS = [makeRestTimer({ setId: TEST_ID.WorkoutSet, restEndsAt: at('19:43') })];

  it.each([
    ['rests', '19:41', RESTS],
    ['times a set', '19:41', [makeSetTimer({ setId: TIMED, setStartsAt: at('19:41') })]],
    ['is asked about', '20:40', RESTS],
    ['is paused', '23:00', []],
  ])(
    'no correction is an action of it while it %s, and it stays as it is',
    (_name, time, timer) => {
      const model = running(timer);
      const ofRunning = () => [
        model.getRunningWorkout(),
        model.getWorkoutExercises(TEST_ID.Workout),
        model.getWorkoutSets([TEST_ID.WorkoutExercise]),
        model.getCurrentTimer(),
      ];
      const before = ofRunning();
      run(model, edit(set('B', 0), { reps: 9 }), at(time));
      run(model, add('B'), at(time));
      const undos = [set('B', 0), set('A', 0)].map((id) => undoOf(model, remove(id), at(time)));
      for (const undo of undos.reverse()) run(model, undo, at(time));
      expect(ofRunning()).toEqual(before);
    },
  );

  it('none of them touches a set of it, and those of the running workout none of the history', () => {
    const model = running([]);
    expect(model.execute(edit(TEST_ID.WorkoutSet, { timeSec: 50 }))).toEqual(
      refused('workout_runs'),
    );
    expect(model.execute(remove(TEST_ID.WorkoutSet))).toEqual(refused('workout_runs'));
    const workoutExerciseId = TEST_ID.WorkoutExercise;
    expect(
      model.execute(makeCommand(COMMAND_KIND.AddPastSet, { id: NEW, workoutExerciseId })),
    ).toEqual(refused('workout_runs'));
    const [id, past1] = [set('A', 0), card('A')];
    for (const command of [
      makeCommand(COMMAND_KIND.EditWorkoutSet, { id, reps: 6 }),
      makeCommand(COMMAND_KIND.DeleteWorkoutSet, { id }),
      makeCommand(COMMAND_KIND.AddWorkoutSet, { id: NEW, workoutExerciseId: past1 }),
    ]) {
      expect(model.execute(command)).toMatchObject({ ok: false });
    }
  });
});
