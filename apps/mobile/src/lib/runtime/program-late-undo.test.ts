import { COMMAND_KIND } from '@setvik/shared/commands';
import { DEADLIFT, PLANK, SQUAT, TEST_ID, testUuid } from '@setvik/shared/testing';
import { describe, expect, it } from 'vitest';

import { expectKept } from './testing/expect-kept';
import { type StartedApp, startApp } from './testing/start-app';

// An «Отменить» applied after its list has changed, over the real SQLite, whose unique indexes the memory model of the
// commands' tests does not have (requirements 6.1, 6.2; decisions/commands.md).

const PROGRAM = TEST_ID.Program;
const [LEGS, UPPER, PULLS] = [TEST_ID.ProgramWorkout, testUuid(110), testUuid(111)];
const [SQUATS, LIFTS, PLANKS] = [testUuid(120), testUuid(121), testUuid(122)];

type Gesture = (app: StartedApp) => ReturnType<StartedApp['run']>;

const addWorkout =
  (id: string, name: string): Gesture =>
  ({ run }) =>
    run({ kind: COMMAND_KIND.AddProgramWorkout, payload: { id, programId: PROGRAM, name } });
const makeNext =
  (id: string): Gesture =>
  ({ run }) =>
    run({ kind: COMMAND_KIND.MakeProgramWorkoutNext, payload: { id } });
const removeWorkout =
  (id: string): Gesture =>
  ({ run }) =>
    run({ kind: COMMAND_KIND.DeleteProgramWorkout, payload: { id } });
const orderWorkouts =
  (...order: string[]): Gesture =>
  ({ run }) =>
    run({ kind: COMMAND_KIND.OrderProgramWorkouts, payload: { programId: PROGRAM, order } });
const add =
  (id: string, exerciseSlug: string): Gesture =>
  ({ run }) =>
    run({
      kind: COMMAND_KIND.AddProgramExercise,
      payload: { id, programWorkoutId: LEGS, exerciseSlug, exerciseId: null },
    });
const join =
  (id: string, withId: string): Gesture =>
  ({ run }) =>
    run({ kind: COMMAND_KIND.JoinProgramSuperset, payload: { id, withId } });
const removeExercise =
  (id: string): Gesture =>
  ({ run }) =>
    run({ kind: COMMAND_KIND.RemoveProgramExercise, payload: { id } });
const replace =
  (replacedId: string, id: string): Gesture =>
  ({ run }) =>
    run({
      kind: COMMAND_KIND.ReplaceProgramExercise,
      payload: { id, replacedId, exerciseSlug: SQUAT.slug, exerciseId: null, sets: [] },
    });
const orderExercises =
  (...order: string[]): Gesture =>
  ({ run }) =>
    run({ kind: COMMAND_KIND.OrderProgramExercises, payload: { programWorkoutId: LEGS, order } });

/** Three workouts, «Ноги А» the next one, with a superset of the second and the third of its exercises. */
const arranged = (): StartedApp => {
  const app = startApp();
  app.run({
    kind: COMMAND_KIND.CreateProgram,
    payload: { id: PROGRAM, name: 'Мой сплит', workout: { id: LEGS, name: 'Ноги А' } },
  });
  for (const gesture of [
    addWorkout(UPPER, 'Верх А'),
    addWorkout(PULLS, 'Тяга'),
    add(SQUATS, SQUAT.slug),
    add(LIFTS, DEADLIFT.slug),
    add(PLANKS, PLANK.slug),
    join(LIFTS, PLANKS),
  ])
    gesture(app);
  return app;
};

const byPlace = (a: { readonly position: number }, b: { readonly position: number }) =>
  a.position - b.position;
