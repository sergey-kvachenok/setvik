import { describe, expect, it } from 'vitest';

import { TABLE_NAME } from '../../model/row-change-tables';
import type { WorkoutExercise } from '../../model/workout';
import {
  createMemoryModel,
  makeCommand,
  makeExercise,
  makeSettings,
  makeWorkout,
  makeWorkoutExercise,
  makeWorkoutSet,
  type MemoryModel,
  testIsoAt,
  testUuid,
} from '../../testing';
import type { Command } from '../command';
import { COMMAND_KIND } from '../vocabulary';

// How «По таймеру» goes on by itself (requirements 5.4): the rows after each step, and after each gesture that
// ends the chain. The times are seconds since TEST_NOW; «Старт» is at 0, so the first set runs from 5 to 25.

const { UserSettings, Exercises, Workouts, WorkoutExercises, WorkoutSets, EndedRest } = TABLE_NAME;
const refused = (refusal: string) => ({ ok: false, refusal });

const [PLANK, SQUAT] = [testUuid(200), testUuid(201)];
const EXERCISE = [testUuid(160), testUuid(161)] as const;
const [FIRST, SECOND, THIRD] = [testUuid(300), testUuid(301), testUuid(302)];
const LIFT = testUuid(310);

type Given = {
  readonly plank?: Partial<WorkoutExercise>;
  readonly isRestOn?: boolean;
  readonly hasSquat?: boolean;
};

/** A running workout of a plank, 3 × 0:20 with a rest of 0:15, and of one set of a squat. */
const workoutOf = ({ plank = {}, isRestOn = true, hasSquat = true }: Given = {}): MemoryModel =>
  createMemoryModel({
    [UserSettings]: [makeSettings({ restTimerEnabled: isRestOn })],
    [Exercises]: EXERCISE.map((id) => makeExercise({ id })),
    [Workouts]: [makeWorkout()],
    [WorkoutExercises]: [
      { id: PLANK, exerciseId: EXERCISE[0], type: 'time' as const, restSec: 15, ...plank },
      ...(hasSquat ? [{ id: SQUAT, exerciseId: EXERCISE[1], position: 1 }] : []),
    ].map(makeWorkoutExercise),
    [WorkoutSets]: [
      ...[FIRST, SECOND, THIRD].map((id, position) => ({
        ...{ id, position, workoutExerciseId: PLANK, timeSec: 20 },
      })),
      ...(hasSquat ? [{ id: LIFT, workoutExerciseId: SQUAT, weight: 80, reps: 8 }] : []),
    ].map(makeWorkoutSet),
  });

const run = (model: MemoryModel, ...commands: readonly Command[]): void => {
  for (const command of commands) {
    const result = model.execute(command);
    if (!result.ok) throw new Error(`refused: ${result.refusal}`);
  }
};
const start = (id: string = FIRST, at = 0) =>
  makeCommand(COMMAND_KIND.StartTimedSet, { id, startedAt: testIsoAt(at) });
const end = (at: number, id: string = FIRST) =>
  makeCommand(COMMAND_KIND.EndTimedSet, { id, endedAt: testIsoAt(at) });
const restEnds = (at: number, setId: string = FIRST) =>
  makeCommand(COMMAND_KIND.EndRest, { setId, endedAt: testIsoAt(at), goesOn: true });
/** «Перейти к этому упражнению» of another one. */
const restLeft = (at: number, setId: string = FIRST) =>
  makeCommand(COMMAND_KIND.EndRest, { setId, endedAt: testIsoAt(at), goesOn: false });
const move = (bySec: -15 | 15, at: number, setId: string = FIRST) =>
  makeCommand(COMMAND_KIND.MoveRestEnd, { setId, bySec, movedAt: testIsoAt(at) });
