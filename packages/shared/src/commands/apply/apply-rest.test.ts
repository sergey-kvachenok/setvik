import { describe, expect, it } from 'vitest';

import { chosenStep } from '../../exercise/step-change';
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
  roundTrip,
  TEST_ID,
  TEST_NOW,
  testIsoAt,
  testUuid,
} from '../../testing';
import { type Command, parseCommand } from '../command';
import { COMMAND_KIND } from '../vocabulary';

// The rest in the commands of a workout (requirements 5.3). The times are seconds since TEST_NOW.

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

const CARD = [testUuid(200), testUuid(201)] as const;
const EXERCISE = [testUuid(160), testUuid(161)] as const;
/** The set at `at` of a card: 300, 301, … of the first and 310, 311, … of the second. */
const set = (card: 0 | 1, at: number) => testUuid(300 + card * 10 + at);

type Given = {
  /** The planned rest of each card. */
  readonly restSec?: readonly [number, number];
  readonly sets?: readonly [number, number];
  readonly isTimerOn?: boolean;
};

/** A running workout of two own exercises. */
const workoutOf = ({
  restSec = [90, 60],
  sets = [3, 2],
  isTimerOn = true,
}: Given = {}): MemoryModel =>
  createMemoryModel({
    [UserSettings]: [makeSettings({ restTimerEnabled: isTimerOn })],
    [Exercises]: EXERCISE.map((id) => makeExercise({ id })),
    [Workouts]: [makeWorkout()],
    [WorkoutExercises]: ([0, 1] as const).map((card) =>
      makeWorkoutExercise({
        id: CARD[card],
        position: card,
        exerciseId: EXERCISE[card],
        restSec: restSec[card],
      }),
    ),
    [WorkoutSets]: ([0, 1] as const).flatMap((card) =>
      Array.from({ length: sets[card] }, (_, position) =>
        makeWorkoutSet({
          id: set(card, position),
          workoutExerciseId: CARD[card],
          position,
          weight: 80,
          reps: 8,
        }),
      ),
    ),
  });

const run = (model: MemoryModel, command: Command) => {
  const result = model.execute(command);
  if (!result.ok) throw new Error(`refused: ${result.refusal}`);
  return result;
};
const complete = (id: string, at: number) =>
  makeCommand(COMMAND_KIND.CompleteWorkoutSet, { id, doneAt: testIsoAt(at) });
const begin = (setId: string, at: number) =>
  makeCommand(COMMAND_KIND.EndRest, { setId, endedAt: testIsoAt(at), goesOn: true });
/** «Перейти к этому упражнению» of another one. */
const leave = (setId: string, at: number) =>
  makeCommand(COMMAND_KIND.EndRest, { setId, endedAt: testIsoAt(at), goesOn: false });
const move = (setId: string, bySec: -15 | 15) =>
  makeCommand(COMMAND_KIND.MoveRestEnd, { setId, bySec, movedAt: testIsoAt(1) });
const remove = (id: string) => makeCommand(COMMAND_KIND.DeleteWorkoutSet, { id });
const timer = (restTimerEnabled: boolean) =>
  makeCommand(COMMAND_KIND.UpdateSettings, { restTimerEnabled });
const undoOf = (result: ReturnType<MemoryModel['execute']>): Command => {
  const undo = inverseOf(result);
  if (undo === null) throw new Error('no inverse');
  return undo;
};
const restOf = (model: MemoryModel, id: string) => {
  const { restBeforeSec, isRestApproximate } = model.getWorkoutSet(id) ?? {};
  return [restBeforeSec, isRestApproximate];
};

