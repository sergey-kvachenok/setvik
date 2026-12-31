import { describe, expect, it } from 'vitest';

import { EMPTY_SET_VALUES, newSet } from '../../exercise/set-editor';
import { chosenOwnStep, chosenStep, NO_OWN_STEP } from '../../exercise/step-change';
import { EXERCISE_TYPE, type SetTimerMode } from '../../model/exercise-constants';
import { TABLE_NAME } from '../../model/row-change-tables';
import {
  createMemoryModel,
  CYCLING,
  DEADLIFT,
  inverseOf,
  JUMP_ROPE,
  makeArchivedExercise,
  makeArchivedGroup,
  makeCatalog,
  makeCommand,
  makeExercise,
  makeExerciseEdits,
  makeExerciseForm,
  makeFinishedWorkout,
  makeSettings,
  makeWorkout,
  makeWorkoutExercise,
  PLANK,
  SQUAT,
  TEST_DAY,
  TEST_ID,
  testIsoAt,
  testUuid,
  ownChangesOf,
} from '../../testing';
import type { PayloadOf } from '../command';
import { parseCommand } from '../command';
import { COMMAND_KIND } from '../vocabulary';

const { Workouts, WorkoutExercises, WorkoutSets, Exercises, UserSettings } = TABLE_NAME;
const CATALOG = makeCatalog(1, SQUAT, DEADLIFT, PLANK, JUMP_ROPE, CYCLING);
const refused = (refusal: string) => ({ ok: false, refusal });

const modelOf = (seed: Parameters<typeof createMemoryModel>[0] = {}) =>
  createMemoryModel({ [UserSettings]: [makeSettings()], ...seed }, CATALOG);

const start = (id: string = TEST_ID.Workout) =>
  makeCommand(COMMAND_KIND.StartWorkout, { id, startedAt: testIsoAt(-1), localDay: TEST_DAY });

type Added = PayloadOf<typeof COMMAND_KIND.AddWorkoutExercise>;
const startSet = (n: number, values: Partial<Added['sets'][number]> = {}) => ({
  id: testUuid(n),
  ...EMPTY_SET_VALUES,
  ...values,
});
const add = (id: string, card: Partial<Added>) =>
  makeCommand(COMMAND_KIND.AddWorkoutExercise, {
    id,
    workoutId: TEST_ID.Workout,
    exerciseSlug: null,
    exerciseId: null,
    numbersFrom: null,
    warmUp: [],
    sets: [startSet(300)],
    ...card,
  });

describe('StartWorkout', () => {
  it('writes a workout that runs since the given time', () => {
    const model = modelOf();
    expect(model.execute(start()).ok).toBe(true);
    expect(model.rows(Workouts)).toMatchObject([
      {
        id: TEST_ID.Workout,
        state: 'running',
        startedAt: '2026-01-05T09:59:59.000Z',
        finishedAt: null,
        localDay: '2026-01-05',
      },
    ]);
  });

  it('is refused while another one runs, and not after a finished one', () => {
    const running = modelOf({ [Workouts]: [makeWorkout()] });
    expect(running.execute(start(testUuid(100)))).toEqual(refused('active_workout_exists'));
    expect(running.execute(start())).toEqual(refused('workout_exists'));
    const finished = modelOf({ [Workouts]: [makeFinishedWorkout()] });
    expect(finished.execute(start(testUuid(100))).ok).toBe(true);
  });
});