/** The workouts in their order, the next one marked; their places are 0..n-1, and a restart reads the same. */
const circleOf = (app: StartedApp): readonly string[] => {
  const rows = Object.values(app.state().programWorkouts).toSorted(byPlace);
  expect(rows.map(({ position }) => position)).toEqual(rows.map((_, at) => at));
  expectKept(app, {});
  return rows.map(({ name, isNext }) => (isNext ? `${name} *` : name));
};
const LETTER: Readonly<Record<string, string>> = {
  [SQUATS]: 'squats',
  [LIFTS]: 'lifts',
  [PLANKS]: 'planks',
};
/** The exercises of «Ноги А» the same way, those of a superset with «+» before each that goes with the one over it. */
const exercisesOf = (app: StartedApp): readonly string[] => {
  const rows = Object.values(app.state().programExercises).toSorted(byPlace);
  expect(rows.map(({ position }) => position)).toEqual(rows.map((_, at) => at));
  expectKept(app, {});
  return rows.map(({ id, isWithPrevious }) => `${isWithPrevious ? '+' : ''}${LETTER[id] ?? 'new'}`);
};

/** `act`, then the rest, then the «Отменить» of `act`. */
const undoneLate = (act: Gesture, ...since: readonly Gesture[]): StartedApp => {
  const app = arranged();
  const { inverse } = act(app);
  if (inverse === null) throw new Error('no «Отменить»');
  for (const gesture of since) gesture(app);
  app.run(inverse);
  return app;
};

describe('a late «Отменить»', () => {
  it.each<[string, string, readonly Gesture[], readonly string[]]>([
    ['nothing since: it is next again', LEGS, [], ['Ноги А *', 'Верх А', 'Тяга']],
    [
      'another one made next: that one stays',
      LEGS,
      [makeNext(PULLS)],
      ['Ноги А', 'Верх А', 'Тяга *'],
    ],
    [
      'one more added',
      LEGS,
      [addWorkout(testUuid(112), 'Ещё')],
      ['Ноги А *', 'Верх А', 'Тяга', 'Ещё'],
    ],
    ['another order', LEGS, [orderWorkouts(PULLS, UPPER)], ['Ноги А *', 'Тяга', 'Верх А']],
    ['a shorter list: it is the last', PULLS, [removeWorkout(UPPER)], ['Ноги А *', 'Тяга']],
    ['the next one deleted as well', PULLS, [removeWorkout(LEGS)], ['Верх А *', 'Тяга']],
    ['the one that was next after it deleted', LEGS, [removeWorkout(UPPER)], ['Ноги А', 'Тяга *']],
  ])('of a deleted workout, %s', (_name, id, since, circle) => {
    const app = undoneLate(removeWorkout(id), ...since);
    expect(circleOf(app)).toEqual(circle);
  });

  it.each<[string, Gesture, readonly Gesture[]]>([
    [
      'the others were put in another order since',
      makeNext(PULLS),
      [orderWorkouts(LEGS, PULLS, UPPER)],
    ],
    ['another one was made next since', makeNext(PULLS), [makeNext(UPPER)]],
  ])('of «Сделать следующей»: %s', (_name, act, since) => {
    expect(circleOf(undoneLate(act, ...since))[0]).toBe('Ноги А *');
  });

  it.each<[string, Gesture, readonly Gesture[], readonly string[]]>([
    ['removed, nothing since', removeExercise(LIFTS), [], ['squats', 'lifts', '+planks']],
    [
      'removed, the others in another order',
      removeExercise(LIFTS),
      [orderExercises(PLANKS, SQUATS)],
      ['lifts', '+planks', 'squats'],
    ],
    [
      'removed, a shorter list',
      removeExercise(PLANKS),
      [removeExercise(SQUATS)],
      ['lifts', '+planks'],
    ],
    [
      'removed, its superset gone too',
      removeExercise(PLANKS),
      [removeExercise(LIFTS)],
      ['squats', 'planks'],
    ],
    [
      'removed, an empty list',
      removeExercise(PLANKS),
      [removeExercise(LIFTS), removeExercise(SQUATS)],
      ['planks'],
    ],
    [
      'replaced, the others in another order: at its own place',
      replace(SQUATS, testUuid(125)),
      [orderExercises(LIFTS, PLANKS, testUuid(125))],
      ['squats', 'lifts', '+planks'],
    ],
    [
      'joined, one of them removed',
      join(SQUATS, LIFTS),
      [removeExercise(PLANKS)],
      ['squats', 'lifts'],
    ],
  ])('of an exercise %s', (_name, act, since, list) => {
    expect(exercisesOf(undoneLate(act, ...since))).toEqual(list);
  });
});
