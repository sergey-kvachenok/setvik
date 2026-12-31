import { describe, expect, it } from 'vitest';

import { chosenStep } from '../../exercise/step-change';
import { TABLE_NAME } from '../../model/row-change-tables';
import type { WorkoutExercise, WorkoutSet } from '../../model/workout';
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
import { type Command, parseCommand } from '../command';
import { COMMAND_KIND } from '../vocabulary';

// The set with a time in the commands of a workout: the examples of requirements 5.4. The times are seconds since
// TEST_NOW; «Старт» is at 0 unless a test says otherwise, so the time of the set begins at 5.

const { UserSettings, Exercises, Workouts, WorkoutExercises, WorkoutSets, EndedRest } = TABLE_NAME;
const refused = (refusal: string) => ({ ok: false, refusal });

const [PLANK, SQUAT] = [testUuid(200), testUuid(201)];
const EXERCISE = [testUuid(160), testUuid(161)] as const;
/** The sets of the plank, and those of the squat. */
const [FIRST, SECOND, THIRD] = [testUuid(300), testUuid(301), testUuid(302)];
const [LIFT, NEXT_LIFT] = [testUuid(310), testUuid(311)];

type Given = {
  readonly plank?: Partial<WorkoutExercise>;
  readonly first?: Partial<WorkoutSet>;
  /** The planned time of each set of the plank. */
  readonly planned?: readonly [number | null, number | null, number | null];
  readonly isRestOn?: boolean;
  /** The second exercise has a time too. */
  readonly areBothTimed?: boolean;
};

/** A running workout of a plank, 3 × 0:20 with a rest of 1:30, and of a squat, 2 × 80×8. */
const workoutOf = ({
  plank = {},
  first = {},
  planned = [20, 20, 20],
  isRestOn = true,
  areBothTimed = false,
}: Given = {}): MemoryModel =>
  createMemoryModel({
    [UserSettings]: [makeSettings({ restTimerEnabled: isRestOn })],
    [Exercises]: EXERCISE.map((id) => makeExercise({ id })),
    [Workouts]: [makeWorkout()],
    [WorkoutExercises]: [
      makeWorkoutExercise({ id: PLANK, exerciseId: EXERCISE[0], type: 'time', ...plank }),
      makeWorkoutExercise({
        id: SQUAT,
        exerciseId: EXERCISE[1],
        position: 1,
        ...(areBothTimed && { type: 'time' }),
      }),
    ],
    [WorkoutSets]: [
      ...[FIRST, SECOND, THIRD].map((id, position) =>
        makeWorkoutSet({
          id,
          workoutExerciseId: PLANK,
          position,
          timeSec: planned[position] ?? null,
          ...(position === 0 && first),
        }),
      ),
      ...[LIFT, NEXT_LIFT].map((id, position) =>
        makeWorkoutSet({
          id,
          workoutExerciseId: SQUAT,
          position,
          ...(areBothTimed ? { timeSec: 60 } : { weight: 80, reps: 8 }),
        }),
      ),
    ],
  });

const run = (model: MemoryModel, command: Command) => {
  const result = model.execute(command);
  if (!result.ok) throw new Error(`refused: ${result.refusal}`);
  return result;
};
const start = (id: string = FIRST, at = 0) =>
  makeCommand(COMMAND_KIND.StartTimedSet, { id, startedAt: testIsoAt(at) });
const end = (at: number, id: string = FIRST) =>
  makeCommand(COMMAND_KIND.EndTimedSet, { id, endedAt: testIsoAt(at) });
const switchTo = (timerMode: WorkoutExercise['timerMode'], at: number) =>
  makeCommand(COMMAND_KIND.ChangeWorkoutTimerMode, {
    id: PLANK,
    timerMode,
    changedAt: testIsoAt(at),
  });
const complete = (id: string, at: number) =>
  makeCommand(COMMAND_KIND.CompleteWorkoutSet, { id, doneAt: testIsoAt(at) });
const begin = (setId: string, at: number) =>
  makeCommand(COMMAND_KIND.EndRest, { setId, endedAt: testIsoAt(at), goesOn: true });
const edit = (id: string, numbers: Partial<WorkoutSet>) =>
  makeCommand(COMMAND_KIND.EditWorkoutSet, { id, ...numbers });
