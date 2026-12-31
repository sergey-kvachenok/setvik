import { describe, expect, it } from 'vitest';

import { EMPTY_SET_VALUES, weightIn } from '../../exercise/set-editor';
import type { CurrentTimer } from '../../model/current-timer';
import { TABLE_NAME } from '../../model/row-change-tables';
import type { NamedExercise } from '../../model/named-exercise';
import type { WorkoutExercise, WorkoutSet } from '../../model/workout';
import { firstTurnInBlock, turnCardsOf, turnInBlock, turnNow } from '../../workout/turns';
import {
  createMemoryModel,
  inverseOf,
  letterAt,
  makeCatalog,
  makeCommand,
  makeExercise,
  makeSettings,
  makeWorkout,
  makeWorkoutExercise,
  makeWorkoutSet,
  type MemoryModel,
  PLANK,
  rowsOfShape,
  SQUAT,
  TEST_ID,
  testIsoAt,
  testUuid,
} from '../../testing';
import type { Command } from '../command';
import { describeCommand } from '../describe/describe-command';
import { addWarmUpPayloadSchema } from '../payloads/workout';
import { COMMAND_KIND } from '../vocabulary';

// The warm-up of the running workout (requirements «5.2а»). A set is said by its letter: «Aw0» is the first warm-up of the
// exercise A and «A0» its first working set; a done one has «✓».

const cardId = (letter: string) => testUuid(200 + letterAt(letter));
const setId = (name: string) => {
  const place = Number(name.replace(/\D/g, ''));
  return testUuid(1000 + letterAt(name.charAt(0)) * 200 + (name.includes('w') ? 100 : 0) + place);
};
const NAMES = ['A', 'B', 'C'].flatMap((letter) =>
  ['', 'w'].flatMap((kind) => [0, 1, 2, 3].map((at) => `${letter}${kind}${String(at)}`)),
);
const nameOf = (id: string | undefined) => NAMES.find((name) => setId(name) === id) ?? null;

type Numbers = readonly [weight: number | null, reps: number];
type CardSeed = {
  readonly sets: readonly Numbers[];
  readonly warmUp?: readonly Numbers[];
  readonly settings?: Partial<WorkoutExercise>;
};
const seeded = (shape: string, seeds: Readonly<Record<string, CardSeed>>) => {
  const rowsOf = (letter: string, numbers: readonly Numbers[], isWarmUp: boolean): WorkoutSet[] =>
    numbers.map(([weight, reps], position) =>
      makeWorkoutSet({
        id: setId(`${letter}${isWarmUp ? 'w' : ''}${String(position)}`),
        workoutExerciseId: cardId(letter),
        isWarmUp,
        position,
        weight,
        reps,
      }),
    );
  return createMemoryModel(
    {
      [TABLE_NAME.UserSettings]: [makeSettings()],
      [TABLE_NAME.Exercises]: [makeExercise()],
      [TABLE_NAME.Workouts]: [makeWorkout()],
      [TABLE_NAME.WorkoutExercises]: rowsOfShape(shape).map(({ letter, ...place }) =>
        makeWorkoutExercise({
          ...place,
          id: cardId(letter),
          restSec: 60 * (letterAt(letter) + 1),
          ...seeds[letter]?.settings,
        }),
      ),
      [TABLE_NAME.WorkoutSets]: Object.entries(seeds).flatMap(([letter, { sets, warmUp = [] }]) => [
        // The working ones first: the order of a card is not that of the rows.
        ...rowsOf(letter, sets, false),
        ...rowsOf(letter, warmUp, true),
      ]),
    },
    makeCatalog(1, SQUAT, PLANK),
  );
};
const FIVES: readonly Numbers[] = [
  [100, 5],
  [100, 5],
  [100, 5],
];
const WARM: readonly Numbers[] = [
  [50, 10],
  [75, 5],
];
const BENCH = { A: { sets: FIVES, warmUp: WARM } };