const stopChain = (setId: string = FIRST) => makeCommand(COMMAND_KIND.StopTimerChain, { setId });
const switchTo = (timerMode: WorkoutExercise['timerMode'], at: number) =>
  makeCommand(COMMAND_KIND.ChangeWorkoutTimerMode, {
    id: PLANK,
    timerMode,
    changedAt: testIsoAt(at),
  });
const setRest = (restTimerEnabled: boolean) =>
  makeCommand(COMMAND_KIND.UpdateSettings, { restTimerEnabled });

const restUntil = (setId: string, at: number, goesOn: boolean) => ({
  id: 'phone',
  setId,
  restEndsAt: testIsoAt(at),
  setStartsAt: null,
  goesOn,
});
const setFrom = (setId: string, at: number, goesOn = true) => ({
  id: 'phone',
  setId,
  restEndsAt: null,
  setStartsAt: testIsoAt(at),
  goesOn,
});
/** Of each set of the plank that is done: when, for how long, and after what rest. */
const doneOf = (model: MemoryModel) =>
  [FIRST, SECOND, THIRD]
    .map((id) => model.getWorkoutSet(id))
    .flatMap((set) =>
      set?.doneAt == null
        ? []
        : [[set.doneAt, set.timeSec, set.restBeforeSec, set.isRestApproximate]],
    );

describe('3 × 0:20 with a rest of 0:15', () => {
  /** Each end, seen this many seconds after it came. */
  const goneThrough = (late: number): MemoryModel => {
    const model = workoutOf();
    run(model, start());
    expect(model.getCurrentTimer()).toEqual(setFrom(FIRST, 5));
    run(model, end(25 + late));
    expect(model.getCurrentTimer()).toEqual(restUntil(FIRST, 40, true));
    run(model, restEnds(40 + late));
    // Without «Приготовьтесь»: the rest had its short signals.
    expect(model.getCurrentTimer()).toEqual(setFrom(SECOND, 40));
    expect(model.rows(EndedRest)).toEqual([{ id: 'phone', setId: FIRST, endedAt: testIsoAt(40) }]);
    run(model, end(60 + late, SECOND), restEnds(75 + late, SECOND));
    expect(model.getCurrentTimer()).toEqual(setFrom(THIRD, 75));
    run(model, end(95 + late, THIRD));
    return model;
  };

  it('goes on by itself through every set, and the rest after the last one is an ordinary one', () => {
    const model = goneThrough(0);
    expect(doneOf(model)).toEqual([
      ['2026-01-05T10:00:25.000Z', 20, null, false],
      ['2026-01-05T10:01:00.000Z', 20, 15, false],
      ['2026-01-05T10:01:35.000Z', 20, 15, false],
    ]);
    expect(model.getCurrentTimer()).toEqual(restUntil(THIRD, 110, false));
  });

  it('writes the same rows when all of it is seen an hour later', () => {
    expect(goneThrough(3600).domainState()).toEqual(goneThrough(0).domainState());
  });

  it('begins no rest after its last set when that is the last of the workout', () => {
    const model = workoutOf({ hasSquat: false });
    run(model, start(), end(25), restEnds(40), end(60, SECOND), restEnds(75, SECOND));
    run(model, end(95, THIRD));
    expect(model.getCurrentTimer()).toBeNull();
  });
});

it('with a rest of 0:00 the next set begins at the 0 of the one before, and no rest is recorded', () => {
  const model = workoutOf({ plank: { restSec: 0 } });
  run(model, start(), end(26));
  expect(model.getCurrentTimer()).toEqual(setFrom(SECOND, 25));
  run(model, end(45, SECOND), end(65, THIRD));
  expect(doneOf(model).map(([doneAt, , rest]) => [doneAt, rest])).toEqual([
    [testIsoAt(25), null],
    [testIsoAt(45), null],
    [testIsoAt(65), null],
  ]);
  expect(model.getCurrentTimer()).toBeNull();
});