describe('AddWorkoutExercise', () => {
  const added = (command: ReturnType<typeof add>, seed: Parameters<typeof modelOf>[0] = {}) => {
    const model = modelOf({ [Workouts]: [makeWorkout()], ...seed });
    const result = model.execute(command);
    return { model, result };
  };

  it('puts an own exercise into the workout as the library has it', () => {
    const own = makeExercise({ ownWeightStep: 7.5, usesOwnWeightStep: true, weightStepUnit: 'kg' });
    const { model } = added(
      add(TEST_ID.WorkoutExercise, {
        exerciseId: TEST_ID.Exercise,
        numbersFrom: 'last',
        sets: [startSet(300, { weight: 60, weightUnit: 'kg', reps: 8 }), startSet(301)],
      }),
      { [Exercises]: [own] },
    );
    expect(model.rows(WorkoutExercises)).toEqual([
      {
        id: TEST_ID.WorkoutExercise,
        workoutId: TEST_ID.Workout,
        position: 0,
        isWithPrevious: false,
        exerciseSlug: null,
        exerciseId: TEST_ID.Exercise,
        programExerciseId: null,
        replacedProgramExerciseId: null,
        isWeightHintAnswered: false,
        type: 'weight_reps',
        recordsDistance: false,
        recordsTime: false,
        recordsReps: false,
        weightUnit: 'kg',
        distanceUnit: 'km',
        // What applies once the own step is not chosen: no equipment.
        weightStep: 2.5,
        ownWeightStep: 7.5,
        usesOwnWeightStep: true,
        // The app's, as the exercise has none of its own.
        restSec: 90,
        timerMode: 'planned',
        // The library says nothing of them.
        sides: 'together',
        numbersFrom: 'last',
      },
    ]);
    const common = { workoutExerciseId: TEST_ID.WorkoutExercise, doneAt: null };
    expect(model.rows(WorkoutSets)).toMatchObject([
      { ...common, id: testUuid(300), position: 0, weight: 60, distance: null, reps: 8 },
      { ...common, id: testUuid(301), position: 1, weight: null, distance: null, reps: null },
    ]);
  });

  it.each([
    [null, 120],
    [45, 45],
    [0, 0],
  ])('takes the rest of the exercise along, or the one of the app (%s)', (restSec, kept) => {
    const own = makeExercise({ restSec });
    const model = modelOf({
      [Workouts]: [makeWorkout()],
      [Exercises]: [own],
      [UserSettings]: [makeSettings({ defaultRestSec: 120 })],
    });
    expect(model.execute(add(testUuid(200), { exerciseId: own.id })).ok).toBe(true);
    // Neither moves the one the card has.
    model.commit([
      { table: Exercises, op: 'upsert', id: own.id, row: { ...own, restSec: 300 } },
      { table: UserSettings, op: 'update', id: 'phone', patch: { defaultRestSec: 300 } },
    ]);
    expect(model.rows(WorkoutExercises)).toMatchObject([{ restSec: kept }]);
  });

  it('reads the start values in the units and the step of the exercise', () => {
    const own = makeExercise({ weightUnit: 'lb' });
    const sets = [100, 102.5].map((weight, at) =>
      startSet(300 + at, { weight, weightUnit: 'kg', reps: 5 }),
    );
    const { model } = added(add(testUuid(200), { exerciseId: TEST_ID.Exercise, sets }), {
      [Exercises]: [own],
    });
    expect(model.rows(WorkoutExercises)).toMatchObject([{ weightUnit: 'lb', weightStep: 5 }]);
    expect(model.rows(WorkoutSets).map(({ weight }) => weight)).toEqual([220, 225]);
  });

  it('puts a catalog exercise in, as the user edited it', () => {
    const plain = added(add(testUuid(200), { exerciseSlug: DEADLIFT.slug })).model;
    expect(plain.rows(WorkoutExercises)).toMatchObject([
      { exerciseSlug: 'deadlift', exerciseId: null, type: 'weight_reps', weightStep: 2.5 },
    ]);
    const edits = makeExerciseEdits({
      exerciseSlug: DEADLIFT.slug,
      type: 'bodyweight',
      weightUnit: 'lb',
      weightStep: 1,
      weightStepUnit: 'lb',
    });
    const sets = [startSet(300, { weight: -10, weightUnit: 'lb', reps: 6 })];
    const edited = added(add(testUuid(200), { exerciseSlug: DEADLIFT.slug, sets }), {
      [TABLE_NAME.ExerciseEdits]: [edits],
    }).model;
    expect(edited.rows(WorkoutExercises)).toMatchObject([
      { type: 'bodyweight', weightUnit: 'lb', weightStep: 1, usesOwnWeightStep: false },
    ]);
    expect(edited.rows(WorkoutSets)).toMatchObject([{ weight: -10, reps: 6 }]);
  });

  it('puts cardio that records a distance only in, in the unit of the app', () => {
    const sets = [startSet(300, { distance: 5, distanceUnit: 'km' })];
    const { model } = added(add(testUuid(200), { exerciseSlug: CYCLING.slug, sets }), {
      [UserSettings]: [makeSettings({ distanceUnit: 'mi' })],
    });
    expect(model.rows(WorkoutExercises)).toMatchObject([
      { type: 'cardio', recordsDistance: true, recordsTime: false, distanceUnit: 'mi' },
    ]);
    expect(model.rows(WorkoutSets)).toMatchObject([{ distance: 3.1, weight: null }]);
  });

  it('puts exercises with a time in, with the time of each set and what their timer does', () => {
    const plank = added(
      add(testUuid(200), { exerciseSlug: PLANK.slug, sets: [startSet(300, { timeSec: 45 })] }),
    ).model;
    expect(plank.rows(WorkoutExercises)).toMatchObject([{ type: 'time', timerMode: 'planned' }]);
    expect(plank.rows(WorkoutSets)).toMatchObject([{ timeSec: 45, reps: null, doneAt: null }]);
    const edits = makeExerciseEdits({
      exerciseSlug: JUMP_ROPE.slug,
      type: null,
      timerMode: 'until_stopped',
    });
    const sets = [startSet(300, { timeSec: 600, reps: 80 })];
    const rope = added(add(testUuid(200), { exerciseSlug: JUMP_ROPE.slug, sets }), {
      [TABLE_NAME.ExerciseEdits]: [edits],
    }).model;
    expect(rope.rows(WorkoutExercises)).toMatchObject([
      { type: 'cardio', recordsTime: true, recordsReps: true, timerMode: 'until_stopped' },
    ]);
    expect(rope.rows(WorkoutSets)).toMatchObject([{ timeSec: 600, reps: 80 }]);
  });

  it('refuses a start number out of its bounds, and leaves out one the exercise does not record', () => {
    const own = makeExercise();
    const addSet = (values: Parameters<typeof startSet>[1]) =>
      added(add(testUuid(200), { exerciseId: TEST_ID.Exercise, sets: [startSet(300, values)] }), {
        [Exercises]: [own],
      });
    const heavy = addSet({ weight: 1500, weightUnit: 'kg', reps: 5 });
    expect(heavy.result).toEqual(refused('value_not_recorded'));
    expect(heavy.model.rows(WorkoutExercises)).toEqual([]);
    const { model } = addSet({ distance: 5, distanceUnit: 'km', reps: 5 });
    expect(model.rows(WorkoutSets)).toMatchObject([{ distance: null, reps: 5 }]);
  });

  it('adds after the last card, the same exercise again too', () => {
    const model = modelOf({ [Workouts]: [makeWorkout()], [Exercises]: [makeExercise()] });
    for (const [at, exercise] of [
      { exerciseId: TEST_ID.Exercise },
      { exerciseSlug: SQUAT.slug },
      { exerciseId: TEST_ID.Exercise },
    ].entries()) {
      const command = add(testUuid(200 + at), { ...exercise, sets: [startSet(300 + at)] });
      expect(model.execute(command).ok).toBe(true);
    }
    expect(
      model
        .getWorkoutExercises(TEST_ID.Workout)
        .map(({ position, exerciseId, exerciseSlug }) => [position, exerciseId ?? exerciseSlug]),
    ).toEqual([
      [0, TEST_ID.Exercise],
      [1, 'squat'],
      [2, TEST_ID.Exercise],
    ]);
  });

  it('leaves the card as it was when the library and the settings change', () => {
    const model = modelOf({ [Workouts]: [makeWorkout()], [Exercises]: [makeExercise()] });
    const run = (command: Parameters<typeof model.execute>[0]) => {
      expect(model.execute(command).ok).toBe(true);
    };
    const sets = [startSet(300, { weight: 60, weightUnit: 'kg', reps: 8 })];
    run(add(TEST_ID.WorkoutExercise, { exerciseId: TEST_ID.Exercise, sets }));
    const settings = {
      type: 'weight_reps',
      weightUnit: 'kg',
      weightStep: 2.5,
      ownWeightStep: null,
      usesOwnWeightStep: false,
      distanceUnit: 'km',
    };
    expect(model.rows(WorkoutExercises)).toMatchObject([settings]);
    run(
      makeCommand(
        COMMAND_KIND.SaveExercise,
        makeExerciseForm({
          type: 'bodyweight',
          weightUnit: 'lb',
          weightStep: 1,
          weightStepUnit: 'lb',
          sets: [newSet(TEST_ID.ExerciseSet), newSet(testUuid(302))],
        }),
      ),
    );
    run(makeCommand(COMMAND_KIND.UpdateSettings, { weightUnit: 'lb', distanceUnit: 'mi' }));
    expect(model.rows(Exercises)).toMatchObject([{ type: 'bodyweight', weightUnit: 'lb' }]);
    expect(model.rows(WorkoutExercises)).toMatchObject([settings]);
    expect(model.rows(WorkoutSets)).toMatchObject([{ id: testUuid(300), weight: 60, reps: 8 }]);
  });

  it.each([
    [
      'of an unknown workout',
      { workoutId: testUuid(199), exerciseSlug: 'squat' },
      {},
      'workout_not_found',
    ],
    [
      'of a finished one',
      { exerciseSlug: 'squat' },
      { [Workouts]: [makeFinishedWorkout()] },
      'workout_finished',
    ],
    ['of an unknown own exercise', { exerciseId: testUuid(61) }, {}, 'exercise_not_found'],
    ['of an unknown catalog one', { exerciseSlug: 'none' }, {}, 'catalog_exercise_not_found'],
    [
      'of one in the archive',
      { exerciseSlug: 'squat' },
      { [TABLE_NAME.ArchivedExercises]: [makeArchivedExercise()] },
      'exercise_archived',
    ],
    [
      'of one whose group is in the archive',
      { exerciseId: TEST_ID.Exercise },
      {
        [Exercises]: [makeExercise({ muscleGroup: 'chest' })],
        [TABLE_NAME.ArchivedGroups]: [
          makeArchivedGroup({ muscleGroup: 'chest', ownGroupId: null }),
        ],
      },
      'group_archived',
    ],
  ])('is refused %s', (_name, card, seed, reason) => {
    const { model, result } = added(add(testUuid(200), card), seed);
    expect(result).toEqual(refused(reason));
    expect(model.rows(WorkoutExercises)).toEqual([]);
  });

  it('takes one exercise, and sets with the unit of each number', () => {
    const wrong: Partial<Added>[] = [
      {},
      { exerciseSlug: 'squat', exerciseId: TEST_ID.Exercise },
      { exerciseSlug: 'squat', sets: [] },
      { exerciseSlug: 'squat', sets: [startSet(300), startSet(300)] },
      { exerciseSlug: 'squat', sets: [startSet(300, { weight: 60 })] },
    ];
    for (const card of wrong) expect(parseCommand(add(testUuid(200), card)).ok).toBe(false);
  });
});