const run = (model: MemoryModel, command: Command, at?: string): Command | null => {
  const result = model.execute(command, at);
  if (!result.ok) throw new Error(`refused: ${result.refusal}`);
  return inverseOf(result);
};
const undoOf = (command: Command | null): Command => {
  if (command === null) throw new Error('there is no inverse');
  return command;
};
/** «Готово», at a second of the workout. */
const done = (model: MemoryModel, name: string, second: number) =>
  run(
    model,
    makeCommand(COMMAND_KIND.CompleteWorkoutSet, { id: setId(name), doneAt: testIsoAt(second) }),
    testIsoAt(second),
  );
const removed = (model: MemoryModel, name: string) =>
  undoOf(run(model, makeCommand(COMMAND_KIND.DeleteWorkoutSet, { id: setId(name) })));
const addWarmUp = (letter = 'A') =>
  makeCommand(COMMAND_KIND.AddWarmUp, {
    id: cardId(letter),
    setIds: [setId(`${letter}w2`), setId(`${letter}w3`)],
  });
const finish = makeCommand(COMMAND_KIND.FinishWorkout, {
  id: TEST_ID.Workout,
  finishedAt: testIsoAt(900),
  isLeft: false,
  lineup: null,
});

const said = (sets: readonly WorkoutSet[]) =>
  sets.map(({ isWarmUp, position, weight, reps, doneAt }) =>
    [
      `${isWarmUp ? 'Р' : ''}${String(position)}`,
      `${doneAt === null ? '' : '✓'}${String(weight)}×${String(reps)}`,
    ].join(' '),
  );
const setsOf = (model: MemoryModel, letter = 'A') => said(model.getWorkoutSets([cardId(letter)]));
const WORKING = ['0 100×5', '1 100×5', '2 100×5'];

describe('«+ Разминка»', () => {
  const card = (weight: number | null, settings: Partial<WorkoutExercise> = {}) =>
    seeded('A', { A: { sets: [[weight, 5], ...FIVES.slice(1)], settings } });
  it.each([
    ['100×5 by 2.5', 100, { weightStep: 2.5 }, ['Р0 50×10', 'Р1 75×5']],
    ['down to the step', 82.5, { weightStep: 2.5 }, ['Р0 40×10', 'Р1 60×5']],
    [
      'the own step while it is in use',
      50,
      { weightStep: 2.5, ownWeightStep: 4, usesOwnWeightStep: true },
      ['Р0 24×10', 'Р1 36×5'],
    ],
    [
      'a whole step is not lost to a binary tail',
      1.2,
      { ownWeightStep: 0.2, usesOwnWeightStep: true },
      ['Р0 0.6×10', 'Р1 0.8×5'],
    ],
    ['a quotient a little under a whole one', 149.8, { weightStep: 25 }, ['Р0 50×10', 'Р1 100×5']],
    ['a set that comes to 0 is left out', 4, { weightStep: 2.5 }, ['Р0 2.5×5']],
  ])('%s', (_name, weight, settings, expected) => {
    const model = card(weight, settings);
    run(model, addWarmUp());
    expect(setsOf(model).slice(0, -3)).toEqual(expected);
    expect(setsOf(model).slice(-2)).toEqual(['1 100×5', '2 100×5']);
  });

  it.each([
    ['no weight yet', card(null), 'workout_set_incomplete'],
    ['too light', card(2.5), 'warm_up_too_light'],
    ['another type', card(20, { type: 'bodyweight' }), 'warm_up_not_offered'],
    ['a warm-up that is there', seeded('A', BENCH), 'warm_up_not_offered'],
  ])('is refused: %s', (_name, model, refusal) => {
    expect(model.execute(addWarmUp())).toEqual({ ok: false, refusal });
  });

  it('names no set twice', () => {
    const ids = (...names: string[]) =>
      addWarmUpPayloadSchema.safeParse({ id: cardId('A'), setIds: names.map(setId) });
    expect(ids('Aw2', 'Aw3').success).toBe(true);
    expect(ids('Aw2', 'Aw2').error?.issues).toMatchObject([
      { path: ['setIds'], message: 'repeated_set' },
    ]);
  });

  it('is refused once a working set is done, and is there again once the whole warm-up was deleted', () => {
    const model = seeded('A', BENCH);
    removed(model, 'Aw0');
    removed(model, 'Aw1');
    run(model, addWarmUp());
    expect(setsOf(model)).toEqual(['Р0 50×10', 'Р1 75×5', ...WORKING]);
    done(model, 'A1', 0);
    expect(setsOf(model)).toEqual(['0 100×5', '1 ✓100×5', '2 100×5']);
    expect(model.execute(addWarmUp())).toEqual({ ok: false, refusal: 'warm_up_not_offered' });
  });
});