describe('in the rest of a chain', () => {
  const resting = (): MemoryModel => {
    const model = workoutOf();
    run(model, start(), end(25));
    return model;
  };

  it('«Начать подход» begins the next set at the tap, without a preparation', () => {
    const model = resting();
    run(model, restEnds(32));
    expect(model.getCurrentTimer()).toEqual(setFrom(SECOND, 32));
    run(model, end(52, SECOND));
    expect(doneOf(model)[1]).toEqual([testIsoAt(52), 20, 7, false]);
  });

  it.each([
    ['before its end', 32, 7],
    ['as its end is not written yet', 41, 16],
  ])('left for another exercise %s it begins nothing, and is recorded there', (_name, at, rest) => {
    const model = resting();
    run(model, restLeft(at));
    expect(model.getCurrentTimer()).toBeNull();
    expect(model.rows(EndedRest)).toEqual([{ id: 'phone', setId: FIRST, endedAt: testIsoAt(at) }]);
    run(model, makeCommand(COMMAND_KIND.CompleteWorkoutSet, { id: LIFT, doneAt: testIsoAt(60) }));
    expect(model.getWorkoutSet(LIFT)).toMatchObject({
      restBeforeSec: rest,
      isRestApproximate: false,
    });
    expect(doneOf(model)).toHaveLength(1);
    // The rest after it is of the other exercise, and leads to nothing.
    expect(model.getCurrentTimer()).toMatchObject({ setId: LIFT, goesOn: false });
  });

  it('is not left once it has led to the next set', () => {
    const model = resting();
    run(model, restEnds(40));
    const before = model.domainState();
    expect(model.execute(restLeft(40))).toEqual(refused('rest_not_found'));
    expect(model.domainState()).toEqual(before);
  });

  it('«−15 с» and «+15 с» move its start, and «−15 с» past the end begins it at the tap', () => {
    const model = resting();
    run(model, move(15, 26));
    expect(model.getCurrentTimer()).toEqual(restUntil(FIRST, 55, true));
    run(model, move(-15, 27));
    expect(model.getCurrentTimer()).toEqual(restUntil(FIRST, 40, true));
    run(model, move(-15, 28));
    expect(model.getCurrentTimer()).toEqual(setFrom(SECOND, 28));
    expect(model.rows(EndedRest)).toMatchObject([{ endedAt: testIsoAt(28) }]);
  });

  it('«До остановки» makes it an ordinary rest, and «По таймеру» leads it on again', () => {
    const model = resting();
    run(model, switchTo('until_stopped', 30));
    expect(model.getCurrentTimer()).toEqual(restUntil(FIRST, 40, true));
    const back = resting();
    run(back, switchTo('until_stopped', 30), switchTo('planned', 31), restEnds(40));
    expect(back.getCurrentTimer()).toEqual(setFrom(SECOND, 40));
    // An ordinary one waits for «Старт» also when «Начать подход» ends it.
    run(model, restEnds(35));
    expect(model.getCurrentTimer()).toBeNull();
    run(model, switchTo('planned', 36));
    expect(model.getCurrentTimer()).toBeNull();
  });

  it('once it has ended as an ordinary one, neither the switch nor «+15 с» brings the chain back', () => {
    const model = resting();
    run(model, switchTo('until_stopped', 30), stopChain(), switchTo('planned', 45), move(15, 46));
    expect(model.getCurrentTimer()).toEqual(restUntil(FIRST, 55, false));
    run(model, restEnds(55));
    expect(model.getCurrentTimer()).toBeNull();
  });

  it('a set deleted then is passed by, and without one the rest is an ordinary one', () => {
    const model = resting();
    const remove = (id: string) => makeCommand(COMMAND_KIND.DeleteWorkoutSet, { id });
    run(model, remove(SECOND));
    const other = workoutOf();
    run(other, start(), end(25), remove(SECOND), remove(THIRD));
    run(model, restEnds(40));
    run(other, restEnds(40));
    expect(model.getCurrentTimer()).toEqual(setFrom(THIRD, 40));
    expect(other.getCurrentTimer()).toBeNull();
  });

  it('a next set without a time does not begin by itself', () => {
    const model = resting();
    run(model, makeCommand(COMMAND_KIND.EditWorkoutSet, { id: SECOND, timeSec: null }));
    run(model, restEnds(40));
    expect(model.getCurrentTimer()).toBeNull();
  });
});