describe('ChangeWorkoutWeightStep', () => {
  const CARD = { id: TEST_ID.WorkoutExercise };
  const withCard = (card: Parameters<typeof makeWorkoutExercise>[0] = {}) =>
    modelOf({
      [Workouts]: [makeWorkout()],
      [WorkoutExercises]: [makeWorkoutExercise(card), makeWorkoutExercise({ id: testUuid(200) })],
      [Exercises]: [makeExercise()],
    });
  const change = (choice: PayloadOf<typeof COMMAND_KIND.ChangeWorkoutWeightStep>['change']) =>
    makeCommand(COMMAND_KIND.ChangeWorkoutWeightStep, { ...CARD, change: choice });

  it('changes the step of that card only', () => {
    const model = withCard({ ownWeightStep: 7.5, usesOwnWeightStep: true });
    const before = model.domainState();
    const result = model.execute(change(chosenStep(1)));
    expect(ownChangesOf(result)).toHaveLength(1);
    expect(model.domainState()).toEqual({
      ...before,
      [WorkoutExercises]: before[WorkoutExercises].map((card) =>
        card.id === CARD.id ? { ...card, weightStep: 1, usesOwnWeightStep: false } : card,
      ),
    });
    expect(inverseOf(result)).toBeNull();
  });

  it('keeps the offered step under an own one, and returns to it once that is emptied', () => {
    const model = withCard({ weightStep: 1 });
    const steps = () => {
      const card = model.getWorkoutExercise(CARD.id);
      return [card?.weightStep, card?.ownWeightStep, card?.usesOwnWeightStep];
    };
    model.execute(change(chosenOwnStep(7.5)));
    expect(steps()).toEqual([1, 7.5, true]);
    model.execute(change(NO_OWN_STEP));
    expect(steps()).toEqual([1, null, false]);
  });

  it('is refused for a step that is not offered or too large, without a weight and once finished', () => {
    const wrong = refused('value_not_recorded');
    // 10 is offered in pounds only; 60 is within the bound of pounds only.
    expect(withCard().execute(change(chosenStep(10)))).toEqual(wrong);
    expect(withCard({ weightUnit: 'lb' }).execute(change(chosenStep(10))).ok).toBe(true);
    expect(withCard().execute(change(chosenOwnStep(60)))).toEqual(wrong);
    expect(withCard({ weightUnit: 'lb' }).execute(change(chosenOwnStep(60))).ok).toBe(true);
    const cardio = withCard({ type: EXERCISE_TYPE.Cardio, recordsDistance: true });
    expect(cardio.execute(change(chosenStep(1)))).toEqual(wrong);
    const model = withCard();
    const unknown = makeCommand(COMMAND_KIND.ChangeWorkoutWeightStep, {
      id: testUuid(299),
      change: chosenStep(1),
    });
    expect(model.execute(unknown)).toEqual(refused('workout_card_not_found'));
    const row = makeFinishedWorkout();
    model.commit([{ table: Workouts, op: 'upsert', id: row.id, row }]);
    expect(model.execute(change(chosenStep(1)))).toEqual(refused('workout_finished'));
  });
});