describe('a working set that is done', () => {
  it('takes the warm-ups that are not done with it; the done one closes up and no working set moves', () => {
    const model = seeded('A', BENCH);
    done(model, 'Aw1', 0);
    done(model, 'A0', 120);
    expect(setsOf(model)).toEqual(['Р0 ✓75×5', '0 ✓100×5', '1 100×5', '2 100×5']);
    expect(model.getWorkoutSet(setId('A0'))?.restBeforeSec).toBe(120);
  });

  it('as the last one of the workout begins no rest for a warm-up that went', () => {
    const model = seeded('A', { A: { sets: [[100, 5]], warmUp: WARM } });
    done(model, 'A0', 0);
    expect(setsOf(model)).toEqual(['0 ✓100×5']);
    expect(model.getCurrentTimer()).toBeNull();
  });

  it('passes no number of a warm-up on, nor its own to one', () => {
    const empty: readonly Numbers[] = [
      [null, 5],
      [null, 5],
    ];
    const model = seeded('A', { A: { sets: empty, warmUp: WARM } });
    run(model, makeCommand(COMMAND_KIND.EditWorkoutSet, { id: setId('Aw1'), weight: null }));
    done(model, 'Aw0', 0);
    expect(setsOf(model)).toEqual(['Р0 ✓50×10', 'Р1 null×5', '0 null×5', '1 null×5']);
  });
});

describe('«Удалить» and its «Отменить»', () => {
  it('the only working set stays though there is a warm-up, and any warm-up goes', () => {
    const model = seeded('A', { A: { sets: [[100, 5]], warmUp: WARM } });
    const only = makeCommand(COMMAND_KIND.DeleteWorkoutSet, { id: setId('A0') });
    expect(model.execute(only)).toEqual({ ok: false, refusal: 'workout_set_only' });
    const undo = removed(model, 'Aw0');
    expect(setsOf(model)).toEqual(['Р0 75×5', '0 100×5']);
    run(model, undo);
    expect(setsOf(model)).toEqual(['Р0 50×10', 'Р1 75×5', '0 100×5']);
  });

  it('a skipped warm-up comes back to no done working set, and that is no failure', () => {
    const model = seeded('A', BENCH);
    const undo = removed(model, 'Aw0');
    done(model, 'A0', 0);
    const before = model.domainState();
    expect(model.execute(undo)).toEqual({ ok: true, changes: [] });
    expect(model.domainState()).toEqual(before);
  });

  it('of two deleted only the last has an «Отменить», and it brings that one back', () => {
    const model = seeded('A', BENCH);
    removed(model, 'Aw0');
    run(model, removed(model, 'Aw1'));
    expect(setsOf(model)).toEqual(['Р0 75×5', ...WORKING]);
  });

  it('one that is not done does not come back beside the new ones of «+ Разминка», a done one does', () => {
    const renewed = (isDoneFirst: boolean) => {
      const model = seeded('A', BENCH);
      removed(model, 'Aw0');
      if (isDoneFirst) done(model, 'Aw1', 0);
      const undo = removed(model, 'Aw1');
      run(model, addWarmUp());
      run(model, undo);
      return setsOf(model);
    };
    expect(renewed(false)).toEqual(['Р0 50×10', 'Р1 75×5', ...WORKING]);
    expect(renewed(true)).toEqual(['Р0 ✓75×5', 'Р1 50×10', 'Р2 75×5', ...WORKING]);
  });

  it('a done one always comes back', () => {
    const model = seeded('A', BENCH);
    done(model, 'Aw0', 0);
    const undo = removed(model, 'Aw0');
    done(model, 'A0', 60);
    run(model, undo);
    expect(setsOf(model)).toEqual(['Р0 ✓50×10', '0 ✓100×5', '1 100×5', '2 100×5']);
  });

  it('a working set comes back at its place among the working ones, whatever the warm-up did', () => {
    const model = seeded('A', BENCH);
    run(model, makeCommand(COMMAND_KIND.EditWorkoutSet, { id: setId('A1'), reps: 3 }));
    const undo = removed(model, 'A1');
    done(model, 'A0', 0);
    run(model, undo);
    expect(setsOf(model)).toEqual(['0 ✓100×5', '1 100×3', '2 100×5']);
  });

  it('a done working set that comes back takes the warm-up that was put in since', () => {
    const model = seeded('A', { A: { sets: FIVES } });
    done(model, 'A0', 0);
    const undo = removed(model, 'A0');
    run(model, addWarmUp());
    run(model, undo);
    expect(setsOf(model)).toEqual(['0 ✓100×5', '1 100×5', '2 100×5']);
  });
});