describe('«Готово»', () => {
  it('begins the rest of its exercise, and records none before the first set', () => {
    const model = workoutOf();
    run(model, complete(set(0, 0), 10));
    expect(model.getCurrentTimer()).toEqual({
      id: 'phone',
      setId: set(0, 0),
      restEndsAt: testIsoAt(100),
      setStartsAt: null,
      goesOn: false,
    });
    expect(restOf(model, set(0, 0))).toEqual([null, false]);
  });

  it('records the rest that still runs as about so long, with the set in it, and begins the next', () => {
    const model = workoutOf();
    run(model, complete(set(0, 0), 0));
    // Requirements 5.3: a rest of 1:30, «Готово» a minute after +0:40.
    run(model, complete(set(0, 1), 190));
    expect(restOf(model, set(0, 1))).toEqual([190, true]);
    expect(model.rows(CurrentTimer)).toMatchObject([
      { setId: set(0, 1), restEndsAt: testIsoAt(280) },
    ]);
  });

  it('records the one «Начать подход» ended exactly, at whichever exercise is done next', () => {
    for (const next of [set(0, 1), set(1, 0)]) {
      const model = workoutOf();
      run(model, complete(set(0, 0), 0));
      run(model, begin(set(0, 0), 130));
      expect(model.getCurrentTimer()).toBeNull();
      expect(model.rows(EndedRest)).toEqual([
        { id: 'phone', setId: set(0, 0), endedAt: testIsoAt(130) },
      ]);
      run(model, complete(next, 190));
      expect(restOf(model, next)).toEqual([130, false]);
      expect(model.getCurrentTimer()).toMatchObject({ setId: next });
      expect(model.getEndedRest()).toBeNull();
    }
  });

  it('begins none after the last set to do, wherever that one stands', () => {
    const model = workoutOf({ sets: [2, 1] });
    run(model, complete(set(0, 1), 0));
    run(model, begin(set(0, 1), 5));
    run(model, complete(set(1, 0), 10));
    expect(model.getCurrentTimer()).not.toBeNull();
    run(model, begin(set(1, 0), 20));
    run(model, complete(set(0, 0), 30));
    expect(restOf(model, set(0, 0))).toEqual([10, false]);
    expect([model.getCurrentTimer(), model.getEndedRest()]).toEqual([null, null]);
  });

  it('of an exercise with a rest of 0:00 records the one before it and begins none', () => {
    const model = workoutOf({ restSec: [0, 60] });
    run(model, complete(set(0, 0), 0));
    expect(model.getCurrentTimer()).toBeNull();
    run(model, complete(set(1, 0), 10));
    expect(restOf(model, set(1, 0))).toEqual([null, false]);
    run(model, begin(set(1, 0), 25));
    run(model, complete(set(0, 1), 40));
    expect(restOf(model, set(0, 1))).toEqual([15, false]);
    expect(model.getCurrentTimer()).toBeNull();
  });

  it('with «Таймер отдыха» off writes no rest', () => {
    const model = workoutOf({ isTimerOn: false });
    run(model, complete(set(0, 0), 0));
    run(model, complete(set(1, 0), 40));
    expect(model.getCurrentTimer()).toBeNull();
    expect(restOf(model, set(1, 0))).toEqual([null, false]);
  });

  it('works with a clock set back since: that rest is not known', () => {
    const model = workoutOf();
    run(model, complete(set(0, 0), 0));
    run(model, complete(set(0, 1), -3600));
    expect(restOf(model, set(0, 1))).toEqual([null, false]);
    expect(model.getCurrentTimer()).toMatchObject({ restEndsAt: testIsoAt(-3510) });
  });

  it('once corrected begins no rest and leaves the one that runs', () => {
    const model = workoutOf();
    run(model, complete(set(0, 0), 0));
    run(model, complete(set(0, 1), 50));
    const rest = model.getCurrentTimer();
    run(model, makeCommand(COMMAND_KIND.EditWorkoutSet, { id: set(0, 1), reps: 7 }));
    expect(model.getCurrentTimer()).toEqual(rest);
    expect(restOf(model, set(0, 1))).toEqual([50, true]);
  });
});

describe('«−15 с» and «+15 с»', () => {
  it('move the end of this rest and no planned one', () => {
    const model = workoutOf();
    run(model, complete(set(0, 0), 0));
    run(model, move(set(0, 0), 15));
    run(model, move(set(0, 0), 15));
    expect(model.getCurrentTimer()?.restEndsAt).toBe(testIsoAt(120));
    expect(inverseOf(run(model, move(set(0, 0), -15)))).toBeNull();
    expect(model.getCurrentTimer()?.restEndsAt).toBe(testIsoAt(105));
    run(model, complete(set(0, 1), 100));
    expect(restOf(model, set(0, 1))).toEqual([100, true]);
    expect(model.getCurrentTimer()?.restEndsAt).toBe(testIsoAt(190));
  });

  it('add to the longest planned rest too, and the rest it took is recorded', () => {
    const model = workoutOf({ restSec: [600, 60] });
    run(model, complete(set(0, 0), 0));
    run(model, move(set(0, 0), 15));
    expect(model.getCurrentTimer()?.restEndsAt).toBe(testIsoAt(615));
    run(model, begin(set(0, 0), 612));
    run(model, complete(set(0, 1), 700));
    expect(restOf(model, set(0, 1))).toEqual([612, false]);
  });

  it('past now leave an ordinary rest over, until «Начать подход»', () => {
    const model = workoutOf();
    run(model, complete(set(0, 0), -80));
    run(model, move(set(0, 0), -15));
    expect(model.getCurrentTimer()?.restEndsAt).toBe(testIsoAt(-5));
    expect(model.getEndedRest()).toBeNull();
  });

  it('take no other step', () => {
    for (const bySec of [30, 0, -14.9]) {
      const payload = { setId: set(0, 0), bySec, movedAt: testIsoAt(1) };
      expect(parseCommand({ kind: COMMAND_KIND.MoveRestEnd, payload }).ok).toBe(false);
    }
  });
});

