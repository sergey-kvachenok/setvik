import { describe, expect, it } from 'vitest';

import { EMPTY_SET_VALUES } from '../../exercise/set-editor';
import { TABLE_NAME } from '../../model/row-change-tables';
import {
  createMemoryModel,
  inverseOf,
  makeCommand,
  makeExercise,
  makeFinishedWorkout,
  makeSettings,
  makeWorkout,
  makeWorkoutExercise,
  makeWorkoutSet,
  type MemoryModel,
  TEST_ID,
  testUuid,
} from '../../testing';
import type { Command } from '../command';
import { COMMAND_KIND } from '../vocabulary';

// A forgotten workout in the commands (requirements 5.8), on the clock of the wall: it began at 19:00, and
// something was done in it at 19:40.

const {
  UserSettings,
  Exercises,
  Workouts,
  WorkoutExercises,
  WorkoutSets,
  CurrentTimer,
  EndedRest,
} = TABLE_NAME;
const PAUSED = { ok: false, refusal: 'workout_paused' };
const CARD = TEST_ID.WorkoutExercise;
const at = (time: string): string => `2026-01-05T${time}.000Z`;
const set = (position: number): string => testUuid(300 + position);

/** One exercise with a rest of 3:00; `timed`: its three sets are 0:20 «По таймеру». */
const forgotten = ({ timed = false, isRestOn = true } = {}): MemoryModel =>
  createMemoryModel({
    [UserSettings]: [makeSettings({ restTimerEnabled: isRestOn })],
    [Exercises]: [makeExercise()],
    [Workouts]: [makeWorkout({ startedAt: at('19:00:00'), lastActionAt: at('19:40:00') })],
    [WorkoutExercises]: [
      makeWorkoutExercise({ restSec: 180, ...(timed ? { type: 'time' as const } : {}) }),
    ],
    [WorkoutSets]: [0, 1, 2].map((position) =>
      makeWorkoutSet({
        id: set(position),
        position,
        ...(timed ? { timeSec: 20 } : { weight: 80, reps: 8 }),
      }),
    ),
  });

const complete = (position: number, time: string) =>
  makeCommand(COMMAND_KIND.CompleteWorkoutSet, { id: set(position), doneAt: at(time) });
const resume = (time: string) =>
  makeCommand(COMMAND_KIND.ResumeWorkout, { id: TEST_ID.Workout, resumedAt: at(time) });
/** `isLeft`: it is the answer to the question. */
const finish = (time: string, isLeft = false) =>
  makeCommand(COMMAND_KIND.FinishWorkout, {
    id: TEST_ID.Workout,
    finishedAt: at(time),
    isLeft,
    lineup: null,
  });
const cancel = makeCommand(COMMAND_KIND.CancelWorkout, { id: TEST_ID.Workout });
const edit = makeCommand(COMMAND_KIND.EditWorkoutSet, { id: set(1), reps: 9 });
const addExercise = makeCommand(COMMAND_KIND.AddWorkoutExercise, {
  id: testUuid(210),
  workoutId: TEST_ID.Workout,
  exerciseSlug: null,
  exerciseId: TEST_ID.Exercise,
  numbersFrom: null,
  warmUp: [],
  sets: [{ id: testUuid(320), ...EMPTY_SET_VALUES }],
});
const run = (model: MemoryModel, command: Command, time: string) => {
  const result = model.execute(command, at(time));
  if (!result.ok) throw new Error(`refused: ${result.refusal}`);
  return result;
};
const undoOf = (result: ReturnType<typeof run>): Command => {
  const undo = inverseOf(result);
  if (undo === null) throw new Error('no «Отменить»');
  return undo;
};
/** The last action and the pauses. */
const kept = (model: MemoryModel) => {
  const { lastActionAt, pausedSec } = model.getRunningWorkout() ?? {};
  return [lastActionAt, pausedSec];
};
/** The last set was done at 19:42. */
const doneAt1942 = (): MemoryModel => {
  const model = forgotten();
  run(model, complete(0, '19:42:00'), '19:42:00');
  return model;
};