it('«+ Подход» repeats the last working set, and fifty are fifty working ones', () => {
  const many = Array.from({ length: 49 }, (_, at): Numbers => [100, at + 1]);
  const model = seeded('A', { A: { sets: many, warmUp: WARM } });
  const add = (id: number) =>
    makeCommand(COMMAND_KIND.AddWorkoutSet, {
      id: testUuid(id),
      workoutExerciseId: cardId('A'),
    });
  run(model, add(900));
  expect(setsOf(model).at(-1)).toBe('49 100×49');
  expect(model.execute(add(901))).toEqual({ ok: false, refusal: 'workout_sets_full' });
});

it('«Как в …» changes the working sets alone', () => {
  const model = seeded('A', BENCH);
  const numbers = { ...EMPTY_SET_VALUES, ...weightIn(60, 'kg'), reps: 8 };
  run(
    model,
    makeCommand(COMMAND_KIND.TakeWorkoutNumbers, {
      id: cardId('A'),
      numbersFrom: 'last',
      sets: [{ id: testUuid(900), ...numbers }],
    }),
  );
  expect(setsOf(model)).toEqual(['Р0 50×10', 'Р1 75×5', '0 60×8']);
});

it('«Взять 105 кг» raises the working sets alone, also after a done warm-up', () => {
  const model = seeded('A', {
    A: { ...BENCH.A, settings: { programExerciseId: TEST_ID.ProgramExercise, weightStep: 5 } },
  });
  done(model, 'Aw0', 0);
  run(model, makeCommand(COMMAND_KIND.RaiseWorkoutWeights, { id: cardId('A') }));
  expect(setsOf(model)).toEqual(['Р0 ✓50×10', 'Р1 75×5', '0 105×5', '1 105×5', '2 105×5']);
});

describe('a workout with only a warm-up done', () => {
  const warmed = () => {
    const model = seeded('AB', { A: BENCH.A, B: { sets: FIVES, warmUp: WARM } });
    done(model, 'Aw1', 0);
    return model;
  };

  it('is not cancelled but finished; what was not done of the warm-up goes, and «Отменить» brings all back', () => {
    const model = warmed();
    const before = model.domainState();
    const cancel = makeCommand(COMMAND_KIND.CancelWorkout, { id: TEST_ID.Workout });
    expect(model.execute(cancel)).toEqual({ ok: false, refusal: 'workout_set_done' });
    const undo = undoOf(run(model, finish));
    expect(model.getWorkoutExercises(TEST_ID.Workout).map(({ id }) => id)).toEqual([cardId('A')]);
    expect(setsOf(model)).toEqual(['Р0 ✓75×5', ...WORKING]);
    run(model, undo);
    expect(model.domainState()).toEqual(before);
  });

  it('keeps the exercise that is taken out, whose message says so of the warm-up, and brings it back whole', () => {
    const model = warmed();
    const before = model.getWorkoutSets([cardId('A')]);
    const remove = makeCommand(COMMAND_KIND.RemoveWorkoutExercise, { id: cardId('A') });
    expect(describeCommand(remove, model)).toMatchObject({
      message: { key: 'toast.workoutRemovedWarmUp' },
    });
    const undo = undoOf(run(model, remove));
    expect(setsOf(model)).toEqual(['Р0 ✓75×5']);
    run(model, undo);
    expect(model.getWorkoutSets([cardId('A')])).toEqual(before);
  });
});