it('a button of a rest that is over, of an earlier one or of none changes nothing', () => {
  const model = workoutOf();
  const late = [move(set(0, 0), 15), begin(set(0, 0), 60), leave(set(0, 0), 60)];
  const refuse = () => {
    const before = model.domainState();
    for (const command of late) {
      expect(model.execute(command)).toEqual(refused('rest_not_found'));
    }
    expect(model.domainState()).toEqual(before);
  };
  refuse();
  run(model, complete(set(0, 0), 0));
  run(model, begin(set(0, 0), 30));
  refuse();
  run(model, complete(set(0, 1), 60));
  refuse();
});

describe('the lock', () => {
  const inSecond = (): readonly Command[] => [
    makeCommand(COMMAND_KIND.EditWorkoutSet, { id: set(1, 0), reps: 9 }),
    complete(set(1, 0), 30),
    makeCommand(COMMAND_KIND.AddWorkoutSet, { id: testUuid(399), workoutExerciseId: CARD[1] }),
    remove(set(1, 1)),
    makeCommand(COMMAND_KIND.ChangeWorkoutWeightStep, { id: CARD[1], change: chosenStep(5) }),
  ];

  it('refuses every gesture in another exercise until «Начать подход»', () => {
    const model = workoutOf();
    run(model, complete(set(0, 0), 0));
    const before = model.domainState();
    const changeTimer = makeCommand(COMMAND_KIND.ChangeWorkoutTimerMode, {
      id: CARD[1],
      timerMode: 'until_stopped',
      changedAt: testIsoAt(10),
    });
    for (const command of [...inSecond(), changeTimer]) {
      expect(model.execute(command)).toEqual(refused('workout_card_locked'));
    }
    expect(model.domainState()).toEqual(before);
    run(model, begin(set(0, 0), 20));
    for (const command of inSecond()) expect(model.execute(command).ok).toBe(true);
  });

  it('goes with the rest that is left for the other exercise, whose first set records it exactly', () => {
    const model = workoutOf();
    run(model, complete(set(0, 0), 0));
    // Past its plan of 1:30 too.
    run(model, leave(set(0, 0), 130));
    expect(model.getCurrentTimer()).toBeNull();
    run(model, complete(set(1, 0), 190));
    expect(restOf(model, set(1, 0))).toEqual([130, false]);
    expect(model.getWorkoutSet(set(0, 1))).toMatchObject({ doneAt: null });
  });

  it('leaves the exercise that rests alone, and the «Отменить» of a set of another one', () => {
    const model = workoutOf();
    const undo = undoOf(run(model, remove(set(1, 1))));
    run(model, complete(set(0, 0), 0));
    run(model, makeCommand(COMMAND_KIND.EditWorkoutSet, { id: set(0, 1), reps: 9 }));
    run(model, makeCommand(COMMAND_KIND.EditWorkoutSet, { id: set(0, 0), reps: 9 }));
    expect(model.execute(undo).ok).toBe(true);
    expect(model.getWorkoutSets([CARD[1]])).toHaveLength(2);
  });
});