describe('the last action of the running workout', () => {
  it('is every command that changes it, its «Отменить» too', () => {
    const model = doneAt1942();
    expect(kept(model)).toEqual([at('19:42:00'), 0]);
    const remove = makeCommand(COMMAND_KIND.DeleteWorkoutSet, { id: set(2) });
    const undo = undoOf(run(model, remove, '19:43:00'));
    expect(kept(model)).toEqual([at('19:43:00'), 0]);
    run(model, undo, '19:43:05');
    expect(kept(model)).toEqual([at('19:43:05'), 0]);
    const longer = { setId: set(0), bySec: 15 as const, movedAt: at('19:44:00') };
    run(model, makeCommand(COMMAND_KIND.MoveRestEnd, longer), '19:44:00');
    expect(kept(model)).toEqual([at('19:44:00'), 0]);
  });

  it('is an exercise added after the last set', () => {
    const model = doneAt1942();
    run(model, addExercise, '20:00:00');
    expect(kept(model)).toEqual([at('20:00:00'), 0]);
  });

  it('is nothing that changes no row of it: the library, the settings, the end of a rest by them', () => {
    const model = doneAt1942();
    run(
      model,
      makeCommand(COMMAND_KIND.CreateGroup, {
        id: testUuid(400),
        placeId: testUuid(401),
        name: 'Руки',
      }),
      '19:50:00',
    );
    run(model, makeCommand(COMMAND_KIND.UpdateSettings, { theme: 'night' }), '19:51:00');
    expect(model.getCurrentTimer()).not.toBeNull();
    run(model, makeCommand(COMMAND_KIND.UpdateSettings, { restTimerEnabled: false }), '19:52:00');
    expect(model.getCurrentTimer()).toBeNull();
    expect(kept(model)).toEqual([at('19:42:00'), 0]);
  });

  it('is a set its timer ended, at its 0, though the app writes it hours later', () => {
    const model = forgotten({ timed: true });
    const start = { id: set(0), startedAt: at('19:41:35') };
    run(model, makeCommand(COMMAND_KIND.StartTimedSet, start), '19:41:35');
    const late = '23:00:00';
    // Each step as the app writes it when it opens: the set at 19:42, its rest at 19:45, and so on.
    run(model, makeCommand(COMMAND_KIND.EndTimedSet, { id: set(0), endedAt: at(late) }), late);
    expect(kept(model)).toEqual([at('19:42:00'), 0]);
    run(
      model,
      makeCommand(COMMAND_KIND.EndRest, { setId: set(0), endedAt: at(late), goesOn: true }),
      late,
    );
    expect(kept(model)).toEqual([at('19:45:00'), 0]);
    run(model, makeCommand(COMMAND_KIND.EndTimedSet, { id: set(1), endedAt: at(late) }), late);
    run(
      model,
      makeCommand(COMMAND_KIND.EndRest, { setId: set(1), endedAt: at(late), goesOn: true }),
      late,
    );
    run(model, makeCommand(COMMAND_KIND.EndTimedSet, { id: set(2), endedAt: at(late) }), late);
    expect(kept(model)).toEqual([at('19:48:40'), 0]);
    // Only now is it paused, and only the last action says since when.
    const longer = makeCommand(COMMAND_KIND.EditWorkoutSet, { id: set(1), timeSec: 30 });
    expect(model.execute(longer, at(late))).toEqual(PAUSED);
    run(model, resume(late), late);
    expect(kept(model)).toEqual([at(late), 11_480]);
  });

  it('is not the chain the app itself stops at the end of a rest', () => {
    const model = forgotten({ timed: true });
    run(
      model,
      makeCommand(COMMAND_KIND.StartTimedSet, { id: set(0), startedAt: at('19:41:35') }),
      '19:41:35',
    );
    run(
      model,
      makeCommand(COMMAND_KIND.EndTimedSet, { id: set(0), endedAt: at('19:42:00') }),
      '19:42:00',
    );
    const stop = makeCommand(COMMAND_KIND.StopTimerChain, { setId: set(0) });
    run(model, stop, '19:46:00');
    expect(kept(model)).toEqual([at('19:42:00'), 0]);
  });
});