const remove = (id: string) => makeCommand(COMMAND_KIND.DeleteWorkoutSet, { id });
const drop = (at: 0 | 1) => makeCommand(COMMAND_KIND.DeleteExercise, { id: EXERCISE[at] });
const undoOf = (result: ReturnType<MemoryModel['execute']>): Command => {
  const undo = inverseOf(result);
  if (undo === null) throw new Error('no inverse');
  return undo;
};
/** The time of a set, and when it was done. */
const doneOf = (model: MemoryModel, id: string) => {
  const { timeSec, doneAt } = model.getWorkoutSet(id) ?? {};
  return [timeSec, doneAt];
};
const restOf = (model: MemoryModel, id: string) => {
  const { restBeforeSec, isRestApproximate } = model.getWorkoutSet(id) ?? {};
  return [restBeforeSec, isRestApproximate];
};
const running = (model: MemoryModel) => model.getCurrentTimer()?.setStartsAt;

describe('«Старт»', () => {
  it('begins the time after 5 seconds of «Приготовьтесь», and writes nothing else', () => {
    const model = workoutOf();
    const before = model.domainState();
    expect(inverseOf(run(model, start()))).toBeNull();
    expect(model.domainState()).toEqual({
      ...before,
      current_timer: [
        {
          id: 'phone',
          setId: FIRST,
          restEndsAt: null,
          setStartsAt: '2026-01-05T10:00:05.000Z',
          goesOn: true,
        },
      ],
    });
  });

  it('ends the rest that runs, exact, and the set records it', () => {
    const model = workoutOf();
    run(model, complete(LIFT, 0));
    run(model, complete(NEXT_LIFT, 2));
    // The rest after the squat locks the plank until it ends.
    expect(model.execute(start(FIRST, 40))).toEqual(refused('workout_card_locked'));
    run(model, begin(NEXT_LIFT, 40));
    run(model, start(FIRST, 100));
    expect(model.rows(EndedRest)).toMatchObject([{ setId: NEXT_LIFT, endedAt: testIsoAt(40) }]);
    run(model, end(125));
    expect(restOf(model, FIRST)).toEqual([38, false]);
    run(model, start(SECOND, 200));
    // The rest after the first set of the plank began when that one was done, at 125.
    expect(model.rows(EndedRest)).toMatchObject([{ setId: FIRST, endedAt: testIsoAt(200) }]);
    run(model, end(225, SECOND));
    expect(restOf(model, SECOND)).toEqual([75, false]);
    expect(model.getEndedRest()).toBeNull();
  });

  it.each([
    ['of a set that is done', { first: { doneAt: testIsoAt(-9) } }, 'workout_set_done'],
    ['of one without a time', { planned: [null, 20, 20] }, 'workout_set_incomplete'],
    ['of an exercise without one', { plank: { type: 'bodyweight' } }, 'value_not_recorded'],
  ] as const)('%s is refused', (_name, given, refusal) => {
    expect(workoutOf(given).execute(start())).toEqual(refused(refusal));
  });

  it('a second one is refused, of the same set, of its exercise and of another', () => {
    const model = workoutOf({ areBothTimed: true });
    run(model, start());
    const before = model.domainState();
    expect(model.execute(start(FIRST, 0.1))).toEqual(refused('workout_set_runs'));
    expect(model.execute(start(SECOND, 1))).toEqual(refused('workout_set_locked'));
    expect(model.execute(start(LIFT, 1))).toEqual(refused('workout_card_locked'));
    expect(model.domainState()).toEqual(before);
  });
});

describe('«По таймеру»', () => {
  it('at 0 writes the planned time and begins the rest, the same row however late it is seen', () => {
    const rows = [25, 25.3, 3600].map((seenAt) => {
      const model = workoutOf();
      run(model, start());
      run(model, end(seenAt));
      expect(doneOf(model, FIRST)).toEqual([20, testIsoAt(25)]);
      // 1:30 after the set was done, not after that was seen.
      expect(model.getCurrentTimer()).toMatchObject({ setId: FIRST, restEndsAt: testIsoAt(115) });
      return model.domainState();
    });
    expect(rows[1]).toEqual(rows[0]);
    expect(rows[2]).toEqual(rows[0]);
  });

  it('«Стоп» writes the real time, and the next sets keep the plan: 0:08 of 0:20', () => {
    const model = workoutOf({ planned: [20, 20, null] });
    run(model, start());
    run(model, end(13.2));
    expect(doneOf(model, FIRST)).toEqual([8, testIsoAt(13.2)]);
    expect([SECOND, THIRD].map((id) => model.getWorkoutSet(id)?.timeSec)).toEqual([20, 20]);
  });
});