describe('the delete of the set a rest follows', () => {
  it.each([
    ['runs', CurrentTimer],
    ['was ended', EndedRest],
  ])('takes a rest that %s along, and its «Отменить» brings both back', (_name, table) => {
    const model = workoutOf();
    run(model, complete(set(0, 0), 0));
    run(model, move(set(0, 0), 15));
    if (table === EndedRest) run(model, begin(set(0, 0), 20));
    const { before, result, after } = roundTrip(model, remove(set(0, 0)));
    expect(after).toEqual(before);
    expect(result.ok && result.changes).toContainEqual({
      table,
      op: 'delete',
      id: 'phone',
    });
  });

  it('leaves the rest after another set', () => {
    const model = workoutOf();
    run(model, complete(set(0, 0), 0));
    run(model, complete(set(0, 1), 60));
    const rest = model.getCurrentTimer();
    run(model, remove(set(0, 0)));
    expect(model.getCurrentTimer()).toEqual(rest);
  });

  it('is undone beside a newer rest, which stays', () => {
    const model = workoutOf();
    run(model, complete(set(0, 0), 0));
    const undo = undoOf(run(model, remove(set(0, 0))));
    run(model, complete(set(1, 0), 3));
    const newer = model.getCurrentTimer();
    expect(model.execute(undo).ok).toBe(true);
    expect(model.getWorkoutSet(set(0, 0))).toMatchObject({ doneAt: TEST_NOW });
    expect(model.rows(CurrentTimer)).toEqual([newer]);
  });

  it('is undone without the rest once a set was done, which began none', () => {
    const drops = [
      remove(set(0, 0)),
      makeCommand(COMMAND_KIND.DeleteExercise, { id: EXERCISE[0] }),
    ];
    for (const drop of drops) {
      // The second exercise has no rest, so nothing is left in the place of the one that went.
      const model = workoutOf({ restSec: [90, 0] });
      run(model, complete(set(0, 0), 0));
      const undo = undoOf(run(model, drop));
      run(model, complete(set(1, 0), 3));
      expect(model.execute(undo).ok).toBe(true);
      expect(model.getWorkoutSet(set(0, 0))).toMatchObject({ doneAt: TEST_NOW });
      expect(model.getCurrentTimer()).toBeNull();
      run(model, complete(set(1, 1), 60));
      expect(restOf(model, set(1, 1))).toEqual([null, false]);
    }
  });

  it('is undone without the rest once «Таймер отдыха» is off', () => {
    const model = workoutOf();
    run(model, complete(set(0, 0), 0));
    const undo = undoOf(run(model, remove(set(0, 0))));
    run(model, timer(false));
    expect(model.execute(undo).ok).toBe(true);
    expect(model.getCurrentTimer()).toBeNull();
  });
});

describe('the delete of the exercise that rests', () => {
  const drop = (at: 0 | 1) => makeCommand(COMMAND_KIND.DeleteExercise, { id: EXERCISE[at] });

  it('takes the rest along and unlocks the others, and its «Отменить» brings all back', () => {
    const model = workoutOf();
    run(model, complete(set(0, 0), 0));
    const before = model.domainState();
    const undo = undoOf(run(model, drop(0)));
    expect(model.getCurrentTimer()).toBeNull();
    expect(model.execute(undo).ok).toBe(true);
    expect(model.domainState()).toEqual(before);
  });

  it('of another one leaves the rest', () => {
    const model = workoutOf();
    run(model, complete(set(0, 0), 0));
    const rest = model.getCurrentTimer();
    const { before, after } = roundTrip(model, drop(1));
    expect(after).toEqual(before);
    run(model, drop(1));
    expect(model.getCurrentTimer()).toEqual(rest);
  });

  it('an «Отменить» with the rest of another set or card is no command', () => {
    const model = workoutOf();
    run(model, complete(set(0, 0), 0));
    const undos = [remove(set(0, 0)), drop(0)].map((command) =>
      undoOf(roundTrip(model, command).result),
    );
    for (const undo of undos) {
      expect(parseCommand(undo).ok).toBe(true);
      const { payload } = undo;
      const timer = { ...model.getCurrentTimer(), setId: set(1, 0) };
      expect(parseCommand({ ...undo, payload: { ...payload, timer } }).ok).toBe(false);
    }
  });
});

describe('«Таймер отдыха» switched off', () => {
  it('ends the rest that runs for good', () => {
    const model = workoutOf();
    run(model, complete(set(0, 0), 0));
    const undo = undoOf(run(model, timer(false)));
    expect(model.getCurrentTimer()).toBeNull();
    expect(model.execute(undo).ok).toBe(true);
    expect(model.getCurrentTimer()).toBeNull();
    run(model, complete(set(0, 1), 60));
    expect(restOf(model, set(0, 1))).toEqual([null, false]);
  });

  it('leaves the one «Начать подход» ended to be recorded, and other settings leave any', () => {
    const model = workoutOf();
    run(model, complete(set(0, 0), 0));
    run(model, makeCommand(COMMAND_KIND.UpdateSettings, { defaultRestSec: 30 }));
    run(model, timer(true));
    expect(model.getCurrentTimer()).not.toBeNull();
    run(model, begin(set(0, 0), 20));
    run(model, timer(false));
    run(model, complete(set(0, 1), 60));
    expect(restOf(model, set(0, 1))).toEqual([20, false]);
    expect(model.getCurrentTimer()).toBeNull();
  });
});

it('a finished workout has no rest, and the last one is not recorded', () => {
  const model = workoutOf();
  run(model, complete(set(0, 0), 0));
  run(
    model,
    makeCommand(COMMAND_KIND.FinishWorkout, {
      id: TEST_ID.Workout,
      finishedAt: testIsoAt(30),
      isLeft: false,
      lineup: null,
    }),
  );
  expect(model.rows(CurrentTimer)).toEqual([]);
  expect(model.getWorkoutSets([CARD[0]]).map(({ restBeforeSec }) => restBeforeSec)).toEqual([
    null,
    null,
    null,
  ]);
});