describe('a paused workout', () => {
  it('takes no command but its three, and none of them by itself', () => {
    const model = doneAt1942();
    const before = model.domainState();
    // 30 minutes after the end of the rest it is asked about, and 5 later it is paused.
    const leave = { setId: set(0), endedAt: at('20:20:00'), goesOn: false };
    const gestures = [edit, complete(1, '20:20:00'), makeCommand(COMMAND_KIND.EndRest, leave)];
    for (const command of gestures) {
      expect(model.execute(command, at('20:20:00'))).toEqual(PAUSED);
    }
    expect(model.domainState()).toEqual(before);
    run(model, edit, '20:19:59');
    expect(kept(model)).toEqual([at('20:19:59'), 0]);
  });

  it('«Продолжить» at 20:40 takes 58 minutes out of its time, and a second pause adds to them', () => {
    const model = doneAt1942();
    run(model, resume('20:40:00'), '20:40:00');
    expect(kept(model)).toEqual([at('20:40:00'), 3_480]);
    // A second tap finds nothing to do.
    expect(run(model, resume('20:40:01'), '20:40:01').changes).toEqual([]);
    run(model, complete(1, '20:50:00'), '20:50:00');
    // The rest to 20:53, so paused from 21:28.
    expect(model.execute(edit, at('21:27:59')).ok).toBe(true);
    run(model, resume('22:10:00'), '22:10:00');
    expect(kept(model)).toEqual([at('22:10:00'), 3_480 + 2_521]);
  });

  it('«Продолжить» while the question stands takes nothing out', () => {
    const model = doneAt1942();
    run(model, resume('20:16:00'), '20:16:00');
    expect(kept(model)).toEqual([at('20:16:00'), 0]);
  });

  it.each([
    ['paused', '20:40:00', '20:41:00', '20:42:00'],
    ['asked about', '20:15:00', '20:16:00', '20:17:00'],
  ])(
    '«Продолжить» of one that is %s ends the rest, and the next set records none',
    (_name, then, next, third) => {
      const model = doneAt1942();
      run(model, resume(then), then);
      expect(model.rows(CurrentTimer)).toEqual([]);
      run(model, complete(1, next), next);
      expect(model.getWorkoutSet(set(1))).toMatchObject({ doneAt: at(next), restBeforeSec: null });
      // From here on as always: a rest of 3:00, ended after one of them.
      expect(model.getCurrentTimer()).toMatchObject({ setId: set(1) });
      run(model, complete(2, third), third);
      expect(model.getWorkoutSet(set(2))).toMatchObject({ restBeforeSec: 60 });
    },
  );

  it('nor does it record a rest that «Начать подход» ended before the user left', () => {
    const model = doneAt1942();
    const begin = makeCommand(COMMAND_KIND.EndRest, {
      setId: set(0),
      endedAt: at('19:45:00'),
      goesOn: true,
    });
    run(model, begin, '19:45:00');
    run(model, resume('20:40:00'), '20:40:00');
    expect(model.rows(EndedRest)).toEqual([]);
    run(model, complete(1, '20:41:00'), '20:41:00');
    expect(model.getWorkoutSet(set(1))).toMatchObject({ restBeforeSec: null });
  });

  it('«Продолжить» of one that is neither leaves the rest', () => {
    const model = doneAt1942();
    const before = model.domainState();
    expect(run(model, resume('20:14:59'), '20:14:59').changes).toEqual([]);
    expect(model.domainState()).toEqual(before);
  });

  it('«Продолжить» is refused of one that does not run', () => {
    const model = createMemoryModel({ [Workouts]: [makeFinishedWorkout()] });
    expect(model.execute(resume('20:40:00'))).toEqual({ ok: false, refusal: 'workout_finished' });
    expect(createMemoryModel().execute(resume('20:40:00'))).toEqual({
      ok: false,
      refusal: 'workout_not_found',
    });
  });

  it('«Завершить» ends it at the last action, and one that is not paused now', () => {
    const model = doneAt1942();
    run(model, finish('21:00:00'), '21:00:00');
    expect(model.rows(Workouts)).toMatchObject([
      { state: 'finished', finishedAt: at('19:42:00'), pausedSec: 0, lastActionAt: null },
    ]);
    const asked = doneAt1942();
    run(asked, finish('20:16:00'), '20:16:00');
    expect(asked.rows(Workouts)).toMatchObject([{ finishedAt: at('20:16:00') }]);
  });

  it('«Завершить» of the question ends it at the last action, unless something was done since', () => {
    const asked = doneAt1942();
    run(asked, finish('20:16:00', true), '20:16:00');
    expect(asked.rows(Workouts)).toMatchObject([{ finishedAt: at('19:42:00') }]);
    const answered = doneAt1942();
    run(answered, resume('20:16:00'), '20:16:00');
    run(answered, finish('20:16:30', true), '20:16:30');
    expect(answered.rows(Workouts)).toMatchObject([{ finishedAt: at('20:16:30') }]);
  });

  it('is paused again by the «Отменить» of its «Завершить», with its rest and its pauses', () => {
    const model = doneAt1942();
    run(model, resume('20:40:00'), '20:40:00');
    run(model, complete(1, '20:50:00'), '20:50:00');
    const before = model.domainState();
    const undo = undoOf(run(model, finish('22:00:00'), '22:00:00'));
    expect(model.rows(Workouts)).toMatchObject([{ finishedAt: at('20:50:00') }]);
    run(model, undo, '22:00:05');
    expect(model.domainState()).toEqual(before);
    expect(kept(model)).toEqual([at('20:50:00'), 3_480]);
    expect(model.execute(edit, at('22:00:06'))).toEqual(PAUSED);
  });

  it.each([
    ['the question', '20:16:00'],
    ['the pause', '20:21:00'],
  ])('finished by the answer to %s, is as it was by «Отменить», the rest too', (_name, time) => {
    const model = doneAt1942();
    const before = model.domainState();
    const undo = undoOf(run(model, finish(time, true), time));
    expect(model.rows(Workouts)).toMatchObject([{ finishedAt: at('19:42:00') }]);
    run(model, undo, '20:21:05');
    expect(model.domainState()).toEqual(before);
    expect(model.execute(edit, at('20:21:06'))).toEqual(PAUSED);
  });

  it('gets no rest back that «Продолжить» had ended before the finish', () => {
    const model = doneAt1942();
    run(model, resume('20:16:00'), '20:16:00');
    const undo = undoOf(run(model, finish('20:17:00'), '20:17:00'));
    run(model, undo, '20:17:05');
    expect([model.rows(CurrentTimer), model.rows(EndedRest)]).toEqual([[], []]);
    expect(kept(model)).toEqual([at('20:16:00'), 0]);
  });

  it('goes on after that «Отменить» as after any question: its rest is over, and the next set has none', () => {
    const model = doneAt1942();
    const undo = undoOf(run(model, finish('20:16:00', true), '20:16:00'));
    run(model, undo, '20:16:05');
    run(model, resume('20:16:10'), '20:16:10');
    expect([model.rows(CurrentTimer), model.rows(EndedRest)]).toEqual([[], []]);
    run(model, complete(1, '20:18:00'), '20:18:00');
    expect(model.rows(WorkoutSets).find(({ id }) => id === set(1))?.restBeforeSec).toBeNull();
  });

  it('is none that was finished in time: the «Отменить» is no action, the last one stands', () => {
    const model = doneAt1942();
    const undo = undoOf(run(model, finish('20:00:00'), '20:00:00'));
    run(model, undo, '20:00:05');
    expect(kept(model)).toEqual([at('19:42:00'), 0]);
    expect(model.getCurrentTimer()).toMatchObject({ setId: set(0), restEndsAt: at('19:45:00') });
    expect(model.execute(edit, at('20:19:59')).ok).toBe(true);
  });

  it('keeps the pauses it had when it ends from a second one', () => {
    const model = doneAt1942();
    run(model, resume('20:40:00'), '20:40:00');
    run(model, finish('22:00:00'), '22:00:00');
    expect(model.rows(Workouts)).toMatchObject([
      { finishedAt: at('20:40:00'), pausedSec: 3_480, lastActionAt: null },
    ]);
  });

  it('is cancelled at once, and its «Отменить» brings every row back, paused as it was', () => {
    const model = forgotten({ isRestOn: false });
    run(model, edit, '19:42:00');
    const before = model.domainState();
    const undo = undoOf(run(model, cancel, '21:00:00'));
    expect(model.rows(Workouts)).toEqual([]);
    run(model, undo, '21:00:05');
    expect(model.domainState()).toEqual(before);
    expect(model.execute(edit, at('21:00:06'))).toEqual(PAUSED);
  });

  it('is not one that was cancelled in time: its «Отменить» is an action', () => {
    const model = forgotten({ isRestOn: false });
    run(model, edit, '19:42:00');
    const undo = undoOf(run(model, cancel, '20:00:00'));
    run(model, undo, '20:00:05');
    expect(kept(model)).toEqual([at('20:00:05'), 0]);
  });

  it('is none of a clock that was set back, which takes nothing out of its time either', () => {
    const model = doneAt1942();
    run(model, resume('10:00:00'), '10:00:00');
    expect(kept(model)).toEqual([at('19:42:00'), 0]);
    run(model, edit, '10:00:00');
    expect(kept(model)).toEqual([at('10:00:00'), 0]);
  });
});

