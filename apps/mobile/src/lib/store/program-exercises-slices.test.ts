import { COMMAND_KIND } from '@setvik/shared/commands';
import { EMPTY_SET_VALUES, newSet, weightIn } from '@setvik/shared/exercise';
import { namedExerciseOf, NO_PROGRAM_DIFFERENCES, TABLE_NAME } from '@setvik/shared/model';
import {
  makeExerciseForm,
  PLANK,
  seededPick,
  TEST_DAY,
  TEST_ID,
  testIsoAt,
  testUuid,
} from '@setvik/shared/testing';
import { blocksOf, blockWith } from '@setvik/shared/workout';
import { describe, expect, it } from 'vitest';

import { countingDb } from '../db/testing/counting-db';
import type { AppState } from './app-state';
import { openSettingsDb } from './testing/harness';
import { expectProjected } from './testing/projected';
import { EXERCISES, runningApp, SLUGS } from './testing/running-app';

const {
  ProgramExercises,
  ProgramExerciseSets,
  ProgramWorkouts,
  Workouts,
  WorkoutExercises,
  WorkoutSets,
} = TABLE_NAME;
const LIBRARY = [...SLUGS, PLANK.slug, ...EXERCISES];
const LEGS = TEST_ID.ProgramWorkout;

/** An app with a program of `count` workouts, the first of LEGS, and with no workout that runs. */
const programApp = (count: number, db = openSettingsDb()) => {
  const h = runningApp(db);
  const { run } = h;
  run(COMMAND_KIND.CancelWorkout, { id: TEST_ID.Workout });
  run(COMMAND_KIND.CreateProgram, {
    id: TEST_ID.Program,
    name: 'Мой сплит',
    workout: { id: LEGS, name: 'Ноги А' },
  });
  for (let at = 1; at < count; at += 1) {
    run(COMMAND_KIND.AddProgramWorkout, {
      id: testUuid(300 + at),
      programId: TEST_ID.Program,
      name: `Тренировка ${String(at + 1)}`,
    });
  }
  const named = (key: string) =>
    namedExerciseOf(
      key,
      EXERCISES.some((own) => own === key),
    );
  const add = (n: number, programWorkoutId: string, key: string) =>
    run(COMMAND_KIND.AddProgramExercise, { id: testUuid(n), programWorkoutId, ...named(key) });
  const idsIn = (workoutId: string) => h.store.getState().programExerciseIds[workoutId] ?? [];
  /** Begins the workout with a set of each exercise, the ids of all from `n`; gives the id of the first set. */
  const start = (n: number, programWorkoutId: string): string => {
    const cards = idsIn(programWorkoutId).map((programExerciseId, at) => {
      const isTimed =
        h.store.getState().programExercises[programExerciseId]?.exerciseSlug === PLANK.slug;
      const values = isTimed ? { timeSec: 20 } : { ...weightIn(60, 'kg'), reps: 5 };
      const sets = [{ id: testUuid(n + 500 + at), ...EMPTY_SET_VALUES, ...values }];
      return { id: testUuid(n + 1 + at), programExerciseId, numbersFrom: null, warmUp: [], sets };
    });
    run(COMMAND_KIND.StartProgramWorkout, {
      id: testUuid(n),
      startedAt: testIsoAt(n),
      localDay: TEST_DAY,
      programWorkoutId,
      cards,
    });
    return testUuid(n + 500);
  };
  return { ...h, named, add, idsIn, start };
};
type App = ReturnType<typeof programApp>;

/** What the tables alone do not hold: places without gaps, a first one that is with none, one that is next. */
const expectWhole = (state: AppState): void => {
  const workouts = Object.values(state.programWorkouts);
  expect(workouts.filter(({ isNext }) => isNext)).toHaveLength(1);
  for (const { id } of workouts) {
    const rows = (state.programExerciseIds[id] ?? []).flatMap(
      (one) => state.programExercises[one] ?? [],
    );
    expect(rows.map(({ position }) => position)).toEqual(rows.map((_, place) => place));
    expect(rows[0]?.isWithPrevious ?? false).toBe(false);
  }
};