describe('the chain is over', () => {
  it('after «Стоп», until the next «Старт»', () => {
    const model = workoutOf();
    run(model, start(), end(15));
    expect(model.getCurrentTimer()).toEqual(restUntil(FIRST, 30, false));
    run(model, restEnds(30), start(SECOND, 50), end(75, SECOND));
    expect(model.getCurrentTimer()).toEqual(restUntil(SECOND, 90, true));
  });

  it('once it was stopped while a set runs: that is recorded, and an ordinary rest follows', () => {
    const model = workoutOf();
    run(model, start(), stopChain());
    expect(model.getCurrentTimer()).toEqual(setFrom(FIRST, 5, false));
    run(model, end(25));
    expect(model.getCurrentTimer()).toEqual(restUntil(FIRST, 40, false));
  });

  it('with «Таймер отдыха» off, at «Старт» or since', () => {
    const model = workoutOf({ isRestOn: false });
    run(model, start());
    expect(model.getCurrentTimer()).toEqual(setFrom(FIRST, 5, false));
    run(model, setRest(true), end(25));
    expect(model.getCurrentTimer()).toEqual(restUntil(FIRST, 40, false));

    const since = workoutOf();
    run(since, start(), setRest(false), setRest(true));
    expect(since.getCurrentTimer()).toEqual(setFrom(FIRST, 5, false));
  });

  it('but not of a timer that does not run', () => {
    const model = workoutOf();
    expect(model.execute(stopChain())).toEqual(refused('timer_not_found'));
    run(model, start());
    expect(model.execute(stopChain(SECOND))).toEqual(refused('timer_not_found'));
  });
});

describe('a set begun in «До остановки»', () => {
  it.each([
    ['before its plan', 15, 25, 25],
    ['past it', 31, 31, 31],
  ])('and switched to «По таймеру» %s leads on', (_name, switchedAt, endedAt, doneAt) => {
    const model = workoutOf({ plank: { timerMode: 'until_stopped' } });
    run(model, start(), switchTo('planned', switchedAt));
    if (switchedAt < 25) run(model, end(endedAt));
    expect(doneOf(model)).toEqual([[testIsoAt(doneAt), doneAt - 5, null, false]]);
    expect(model.getCurrentTimer()).toEqual(restUntil(FIRST, doneAt + 15, true));
  });

  it('leads to nothing by itself after «Стоп»', () => {
    const model = workoutOf({ plank: { timerMode: 'until_stopped' } });
    run(model, start(), end(40));
    expect(model.getCurrentTimer()).toEqual(restUntil(FIRST, 55, false));
  });
});

describe('a set whose signals broke off', () => {
  const dropped = (id: string) => makeCommand(COMMAND_KIND.DropTimedSet, { id });

  it('is still to be done, and the rest before it waits for the next «Старт»', () => {
    const model = workoutOf();
    run(model, start(), end(25), restEnds(40));
    const sets = model.rows(WorkoutSets);
    run(model, dropped(SECOND));
    expect(model.getCurrentTimer()).toBeNull();
    expect(model.rows(WorkoutSets)).toEqual(sets);
    run(model, start(SECOND, 100), end(125, SECOND));
    expect(doneOf(model)[1]).toEqual([testIsoAt(125), 20, 15, false]);
  });

  it('is the one that runs, or the command is refused', () => {
    const model = workoutOf();
    expect(model.execute(dropped(FIRST))).toEqual(refused('timed_set_not_found'));
    run(model, start(), end(25));
    expect(model.execute(dropped(FIRST))).toEqual(refused('timed_set_not_found'));
  });
});