describe('any action while the question stands is the answer «Продолжить»', () => {
  // The last set was at 19:42 with a rest to 19:45: the question comes at 20:15, the pause at 20:20.
  it('«Готово» at 20:17 records no rest, and its own rest begins', () => {
    const model = doneAt1942();
    run(model, complete(1, '20:17:00'), '20:17:00');
    expect(model.getWorkoutSet(set(1))).toMatchObject({
      doneAt: at('20:17:00'),
      restBeforeSec: null,
    });
    expect(model.rows(CurrentTimer)).toMatchObject([{ setId: set(1), restEndsAt: at('20:20:00') }]);
    expect(kept(model)).toEqual([at('20:17:00'), 0]);
  });

  it('a second before it «Готово» records the rest, as always', () => {
    const model = doneAt1942();
    run(model, complete(1, '20:14:59'), '20:14:59');
    expect(model.getWorkoutSet(set(1))).toMatchObject({ restBeforeSec: 1_979 });
  });

  it.each([
    ['an exercise that is added', addExercise],
    ['a number that is changed', edit],
  ])('%s ends the rest, and the next set records none', (_name, command) => {
    const model = doneAt1942();
    run(model, command, '20:18:00');
    expect(model.rows(CurrentTimer)).toEqual([]);
    run(model, complete(1, '20:19:00'), '20:19:00');
    expect(model.getWorkoutSet(set(1))).toMatchObject({ restBeforeSec: null });
  });

  it.each([
    [
      '«+15 с»',
      makeCommand(COMMAND_KIND.MoveRestEnd, { setId: set(0), bySec: 15, movedAt: at('20:16:00') }),
    ],
    [
      '«Начать подход»',
      makeCommand(COMMAND_KIND.EndRest, { setId: set(0), endedAt: at('20:16:00'), goesOn: true }),
    ],
    [
      '«Перейти к этому упражнению»',
      makeCommand(COMMAND_KIND.EndRest, { setId: set(0), endedAt: at('20:16:00'), goesOn: false }),
    ],
  ])('%s of that rest is no more than the answer', (_name, command) => {
    const model = doneAt1942();
    run(model, command, '20:16:00');
    expect([model.rows(CurrentTimer), model.rows(EndedRest)]).toEqual([[], []]);
    expect(kept(model)).toEqual([at('20:16:00'), 0]);
  });

  it('a set deleted with that rest comes back without it', () => {
    const model = doneAt1942();
    const remove = makeCommand(COMMAND_KIND.DeleteWorkoutSet, { id: set(0) });
    const undo = undoOf(run(model, remove, '20:16:00'));
    run(model, undo, '20:16:03');
    expect(model.getWorkoutSet(set(0))).toMatchObject({ doneAt: at('19:42:00') });
    expect(model.rows(CurrentTimer)).toEqual([]);
  });

  it('what changes no workout is none, and leaves the rest', () => {
    const model = doneAt1942();
    run(model, makeCommand(COMMAND_KIND.UpdateSettings, { theme: 'night' }), '20:16:00');
    expect(model.getCurrentTimer()).toMatchObject({ setId: set(0) });
    expect(kept(model)).toEqual([at('19:42:00'), 0]);
  });
});