it('a new exercise enters with its warm-up before its sets, and one of another type is refused with one', () => {
  const model = seeded('A', { A: { sets: FIVES } });
  const kg = (id: number, weight: number, reps: number) => ({
    id: testUuid(id),
    ...EMPTY_SET_VALUES,
    ...weightIn(weight, 'kg'),
    reps,
  });
  const add = (letter: string, exercise: NamedExercise) =>
    makeCommand(COMMAND_KIND.AddWorkoutExercise, {
      id: cardId(letter),
      workoutId: TEST_ID.Workout,
      ...exercise,
      numbersFrom: null,
      sets: [kg(900, 100, 5)],
      warmUp: [kg(901, 50, 10), kg(902, 75, 5)],
    });
  const plank = { exerciseSlug: PLANK.slug, exerciseId: null };
  expect(model.execute(add('C', plank))).toEqual({ ok: false, refusal: 'value_not_recorded' });
  run(model, add('B', { exerciseSlug: null, exerciseId: TEST_ID.Exercise }));
  expect(setsOf(model, 'B')).toEqual(['Р0 50×10', 'Р1 75×5', '0 100×5']);
});

describe('a superset with a warm-up in both', () => {
  const PAIR = { sets: FIVES.slice(0, 2), warmUp: WARM };
  const pair = () => seeded('[AB]', { A: PAIR, B: PAIR });
  const cardsNow = (model: MemoryModel) => {
    const cards = model.getWorkoutExercises(TEST_ID.Workout);
    const sets = model.getWorkoutSets(cards.map(({ id }) => id));
    const timer = model.getCurrentTimer();
    return turnCardsOf(
      cards.map((card) => ({
        ...card,
        sets: sets.filter(({ workoutExerciseId }) => workoutExerciseId === card.id),
      })),
      { restSetIds: timer === null ? [] : [timer.setId], sets },
    );
  };
  /** Of the rest that runs, its planned seconds; null: none runs. */
  const restOf = (timer: CurrentTimer | null, second: number) =>
    timer?.restEndsAt
      ? (Date.parse(timer.restEndsAt) - Date.parse(testIsoAt(second))) / 1000
      : null;
  /** Each set as its turn comes, with the rest after it: 60 is of A and of a round, 120 of B. */
  const doneInTurn = (model: MemoryModel, first = 0) => {
    const seen: [string | null, number | null][] = [];
    for (let second = first; ; second += 200) {
      const turn = turnNow(cardsNow(model));
      if (turn === null) return seen;
      const name = nameOf(turn.setId);
      if (name === null || seen.length > NAMES.length) throw new Error('no such set');
      done(model, name, second);
      seen.push([name, restOf(model.getCurrentTimer(), second)]);
    }
  };

  it('all of A, all of B, then the rounds, with the rest of each', () => {
    expect(doneInTurn(pair())).toEqual([
      ['Aw0', 60],
      ['Aw1', null],
      ['Bw0', 120],
      ['Bw1', 120],
      ['A0', null],
      ['B0', 60],
      ['A1', null],
      ['B1', null],
    ]);
  });

  it('A was skipped: the warm-up of B is still before the rounds, which go on after A', () => {
    const model = pair();
    done(model, 'A0', 0);
    expect(model.getCurrentTimer()).toBeNull();
    expect(doneInTurn(model, 200)).toEqual([
      ['Bw0', 120],
      ['Bw1', 120],
      ['B0', 60],
      ['A1', null],
      ['B1', null],
    ]);
  });

  it('a warm-up only of A leads to its own first set, with its own rest', () => {
    const model = seeded('[AB]', { A: PAIR, B: { sets: PAIR.sets } });
    expect(doneInTurn(model).slice(0, 4)).toEqual([
      ['Aw0', 60],
      ['Aw1', 60],
      ['A0', null],
      ['B0', 60],
    ]);
  });

  it('opens at the first warm-up there is to do, a new one too though A is begun', () => {
    const model = seeded('[AB]C', { A: PAIR, B: PAIR, C: { sets: FIVES } });
    done(model, 'A0', 0);
    const cards = cardsNow(model);
    expect(nameOf(turnInBlock(cards, cardId('A'))?.setId)).toBe('Bw0');
    expect(nameOf(firstTurnInBlock(cards, cardId('A'))?.setId)).toBe('Bw0');
  });
});