/** The exercises that are a superset with the one of `id`, it too. */
const togetherWith = (
  { programExercises }: AppState,
  ids: readonly string[],
  id: string,
): readonly string[] =>
  blockWith(blocksOf(ids.flatMap((one) => programExercises[one] ?? [])), id).map((row) => row.id);

describe('the exercises of program workouts in the store', () => {
  /** What has to come up among the random gestures of all the seeds. */
  const seen = new Map<string, number>();

  // The approved comparison of the point updates with the full projection (decisions/
  // deliberate-twins.md, "Store projection"), over gestures a fixed seed picks.
  const play = (seed: number): void => {
    const h = programApp(4);
    const { run } = h;
    const pick = seededPick(seed);
    const trained = new Set<string>();
    const any = <T>(of: readonly T[]): T | undefined => of[pick(Math.max(of.length, 1))];
    for (let step = 0; step < 80; step += 1) {
      const n = 10_000 + step * 1000;
      const before = h.store.getState();
      const workoutId = any(Object.keys(before.programWorkouts)) ?? LEGS;
      const ids = h.idsIn(workoutId);
      const id = any(ids);
      const other = any(ids.filter((one) => one !== id));
      const key =
        any(
          LIBRARY.filter((one) => one in before.exercises || !EXERCISES.some((own) => own === one)),
        ) ?? '';
      const isNext = before.programWorkouts[workoutId]?.isNext === true;
      const gestures: Readonly<Record<string, () => ReturnType<typeof run> | null>> = {
        add: () => h.add(n, workoutId, key),
        addAgain: () => h.add(n, workoutId, key),
        remove: () => (id === undefined ? null : run(COMMAND_KIND.RemoveProgramExercise, { id })),
        replace: () =>
          id === undefined
            ? null
            : run(COMMAND_KIND.ReplaceProgramExercise, {
                id: testUuid(n),
                replacedId: id,
                ...h.named(key),
                sets: Array.from({ length: pick(3) }, (_, at) => newSet(testUuid(n + 1 + at))),
              }),
        save: () => {
          const row = before.programExercises[id ?? ''];
          if (row === undefined) return null;
          const values = row.exerciseSlug === PLANK.slug ? { timeSec: 20 } : { reps: 5 };
          const sets = Array.from({ length: pick(3) }, (_, at) => ({
            id: testUuid(n + 1 + at),
            ...EMPTY_SET_VALUES,
            ...values,
            isCustomized: false,
          }));
          const restSec = [null, 60, 120][pick(3)] ?? null;
          const payload = { id: row.id, ...NO_PROGRAM_DIFFERENCES, restSec, sets };
          return run(COMMAND_KIND.SaveProgramExercise, payload);
        },
        order: () => {
          if (id === undefined || other === undefined) return null;
          // Those of a superset go together, and stand before the others of the one they come to.
          const moved = togetherWith(before, ids, id);
          const rest = ids.filter((one) => !moved.includes(one));
          const [first] = togetherWith(before, rest, other);
          const order = rest.flatMap((one) => (one === first ? [...moved, one] : [one]));
          if (moved.includes(other)) return null;
          return run(COMMAND_KIND.OrderProgramExercises, { programWorkoutId: workoutId, order });
        },
        join: () =>
          id === undefined || other === undefined || togetherWith(before, ids, id).includes(other)
            ? null
            : run(COMMAND_KIND.JoinProgramSuperset, { id, withId: other }),
        leave: () =>
          id === undefined || togetherWith(before, ids, id).length < 2
            ? null
            : run(COMMAND_KIND.LeaveProgramSuperset, { id }),
        next: () => (isNext ? null : run(COMMAND_KIND.MakeProgramWorkoutNext, { id: workoutId })),
        rename: () =>
          run(COMMAND_KIND.RenameProgramWorkout, { id: workoutId, name: `Имя ${String(step)}` }),
        deleteWorkout: () =>
          Object.keys(before.programWorkouts).length === 1
            ? null
            : run(COMMAND_KIND.DeleteProgramWorkout, { id: workoutId }),
        deleteExercise: () => {
          // One with a done set is not deleted (requirements 4.7).
          const [own] = EXERCISES;
          if (!(own in before.exercises) || trained.has(own)) return null;
          return run(COMMAND_KIND.DeleteExercise, { id: own });
        },
        saveInLibrary: () => {
          const own = before.exercises[EXERCISES[1]];
          if (own === undefined) return null;
          const type = own.type === 'bodyweight' ? 'weight_reps' : 'bodyweight';
          const sets = [newSet(testUuid(n)), newSet(testUuid(n + 1))];
          const form = { id: own.id, name: `Жим ${String(step)}`, type, sets } as const;
          const done = run(COMMAND_KIND.SaveExercise, makeExerciseForm(form));
          // It has an «Отменить» when it took the sets of a program.
          return done.inverse === null ? null : done;
        },
        finish: () => {
          if (ids.length === 0) return null;
          const setId = h.start(n, workoutId);
          expectProjected(h);
          // A set for time is recorded by its timer; such a workout is cancelled.
          if (before.programExercises[ids[0] ?? '']?.exerciseSlug === PLANK.slug) {
            run(COMMAND_KIND.CancelWorkout, { id: testUuid(n) });
            return null;
          }
          trained.add(before.programExercises[ids[0] ?? '']?.exerciseId ?? '');
          run(COMMAND_KIND.CompleteWorkoutSet, { id: setId, doneAt: testIsoAt(n + 1) });
          run(COMMAND_KIND.FinishWorkout, {
            id: testUuid(n),
            finishedAt: testIsoAt(n + 2),
            isLeft: false,
            lineup: null,
          });
          return null;
        },
      };
      const name = any(Object.keys(gestures)) ?? '';
      const done = gestures[name]?.() ?? null;
      if (done !== null || name === 'finish') seen.set(name, (seen.get(name) ?? 0) + 1);
      expectProjected(h);
      expectWhole(h.store.getState());
      if (done !== null && done.inverse !== null && pick(2) === 0) {
        run(done.inverse.kind, done.inverse.payload);
        expect(h.store.getState()).toEqual(before);
        expectProjected(h);
        seen.set('undone', (seen.get('undone') ?? 0) + 1);
      }
    }
  };

  it('point updates give what the full projection does, and «Отменить» the store as it was', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) play(seed);
    expect([...seen.keys()].sort()).toEqual(
      ['add', 'addAgain', 'deleteExercise', 'deleteWorkout', 'finish', 'join', 'leave', 'next']
        .concat('order', 'remove', 'rename', 'replace', 'save', 'saveInLibrary', 'undone')
        .sort(),
    );
  });
});