describe('ChangeWorkoutTimerMode', () => {
  const change = (timerMode: SetTimerMode, id: string = TEST_ID.WorkoutExercise) =>
    makeCommand(COMMAND_KIND.ChangeWorkoutTimerMode, { id, timerMode, changedAt: testIsoAt(0) });
  const timed = { type: EXERCISE_TYPE.Time } as const;
  const withCards = (card: Parameters<typeof makeWorkoutExercise>[0] = timed) =>
    modelOf({
      [Workouts]: [makeWorkout()],
      [WorkoutExercises]: [
        makeWorkoutExercise(card),
        makeWorkoutExercise({ ...timed, id: testUuid(200) }),
      ],
      [Exercises]: [makeExercise(timed)],
    });

  it('changes what the timer of that card does, and nothing in the library', () => {
    const model = withCards();
    const before = model.domainState();
    const result = model.execute(change('until_stopped'));
    expect(model.domainState()).toEqual({
      ...before,
      [WorkoutExercises]: before[WorkoutExercises].map((card) =>
        card.id === TEST_ID.WorkoutExercise ? { ...card, timerMode: 'until_stopped' } : card,
      ),
    });
    expect(inverseOf(result)).toBeNull();
  });

  it('is there for cardio with a time, and not for an exercise without one', () => {
    const jumpRope = withCards({ type: 'cardio', recordsTime: true, recordsReps: true });
    expect(jumpRope.execute(change('until_stopped')).ok).toBe(true);
    for (const card of [{}, { type: 'cardio', recordsDistance: true } as const]) {
      expect(withCards(card).execute(change('until_stopped'))).toEqual(
        refused('value_not_recorded'),
      );
    }
    expect(withCards().execute(change('planned', testUuid(299)))).toEqual(
      refused('workout_card_not_found'),
    );
  });
});