describe('«До остановки»', () => {
  const untilStopped = { timerMode: 'until_stopped' } as const;

  it('writes all the time: 2:00 planned and 0:36 more are 2:36', () => {
    const model = workoutOf({ plank: untilStopped, planned: [120, 120, null] });
    run(model, start());
    run(model, end(161));
    expect(doneOf(model, FIRST)).toEqual([156, testIsoAt(161)]);
    expect(model.getWorkoutSet(THIRD)?.timeSec).toBe(120);
  });

  it('the mode is the one at 0, not the one at «Старт»', () => {
    const model = workoutOf();
    run(model, start());
    run(model, switchTo('until_stopped', 10));
    run(model, end(45));
    expect(doneOf(model, FIRST)).toEqual([40, testIsoAt(45)]);

    run(model, start(SECOND, 100));
    run(model, switchTo('planned', 110));
    expect(running(model)).toBe(testIsoAt(105));
    run(model, end(130, SECOND));
    expect(doneOf(model, SECOND)).toEqual([20, testIsoAt(125)]);
  });

  it('switched to «По таймеру» past the plan is written at once with the time it took', () => {
    const model = workoutOf({ plank: untilStopped });
    run(model, start());
    run(model, switchTo('planned', 31.4));
    expect(doneOf(model, FIRST)).toEqual([26, testIsoAt(31.4)]);
    expect(model.getWorkoutExercise(PLANK)?.timerMode).toBe('planned');
    expect(model.getCurrentTimer()).toMatchObject({ setId: FIRST, restEndsAt: testIsoAt(121.4) });
  });
});

describe('«Стоп» that writes nothing', () => {
  it.each([
    ['while preparing', 3],
    ['before 5 seconds', 9.9],
    ['with a clock set back since', -60],
  ])('%s leaves the set to be done, and the rest before it for the next «Старт»', (_name, at) => {
    const model = workoutOf();
    run(model, complete(LIFT, -100));
    run(model, begin(LIFT, -60));
    const before = model.domainState();
    run(model, start());
    run(model, end(at));
    expect(model.domainState()).toEqual(before);
    run(model, start(FIRST, 20));
    run(model, end(45));
    expect(restOf(model, FIRST)).toEqual([40, false]);
  });

  it('at 5 seconds writes them', () => {
    const model = workoutOf();
    run(model, start());
    run(model, end(10));
    expect(doneOf(model, FIRST)).toEqual([5, testIsoAt(10)]);
  });

  it('and after more than any set holds: the timer is over, the set is not done', () => {
    const model = workoutOf({ plank: { timerMode: 'until_stopped' } });
    const before = model.domainState();
    run(model, start());
    run(model, end(86_406));
    expect(model.domainState()).toEqual(before);
  });

  it('of a set that does not run is refused', () => {
    const model = workoutOf();
    expect(model.execute(end(10))).toEqual(refused('timed_set_not_found'));
    run(model, start());
    run(model, end(25));
    expect(model.execute(end(25.1))).toEqual(refused('timed_set_not_found'));
  });
});

it('cardio is done by its timer without its distance, which is entered before or after', () => {
  const cardio = { type: 'cardio', recordsTime: true, recordsDistance: true } as const;
  const model = workoutOf({ plank: { ...cardio, distanceUnit: 'km' }, planned: [600, 600, 600] });
  run(model, start());
  run(model, edit(FIRST, { distance: 2 }));
  run(model, end(605));
  expect(model.getWorkoutSet(FIRST)).toMatchObject({ timeSec: 600, distance: 2 });
  run(model, edit(SECOND, { distance: null }));
  run(model, start(SECOND, 700));
  run(model, end(1305, SECOND));
  expect(model.getWorkoutSet(SECOND)).toMatchObject({ distance: null, doneAt: testIsoAt(1305) });
  run(model, edit(SECOND, { distance: 1.8 }));
  expect(model.getWorkoutSet(SECOND)).toMatchObject({ timeSec: 600, distance: 1.8 });
});