describe('the statements', () => {
  const PLACES = 60;
  /** What a gesture reads and writes in an app whose program workout has `count` exercises. */
  const statementsWith = (count: number, act: (app: App) => void): Record<string, number> => {
    const db = countingDb(openSettingsDb());
    const app = programApp(3, db);
    for (let at = 0; at < count; at += 1) {
      app.add(2000 + at, LEGS, LIBRARY[at % LIBRARY.length] ?? '');
    }
    // The first gesture on a table also reads its columns.
    act(app);
    app.run(COMMAND_KIND.CancelWorkout, { id: testUuid(50_000) });
    db.reset();
    app.start(60_000, LEGS);
    return db.byOp();
  };

  it('of a start are the same, however many the exercises', () => {
    const begin = (app: App) => void app.start(50_000, LEGS);
    const few = statementsWith(LIBRARY.length, begin);
    expect(statementsWith(PLACES, begin)).toEqual(few);
    expect(few).toMatchObject({
      [`insert ${Workouts}`]: 1,
      [`insert ${WorkoutExercises}`]: 1,
      [`insert ${WorkoutSets}`]: 1,
    });
    expect(few).not.toHaveProperty(`insert ${ProgramWorkouts}`);
    expect(few).not.toHaveProperty(`insert ${ProgramExercises}`);
  });
});

