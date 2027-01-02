import { describe, expect, it } from 'vitest';

import { formatMessage } from '../../i18n/format';
import { TABLE_NAME } from '../../model/row-change-tables';
import {
  createMemoryModel,
  inverseOf,
  makeCommand,
  makeFinishedWorkout,
  makeProgram,
  makeProgramWorkout,
  makeRestTimer,
  makeSettings,
  makeWorkout,
  makeWorkoutExercise,
  makeWorkoutSet,
  type MemoryModel,
  type MemorySeed,
  pastWorkoutId,
  REFERENCE_EXERCISE,
  REFERENCE_HISTORY,
  REFERENCE_PROGRAM,
  TEST_ID,
  testUuid,
} from '../../testing';
import { type Command, parseCommand } from '../command';
import { describeCommand } from '../describe/describe-command';
import { COMMAND_KIND } from '../vocabulary';

const { Workouts, WorkoutExercises, WorkoutSets, Exercises, CurrentTimer } = TABLE_NAME;
const refused = (refusal: string) => ({ ok: false, refusal });
const remove = (id: string) => makeCommand(COMMAND_KIND.DeleteWorkout, { id });

/** Of the reference history: «Верх» of 8 December, and «Низ» of 4 January, the last one. */
const [FIRST, LAST] = [pastWorkoutId(0), pastWorkoutId(7)];
const PAST = Array.from({ length: 8 }, (_, at) => pastWorkoutId(at));

/** Its «Отменить», read as the phone reads it. */
const deleted = (model: MemoryModel, id: string, at?: string): Command => {
  const parsed = parseCommand(inverseOf(model.execute(remove(id), at)));
  if (!parsed.ok) throw new Error('no «Отменить»');
  return parsed.command;
};
const tables = [Workouts, WorkoutExercises, WorkoutSets] as const;
const countsOf = (model: MemoryModel) => tables.map((table) => model.rows(table).length);