describe('a set in «До остановки» nobody stopped', () => {
  /** Its plan is 20:00, and its time began at 19:42; no other set is done. */
  const left = (): MemoryModel => {
    const model = forgotten({ timed: true });
    const longer = { id: set(0), timeSec: 1_200 };
    run(model, makeCommand(COMMAND_KIND.EditWorkoutSet, longer), '19:41:00');
    const timerMode = 'until_stopped' as const;
    const mode = { id: CARD, timerMode, changedAt: at('19:41:30') };
    run(model, makeCommand(COMMAND_KIND.ChangeWorkoutTimerMode, mode), '19:41:30');
    const start = { id: set(0), startedAt: at('19:41:55') };
    run(model, makeCommand(COMMAND_KIND.StartTimedSet, start), '19:41:55');
    return model;
  };
  const stop = (time: string) =>
    makeCommand(COMMAND_KIND.EndTimedSet, { id: set(0), endedAt: at(time) });
  const toPlanned = (time: string) =>
    makeCommand(COMMAND_KIND.ChangeWorkoutTimerMode, {
      id: CARD,
      timerMode: 'planned',
      changedAt: at(time),
    });

  it('is stopped by no pause, and neither «Стоп» nor another mode ends it there', () => {
    const model = left();
    const before = model.domainState();
    expect(model.execute(stop('20:37:00'), at('20:37:00'))).toEqual(PAUSED);
    expect(model.execute(toPlanned('20:37:00'), at('20:37:00'))).toEqual(PAUSED);
    expect(model.domainState()).toEqual(before);
    // A second before, while the question stands, it is stopped with its real time.
    run(model, stop('20:36:59'), '20:36:59');
    expect(model.getWorkoutSet(set(0))).toMatchObject({ timeSec: 3_299, doneAt: at('20:36:59') });
  });

  it('«Продолжить» takes nothing out: the user was at it all along', () => {
    const model = left();
    const runs = model.rows(CurrentTimer);
    run(model, resume('20:40:00'), '20:40:00');
    expect(model.rows(CurrentTimer)).toEqual(runs);
    expect(kept(model)).toEqual([at('20:40:00'), 0]);
    // Paused again only from 21:15.
    run(model, stop('20:42:00'), '20:42:00');
    expect(model.getWorkoutSet(set(0))).toMatchObject({ timeSec: 3_600, doneAt: at('20:42:00') });
    expect(kept(model)).toEqual([at('20:42:00'), 0]);
  });

  it('is asked about again 30 minutes after «Продолжить», and paused 5 later', () => {
    const model = left();
    run(model, resume('20:40:00'), '20:40:00');
    expect(model.execute(stop('21:15:00'), at('21:15:00'))).toEqual(PAUSED);
    run(model, resume('21:15:00'), '21:15:00');
    expect(kept(model)).toEqual([at('21:15:00'), 0]);
  });

  it('«Завершить» records it with its planned time, and the workout ends there', () => {
    const model = left();
    run(model, finish('21:00:00'), '21:00:00');
    expect(model.rows(Workouts)).toMatchObject([
      { state: 'finished', finishedAt: at('20:02:00'), pausedSec: 0, lastActionAt: null },
    ]);
    expect(model.getWorkoutSet(set(0))).toMatchObject({ timeSec: 1_200, doneAt: at('20:02:00') });
    expect(model.getWorkoutSet(set(1))).toMatchObject({ doneAt: null });
    expect(model.rows(CurrentTimer)).toEqual([]);
  });

  it('runs again after the «Отменить» of that «Завершить», and the workout is paused', () => {
    const model = left();
    const before = model.domainState();
    const undo = undoOf(run(model, finish('21:00:00'), '21:00:00'));
    expect(model.getWorkoutSet(set(0))).toMatchObject({ doneAt: at('20:02:00') });
    run(model, undo, '21:00:05');
    expect(model.domainState()).toEqual(before);
    expect(model.getWorkoutSet(set(0))).toMatchObject({ doneAt: null });
    expect(model.getCurrentTimer()).toMatchObject({ setId: set(0) });
    expect(model.execute(stop('21:00:06'), at('21:00:06'))).toEqual(PAUSED);
  });

  it('ends no workout before what was done after its plan', () => {
    const model = left();
    run(model, addExercise, '20:10:00');
    run(model, finish('21:00:00'), '21:00:00');
    expect(model.rows(Workouts)).toMatchObject([{ finishedAt: at('20:10:00') }]);
    expect(model.getWorkoutSet(set(0))).toMatchObject({ timeSec: 1_200, doneAt: at('20:02:00') });
  });

  it('«Завершить» of the question records it with its planned time too', () => {
    const model = left();
    run(model, finish('20:33:00', true), '20:33:00');
    expect(model.rows(Workouts)).toMatchObject([{ finishedAt: at('20:02:00') }]);
    expect(model.getWorkoutSet(set(0))).toMatchObject({ timeSec: 1_200, doneAt: at('20:02:00') });
    // Before the question it is a set as any that runs, whatever the command says.
    expect(left().execute(finish('20:10:00', true), at('20:10:00'))).toEqual({
      ok: false,
      refusal: 'workout_nothing_done',
    });
  });

  it('is not recorded by «Завершить» under the exercises, as any that runs', () => {
    expect(left().execute(finish('20:36:00'), at('20:36:00'))).toEqual({
      ok: false,
      refusal: 'workout_nothing_done',
    });
  });

  it('comes back running, and paused, with a cancelled workout', () => {
    const model = left();
    const before = model.domainState();
    const undo = undoOf(run(model, cancel, '20:36:58'));
    run(model, undo, '20:37:01');
    expect(model.domainState()).toEqual(before);
  });
});