it('with «Таймер отдыха» off all of it works, and no rest begins', () => {
  const model = workoutOf({ isRestOn: false });
  run(model, start());
  run(model, end(25));
  expect(doneOf(model, FIRST)).toEqual([20, testIsoAt(25)]);
  expect(model.getCurrentTimer()).toBeNull();
  run(model, start(SECOND, 30));
  // Switched off or on, the setting is of rests: the set runs on.
  run(model, makeCommand(COMMAND_KIND.UpdateSettings, { restTimerEnabled: true }));
  run(model, makeCommand(COMMAND_KIND.UpdateSettings, { restTimerEnabled: false }));
  expect(running(model)).toBe(testIsoAt(35));
});

describe('while a set runs', () => {
  it('its plan, its delete and «Готово» are refused, and so is every gesture on the other sets', () => {
    const model = workoutOf();
    run(model, complete(LIFT, -100));
    run(model, begin(LIFT, -60));
    run(model, start());
    const before = model.domainState();
    const tries: readonly (readonly [Command, string])[] = [
      [edit(FIRST, { timeSec: 60 }), 'workout_set_runs'],
      [remove(FIRST), 'workout_set_runs'],
      [complete(FIRST, 10), 'workout_set_timed'],
      [edit(SECOND, { timeSec: 60 }), 'workout_set_locked'],
      [remove(SECOND), 'workout_set_locked'],
      [edit(NEXT_LIFT, { reps: 9 }), 'workout_card_locked'],
      [complete(NEXT_LIFT, 10), 'workout_card_locked'],
      [remove(LIFT), 'workout_card_locked'],
      [
        makeCommand(COMMAND_KIND.ChangeWorkoutWeightStep, { id: SQUAT, change: chosenStep(5) }),
        'workout_card_locked',
      ],
      [begin(FIRST, 10), 'rest_not_found'],
    ];
    for (const [command, refusal] of tries) {
      expect(model.execute(command)).toEqual(refused(refusal));
    }
    expect(model.domainState()).toEqual(before);
    // «+ Подход» of the exercise that runs works, as in the prototype.
    const add = { id: testUuid(399), workoutExerciseId: PLANK };
    expect(model.execute(makeCommand(COMMAND_KIND.AddWorkoutSet, add)).ok).toBe(true);
  });
});

describe('«Завершить тренировку» while a set runs', () => {
  const finish = (at: number) =>
    makeCommand(COMMAND_KIND.FinishWorkout, {
      id: TEST_ID.Workout,
      finishedAt: testIsoAt(at),
      isLeft: false,
      lineup: null,
    });
  /** The first set was done at 25, and the time of the second begins at 65. */
  const secondRuns = (timerMode: WorkoutExercise['timerMode']) => {
    const model = workoutOf({ plank: { timerMode } });
    run(model, start());
    run(model, end(25));
    run(model, start(SECOND, 60));
    return model;
  };
  /** What the workout keeps: the time, when it was done, and the rest before it. */
  const kept = (model: MemoryModel) => {
    expect(model.getRunningWorkout()).toBeNull();
    expect([model.getCurrentTimer(), model.getEndedRest()]).toEqual([null, null]);
    return model
      .rows(WorkoutSets)
      .map(({ id }) => id)
      .sort()
      .map((id) => [id, ...doneOf(model, id), ...restOf(model, id)]);
  };

  it.each([
    ['at its 0', 85],
    ['past it', 300],
  ])('one the timer had ended is done as of 0, and no rest begins: %s', (_name, at) => {
    const model = secondRuns('planned');
    run(model, finish(at));
    expect(kept(model)).toEqual([
      [FIRST, 20, '2026-01-05T10:00:25.000Z', null, false],
      [SECOND, 20, '2026-01-05T10:01:25.000Z', 35, false],
      [THIRD, 20, null, null, false],
    ]);
  });

  it.each([
    ['one before its 0', 'planned', 84.9],
    ['one past its plan in «До остановки»', 'until_stopped', 300],
  ] as const)('%s stays not done', (_name, timerMode, at) => {
    const model = secondRuns(timerMode);
    run(model, finish(at));
    expect(kept(model)).toEqual([
      [FIRST, 20, '2026-01-05T10:00:25.000Z', null, false],
      [SECOND, 20, null, null, false],
      [THIRD, 20, null, null, false],
    ]);
  });

  it('an exercise whose only done set is that one stays in the workout, and it is enough to finish', () => {
    const model = workoutOf();
    run(model, start());
    run(model, finish(30));
    expect(model.getWorkoutExercises(TEST_ID.Workout).map(({ id }) => id)).toEqual([PLANK]);
    expect(kept(model)).toEqual([
      [FIRST, 20, '2026-01-05T10:00:25.000Z', null, false],
      [SECOND, 20, null, null, false],
      [THIRD, 20, null, null, false],
    ]);
  });
});