describe('DeleteWorkout', () => {
  it.each(PAST)('takes a workout whole, and its «Отменить» gives exactly its rows (%s)', (id) => {
    const model = createMemoryModel(REFERENCE_HISTORY);
    const before = model.domainState();
    const [workouts = 0, cards = 0, sets = 0] = countsOf(model);
    const own = model.getWorkoutExercises(id).map((card) => card.id);
    const ownSets = model.getWorkoutSets(own).length;
    const undo = deleted(model, id);
    expect(model.getWorkout(id)).toBeNull();
    expect(countsOf(model)).toEqual([workouts - 1, cards - own.length, sets - ownSets]);
    expect(model.execute(undo).ok).toBe(true);
    expect(model.domainState()).toEqual(before);
  });

  it('is said', () => {
    const said = describeCommand(remove(FIRST), createMemoryModel(REFERENCE_HISTORY));
    expect(said?.ok === true && formatMessage('ru', said.message)).toBe('Тренировка удалена');
  });

  it('is refused of a workout that runs, of one there is not, and twice', () => {
    const model = createMemoryModel({
      ...REFERENCE_HISTORY,
      [Workouts]: [...(REFERENCE_HISTORY[Workouts] ?? []), makeWorkout()],
    });
    const before = model.domainState();
    expect(model.execute(remove(TEST_ID.Workout))).toEqual(refused('workout_runs'));
    expect(model.execute(remove(testUuid(299)))).toEqual(refused('workout_not_found'));
    expect(model.domainState()).toEqual(before);
    deleted(model, FIRST);
    expect(model.execute(remove(FIRST))).toEqual(refused('workout_not_found'));
  });

  it('the number of workouts of each exercise follows it and its «Отменить»', () => {
    const model = createMemoryModel(REFERENCE_HISTORY);
    const { Bench, Dips, Run, LegPress } = REFERENCE_EXERCISE;
    const counts = () =>
      [Bench, Dips, Run, LegPress].map(({ key }) => model.countFinishedWorkouts(key));
    expect(counts()).toEqual([5, 3, 3, 2]);
    const undo = deleted(model, LAST);
    expect(counts()).toEqual([4, 2, 2, 2]);
    expect(model.execute(undo).ok).toBe(true);
    expect(counts()).toEqual([5, 3, 3, 2]);
  });

  // Requirements 4.7: an own exercise with a workout goes to the archive, and is deleted only without one.
  it('an own exercise can be deleted once its only workout is gone, and then the workout does not come back', () => {
    const card = makeWorkoutExercise();
    const model = createMemoryModel({
      [Exercises]: REFERENCE_HISTORY[Exercises] ?? [],
      [Workouts]: [makeFinishedWorkout()],
      [WorkoutExercises]: [card],
      [WorkoutSets]: [makeWorkoutSet({ reps: 8, weight: 60, doneAt: '2026-01-05T10:20:00.000Z' })],
    });
    const removeOwn = makeCommand(COMMAND_KIND.DeleteExercise, { id: TEST_ID.Exercise });
    expect(model.execute(removeOwn)).toEqual(refused('exercise_has_history'));
    const undo = deleted(model, TEST_ID.Workout);
    expect(model.execute(removeOwn).ok).toBe(true);
    const before = model.domainState();
    expect(model.execute(undo)).toEqual(refused('exercise_not_found'));
    expect(model.domainState()).toEqual(before);
  });

  it('leaves the round of the program as it is', () => {
    const { Upper, Lower } = REFERENCE_PROGRAM;
    const model = createMemoryModel({
      ...REFERENCE_HISTORY,
      [TABLE_NAME.Programs]: [makeProgram()],
      [TABLE_NAME.ProgramWorkouts]: [
        makeProgramWorkout({ id: Upper.id, position: 0, isNext: true, isDoneInRound: false }),
        makeProgramWorkout({ id: Lower.id, position: 1, isNext: false, isDoneInRound: true }),
      ],
    });
    const round = () => model.rows(TABLE_NAME.ProgramWorkouts);
    const before = round();
    const undo = deleted(model, LAST);
    expect(round()).toEqual(before);
    expect(model.execute(undo).ok).toBe(true);
    expect(round()).toEqual(before);
  });

  describe('beside a workout that runs', () => {
    const at = (time: string): string => `2026-01-05T${time}:00.000Z`;
    /** It began at 19:00, and its one done set at 19:40 began a rest. */
    const running: MemorySeed = {
      ...REFERENCE_HISTORY,
      [TABLE_NAME.UserSettings]: [makeSettings()],
      [Workouts]: [
        ...(REFERENCE_HISTORY[Workouts] ?? []),
        makeWorkout({ startedAt: at('19:00'), lastActionAt: at('19:40') }),
      ],
      [WorkoutExercises]: [
        ...(REFERENCE_HISTORY[WorkoutExercises] ?? []),
        makeWorkoutExercise({ restSec: 180 }),
      ],
      [WorkoutSets]: [
        ...(REFERENCE_HISTORY[WorkoutSets] ?? []),
        makeWorkoutSet({ weight: 80, reps: 8, doneAt: at('19:40') }),
      ],
      [CurrentTimer]: [makeRestTimer({ setId: TEST_ID.WorkoutSet, restEndsAt: at('19:43') })],
    };

    it.each([
      ['active', '19:41'],
      ['asked about', '20:40'],
      ['paused', '23:00'],
    ])(
      'it is no action of it while that one is %s, and neither is its «Отменить»',
      (_name, time) => {
        const model = createMemoryModel(running);
        const before = model.domainState();
        const undo = deleted(model, FIRST, at(time));
        expect(model.getRunningWorkout()).toMatchObject({
          lastActionAt: at('19:40'),
          pausedSec: 0,
        });
        expect(model.getCurrentTimer()).toMatchObject({ restEndsAt: at('19:43') });
        expect(model.execute(undo, at(time)).ok).toBe(true);
        expect(model.domainState()).toEqual(before);
      },
    );
  });
});

describe('RestoreDeletedWorkout', () => {
  it('works once', () => {
    const model = createMemoryModel(REFERENCE_HISTORY);
    const undo = deleted(model, FIRST);
    expect(model.execute(undo).ok).toBe(true);
    const before = model.domainState();
    expect(model.execute(undo)).toEqual(refused('workout_exists'));
    expect(model.domainState()).toEqual(before);
  });

  it('takes no workout that runs, and no card of another one', () => {
    const undo = deleted(createMemoryModel(REFERENCE_HISTORY), FIRST);
    if (undo.kind !== COMMAND_KIND.RestoreDeletedWorkout) throw new Error(undo.kind);
    const { kind, payload } = undo;
    expect(parseCommand({ kind, payload }).ok).toBe(true);
    expect(parseCommand({ kind, payload: { ...payload, state: 'running' } }).ok).toBe(false);
    const cards = payload.cards.map((card) => ({ ...card, workoutId: LAST }));
    expect(parseCommand({ kind, payload: { ...payload, cards } }).ok).toBe(false);
  });
});