describe('a finish that writes the exercises to the program', () => {
  /** Of a workout of `count` exercises, all but the first replaced by another one and in another order. */
  const statementsOf = (count: number) => {
    const db = countingDb(openSettingsDb());
    const app = programApp(3, db);
    for (let at = 0; at < count; at += 1) app.add(2000 + at, LEGS, SLUGS[0]);
    const setId = app.start(50_000, LEGS);
    const sets = (n: number) =>
      [0, 1].map((at) => ({ id: testUuid(n + at), ...EMPTY_SET_VALUES, reps: 5 }));
    for (let at = 1; at < count; at += 1) {
      app.run(COMMAND_KIND.ReplaceWorkoutExercise, {
        id: testUuid(61_000 + at),
        replacedId: testUuid(50_001 + at),
        workoutId: testUuid(50_000),
        ...app.named(EXERCISES[0]),
        numbersFrom: null,
        warmUp: [],
        sets: sets(62_000 + at * 2),
      });
    }
    app.run(COMMAND_KIND.CompleteWorkoutSet, { id: setId, doneAt: testIsoAt(50_001) });
    const cards = app.store.getState().workoutExerciseIds[testUuid(50_000)] ?? [];
    app.run(COMMAND_KIND.OrderWorkoutExercises, {
      workoutId: testUuid(50_000),
      order: [...cards].reverse(),
    });
    const before = app.store.getState();
    const lineup = cards.map((cardId, at) => ({
      cardId,
      id: testUuid(63_000 + at),
      sets: sets(64_000 + at * 2).map((set) => ({ ...set, isCustomized: false })),
    }));
    db.reset();
    const { inverse } = app.run(COMMAND_KIND.FinishWorkout, {
      id: testUuid(50_000),
      finishedAt: testIsoAt(50_002),
      isLeft: false,
      lineup,
    });
    const finishing = db.byOp();
    expectProjected(app);
    expectWhole(app.store.getState());
    expect(app.idsIn(LEGS)).toEqual([
      ...lineup
        .slice(1)
        .map(({ id }) => id)
        .reverse(),
      testUuid(2000),
    ]);
    if (inverse === null) throw new Error('no «Отменить»');
    db.reset();
    app.run(inverse.kind, inverse.payload);
    const undoing = db.byOp();
    expect(app.store.getState()).toEqual(before);
    expectProjected(app);
    return { finishing, undoing };
  };

  it('is of as many statements, however many the exercises, and so is its «Отменить»', () => {
    const few = statementsOf(3);
    expect(statementsOf(40)).toEqual(few);
    expect(few.finishing).toMatchObject({
      [`insert ${ProgramExercises}`]: 1,
      [`insert ${ProgramExerciseSets}`]: 1,
    });
  });
});

describe('a delete with what differs in a program', () => {
  /** Two sets of its own for each of `count` exercises of a program workout. */
  const withOwnSets = (count: number, db: ReturnType<typeof countingDb>) => {
    const app = programApp(3, db);
    for (let at = 0; at < count; at += 1) {
      const id = testUuid(2000 + at);
      app.add(2000 + at, LEGS, SLUGS[at % SLUGS.length] ?? '');
      app.run(COMMAND_KIND.SaveProgramExercise, {
        id,
        ...NO_PROGRAM_DIFFERENCES,
        restSec: 60,
        sets: [0, 1].map((n) => ({
          id: testUuid(4000 + 2 * at + n),
          ...EMPTY_SET_VALUES,
          reps: 5,
          isCustomized: false,
        })),
      });
    }
    return app;
  };
  const statementsOf = (count: number) => {
    const db = countingDb(openSettingsDb());
    const app = withOwnSets(count, db);
    // The first gesture on a table also reads its columns.
    const first = app.run(COMMAND_KIND.DeleteProgramWorkout, { id: LEGS });
    if (first.inverse !== null) app.run(first.inverse.kind, first.inverse.payload);
    const before = app.store.getState();
    db.reset();
    const { inverse } = app.run(COMMAND_KIND.DeleteProgramWorkout, { id: LEGS });
    if (inverse !== null) app.run(inverse.kind, inverse.payload);
    expect(app.store.getState()).toEqual(before);
    expect(Object.keys(before.programExerciseSets)).toHaveLength(2 * count);
    return db.byOp();
  };

  it('is of as many statements as without, however many exercises and sets', () => {
    const few = statementsOf(4);
    expect(statementsOf(40)).toEqual(few);
    expect(few).toMatchObject({
      [`delete ${ProgramExerciseSets}`]: 1,
      [`insert ${ProgramExerciseSets}`]: 1,
    });
  });
});