describe('«Отменить» brings a timer back as if it had never stopped', () => {
  it.each([
    ['that ran', 70],
    ['that its timer had ended, which the finish recorded', 85],
  ])('with a finished workout: a set %s runs again, and is done at its 0', (_name, at) => {
    const model = workoutOf();
    run(model, start());
    run(model, end(25));
    run(model, start(SECOND, 60));
    const before = model.domainState();
    const finish = { id: TEST_ID.Workout, finishedAt: testIsoAt(at), isLeft: false, lineup: null };
    const undo = undoOf(run(model, makeCommand(COMMAND_KIND.FinishWorkout, finish)));
    expect(model.getCurrentTimer()).toBeNull();
    run(model, undo);
    expect(model.domainState()).toEqual(before);
    run(model, end(90, SECOND));
    expect(doneOf(model, SECOND)).toEqual([20, testIsoAt(85)]);
  });

  it('with its exercise and with its workout', () => {
    const cancel = makeCommand(COMMAND_KIND.CancelWorkout, { id: TEST_ID.Workout });
    for (const gone of [drop(0), cancel]) {
      const model = workoutOf();
      run(model, start());
      const before = model.domainState();
      const undo = undoOf(run(model, gone));
      expect(model.getCurrentTimer()).toBeNull();
      run(model, undo);
      expect(model.domainState()).toEqual(before);
      // 0 passed while it was away.
      run(model, end(90));
      expect(doneOf(model, FIRST)).toEqual([20, testIsoAt(25)]);
    }
  });

  it('but another set that runs by then stays, and the one that came back is still to be done', () => {
    const model = workoutOf({ areBothTimed: true });
    run(model, start());
    const undo = undoOf(run(model, drop(0)));
    run(model, start(LIFT, 3));
    run(model, undo);
    expect(model.getCurrentTimer()).toMatchObject({ setId: LIFT, setStartsAt: testIsoAt(8) });
    expect(doneOf(model, FIRST)).toEqual([20, null]);
  });

  it('and the rest that waits to be recorded comes back with the exercise of its set', () => {
    const model = workoutOf();
    run(model, complete(LIFT, -100));
    run(model, begin(LIFT, -60));
    run(model, start());
    const undo = undoOf(run(model, drop(1)));
    expect([model.getEndedRest(), running(model)]).toEqual([null, testIsoAt(5)]);
    run(model, undo);
    run(model, end(25));
    expect(restOf(model, FIRST)).toEqual([40, false]);
  });

  it('a timer of another set, or one of a rest and of a set at once, is no command', () => {
    const model = workoutOf();
    run(model, start());
    const undo = undoOf(run(model, drop(0)));
    expect(parseCommand(undo).ok).toBe(true);
    const timer = {
      ...{ id: 'phone', setId: FIRST, restEndsAt: null, setStartsAt: testIsoAt(5) },
      goesOn: true,
    };
    for (const wrong of [
      { ...timer, setId: LIFT },
      { ...timer, restEndsAt: testIsoAt(9) },
    ]) {
      const payload = { ...undo.payload, timer: wrong };
      expect(parseCommand({ ...undo, payload }).ok).toBe(false);
    }
  });
});