describe('another type in the library', () => {
  const [own] = EXERCISES;
  /** What a save of another type reads and writes with the exercise at `count` places, each with two sets. */
  const statementsOf = (count: number) => {
    const db = countingDb(openSettingsDb());
    const app = programApp(3, db);
    const form = (type: 'bodyweight' | 'weight_reps') =>
      makeExerciseForm({ id: own, name: 'Жим', type, sets: [newSet(testUuid(900))] });
    // The first gesture on a table also reads its columns.
    app.run(COMMAND_KIND.SaveExercise, form('weight_reps'));
    for (let at = 0; at < count; at += 1) {
      app.add(2000 + at, LEGS, own);
      app.run(COMMAND_KIND.SaveProgramExercise, {
        id: testUuid(2000 + at),
        ...NO_PROGRAM_DIFFERENCES,
        restSec: 60,
        sets: [0, 1].map((n) => ({ ...newSet(testUuid(4000 + 2 * at + n)), reps: 5 + n })),
      });
    }
    const setId = app.start(60_000, LEGS);
    db.reset();
    const before = app.store.getState();
    const { inverse } = app.run(COMMAND_KIND.SaveExercise, form('bodyweight'));
    const saving = db.byOp();
    expectProjected(app);
    const saved = app.store.getState();
    if (inverse === null) throw new Error('no «Отменить»');
    db.reset();
    app.run(inverse.kind, inverse.payload);
    const undoing = db.byOp();
    expect(app.store.getState()).toEqual(before);
    expectProjected(app);
    const { programExercises, programExerciseSets, workoutExercises, workoutSets } = saved;
    expect(Object.keys(programExerciseSets)).toEqual([]);
    expect(Object.values(programExercises).every(({ restSec }) => restSec === 60)).toBe(true);
    // The workout that runs took its settings when the exercise entered it (requirements 3.2).
    expect(Object.values(workoutExercises).every(({ type }) => type === 'weight_reps')).toBe(true);
    expect(workoutSets[setId]).toMatchObject({ weight: 60, reps: 5 });
    return { saving, undoing };
  };

  it('writes to every program in as many statements, however many the places, and so does its «Отменить»', () => {
    const few = statementsOf(3);
    expect(statementsOf(40)).toEqual(few);
    expect(few).toMatchObject({
      saving: { [`insert ${ProgramExercises}`]: 1, [`delete ${ProgramExerciseSets}`]: 1 },
      undoing: { [`insert ${ProgramExercises}`]: 1, [`insert ${ProgramExerciseSets}`]: 1 },
    });
  });
});

describe('the gestures of a running workout', () => {
  it('neither read nor write a row of a program', () => {
    const db = countingDb(openSettingsDb());
    const app = programApp(3, db);
    for (const [at, key] of LIBRARY.entries()) app.add(2000 + at, LEGS, key);
    const setId = app.start(50_000, LEGS);
    const { programExercises, programWorkouts } = app.store.getState();
    db.reset();
    app.run(COMMAND_KIND.CompleteWorkoutSet, { id: setId, doneAt: testIsoAt(50_001) });
    expect(Object.keys(db.byOp()).filter((op) => op.includes('program'))).toEqual([]);
    expect(app.store.getState().programExercises).toBe(programExercises);
    expect(app.store.getState().programWorkouts).toBe(programWorkouts);
  });
});
