import { describe, expect, it } from 'vitest';

import { TABLE_NAME } from '../../model/row-change-tables';
import type { Workout } from '../../model/workout';
import {
  createMemoryModel,
  makeCommand,
  makeExercise,
  makeHistory,
  makeProgram,
  makeProgramWorkout,
  makeSettings,
  makeWorkout,
  type MemoryModel,
  type MemorySeed,
  type PastCard,
  pastWorkoutId,
  PLANK,
  SQUAT,
  TEST_DAY,
  TEST_ID,
  testUuid,
} from '../../testing';
import { durationMinutesOf } from '../../workout/running-time';
import { turnCardsOf, turnNow } from '../../workout/turns';
import type { Command } from '../command';
import { COMMAND_KIND } from '../vocabulary';

// «Продолжить тренировку» of the history (requirements 7.1), on the clock of the wall: the workout went from 19:00 to 19:42.

const { Workouts, WorkoutExercises, WorkoutSets, ProgramWorkouts } = TABLE_NAME;
const at = (time: string): string => `${TEST_DAY}T${time}.000Z`;
const LAST = pastWorkoutId(1);
const FIRST_SET = testUuid(8_001_101);
const ENDED: Partial<Workout> = {
  localDay: TEST_DAY,
  startedAt: at('19:00:00'),
  finishedAt: at('19:42:00'),
  pausedSec: 60,
};
const squats = (...doneAt: readonly (string | null)[]): PastCard => ({
  key: SQUAT.slug,
  sets: doneAt.map((time) => ({ weight: 100, reps: 5, doneAt: time })),
});
const CARDS = [squats(at('19:10:00'), at('19:20:00'), null), squats(at('19:30:00'), null)];

const seeded = (
  { workout = {}, cards = CARDS }: { workout?: Partial<Workout>; cards?: readonly PastCard[] } = {},
  more: MemorySeed = {},
) => {
  const past = makeHistory([
    {
      workout: { localDay: '2026-01-04', startedAt: '2026-01-04T19:00:00.000Z' },
      cards: [CARDS[0]!],
    },
    { workout: { ...ENDED, ...workout }, cards },
  ]);
  return createMemoryModel({
    [TABLE_NAME.UserSettings]: [makeSettings()],
    [TABLE_NAME.Exercises]: [makeExercise()],
    ...past,
    ...more,
    [Workouts]: [...(past[Workouts] ?? []), ...(more[Workouts] ?? [])],
  });
};
const reopen = (time = '19:50:00', id = LAST) =>
  makeCommand(COMMAND_KIND.ReopenWorkout, { id, reopenedAt: at(time) });
const run = (model: MemoryModel, ...commands: readonly Command[]): void => {
  for (const command of commands) expect(model.execute(command)).toMatchObject({ ok: true });
};
const finish = (time: string) =>
  makeCommand(COMMAND_KIND.FinishWorkout, {
    id: LAST,
    finishedAt: at(time),
    isLeft: false,
    lineup: null,
  });

describe('the workout that runs again', () => {
  it('is the same one, with its exercises and sets as they are; the time since its end is a pause', () => {
    const model = seeded();
    const [before, ...rows] = [
      model.getWorkout(LAST),
      model.rows(WorkoutExercises),
      model.rows(WorkoutSets),
    ] as const;
    const result = model.execute(reopen());
    expect(result).toMatchObject({ ok: true });
    expect(result).not.toHaveProperty('inverse');
    expect(model.getRunningWorkout()).toEqual({
      ...before,
      state: 'running',
      finishedAt: null,
      // The minute there was, and the eight since 19:42.
      pausedSec: 540,
      lastActionAt: at('19:50:00'),
    });
    expect([model.rows(WorkoutExercises), model.rows(WorkoutSets)]).toEqual(rows);
    expect([model.getCurrentTimer(), model.getEndedRest()]).toEqual([null, null]);
  });

  it('finished again is as long as it was done, without the pause', () => {
    const model = seeded();
    run(model, reopen(), finish('20:00:00'));
    const again = model.getWorkout(LAST);
    expect(again).toMatchObject({ state: 'finished', finishedAt: at('20:00:00') });
    // 42 and 10 minutes, without the minute of before.
    expect(again && durationMinutesOf(again)).toBe(51);
  });

  it.each([
    ['part of a second is no pause', '19:42:00.900', 60],
    ['a clock set back gives none', '19:30:00.000', 60],
    ['a second and a part is one', '19:42:01.900', 61],
  ])('%s', (_name, time, pausedSec) => {
    const model = seeded();
    const reopenedAt = `${TEST_DAY}T${time}Z`;
    run(model, makeCommand(COMMAND_KIND.ReopenWorkout, { id: LAST, reopenedAt }));
    expect(model.getRunningWorkout()?.pausedSec).toBe(pausedSec);
  });

  it('keeps what was corrected, and no rest is recorded with the first set done in it', () => {
    const model = seeded();
    const added = testUuid(500);
    run(
      model,
      makeCommand(COMMAND_KIND.EditPastSet, { id: FIRST_SET, weight: 105 }),
      makeCommand(COMMAND_KIND.AddPastSet, { id: added, workoutExerciseId: testUuid(8_001_100) }),
      reopen(),
    );
    const sets = () => model.getWorkoutSets([testUuid(8_001_100)]);
    expect(sets().map(({ weight, isDone, doneAt }) => [weight, isDone, doneAt])).toEqual([
      [105, true, at('19:10:00')],
      [100, true, at('19:20:00')],
      [100, true, null],
    ]);
    const next = testUuid(8_001_202);
    run(model, makeCommand(COMMAND_KIND.CompleteWorkoutSet, { id: next, doneAt: at('19:55:00') }));
    expect(model.getWorkoutSet(next)).toMatchObject({ isDone: true, restBeforeSec: null });
    run(model, finish('20:00:00'));
    expect(sets()).toHaveLength(3);
  });
});

describe('whose turn it is then', () => {
  const turnOf = (cards: readonly PastCard[], isSuperset = false) => {
    const model = seeded({
      cards: cards.map((card, place) => ({
        ...card,
        settings: { isWithPrevious: isSuperset && place > 0 },
      })),
    });
    run(model, reopen());
    const rows = model.getWorkoutExercises(LAST);
    const sets = model.getWorkoutSets(rows.map(({ id }) => id));
    const turns = turnCardsOf(
      rows.map((card) => ({
        ...card,
        sets: sets.filter(({ workoutExerciseId }) => workoutExerciseId === card.id),
      })),
      { restSetIds: [], sets },
    );
    const turn = turnNow(turns);
    return (
      turn && [
        rows.findIndex(({ id }) => id === turn.cardId),
        model.getWorkoutSet(turn.setId)?.position,
      ]
    );
  };
  /** Done, and nobody knows when. */
  const SOMETIME = { weight: 100, reps: 5, isDone: true, doneAt: null };
  const TO_DO = { weight: 100, reps: 5, doneAt: null };
  const known = (time: string) => ({ weight: 100, reps: 5, doneAt: at(time) });
  const card = (...sets: PastCard['sets']): PastCard => ({ key: PLANK.slug, sets });

  it.each([
    [
      'after the set done last, in a superset from its first exercise',
      [card(known('19:10:00'), TO_DO), card(known('19:30:00'), TO_DO)],
      [1, 1],
      [0, 1],
    ],
    [
      'after the last known one, in a superset in the other exercise',
      [card(known('19:10:00'), SOMETIME, TO_DO), card(SOMETIME, TO_DO)],
      [0, 2],
      [1, 1],
    ],
    [
      'at the first one to do when no time is known',
      [card(SOMETIME), card(SOMETIME, TO_DO)],
      [1, 1],
      [1, 1],
    ],
    [
      'nowhere when all are done and no time is known',
      [card(SOMETIME), card(SOMETIME)],
      null,
      null,
    ],
  ])('%s', (_name, cards, alone, inSuperset) => {
    expect([turnOf(cards), turnOf(cards, true)]).toEqual([alone, inSuperset]);
  });
});

describe('it is refused', () => {
  it.each<[string, MemoryModel, Command, string]>([
    [
      'for a workout there is not',
      seeded(),
      reopen('19:50:00', testUuid(999)),
      'workout_not_found',
    ],
    [
      'for one that is not the last',
      seeded(),
      reopen('19:50:00', pastWorkoutId(0)),
      'workout_over',
    ],
    [
      'for one whose end is not known',
      seeded({ workout: { finishedAt: null } }),
      reopen(),
      'workout_over',
    ],
    [
      'while another runs',
      seeded({}, { [Workouts]: [makeWorkout()] }),
      reopen(),
      'active_workout_exists',
    ],
    [
      'for the one that runs',
      seeded({}, { [Workouts]: [makeWorkout()] }),
      reopen('19:50:00', TEST_ID.Workout),
      'workout_runs',
    ],
  ])('%s', (_name, model, command, refusal) => {
    const before = model.domainState();
    expect(model.execute(command)).toEqual({ ok: false, refusal });
    expect(model.domainState()).toEqual(before);
  });
});

describe('the round of its program', () => {
  const NAMES = ['А', 'Б', 'В', 'Г'];
  const idOf = (name: string) => testUuid(500 + NAMES.indexOf(name));
  const reopened = (round: string, name: string): string => {
    const model = seeded(
      { workout: { programWorkoutId: idOf(name), name, programName: 'Мой сплит' } },
      {
        [TABLE_NAME.Programs]: [makeProgram()],
        [ProgramWorkouts]: round.split(' ').map((one, position) =>
          makeProgramWorkout({
            id: idOf(one.charAt(0)),
            name: one.charAt(0),
            position,
            isNext: one.includes('>'),
            isDoneInRound: one.includes('✓'),
          }),
        ),
      },
    );
    run(model, reopen());
    return model
      .getProgramWorkouts(TEST_ID.Program)
      .map((row) => `${row.name}${row.isDoneInRound ? '✓' : ''}${row.isNext ? '>' : ''}`)
      .join(' ');
  };

  it.each([
    ['it is next again, and not done', 'А✓ Б> В Г', 'А', 'А> Б В Г'],
    ['those that were passed over stay so', 'А Б В✓ Г>', 'В', 'А Б В> Г'],
    [
      'of the last one the round is over, and its marks do not come back',
      'А> Б В Г',
      'Г',
      'А Б В Г>',
    ],
    ['the only one is next all along', 'А>', 'А', 'А>'],
    ['one the user moved since stays', 'А✓ Б В> Г', 'А', 'А✓ Б В> Г'],
    ['a workout that is gone moves nothing', 'Б> В Г', 'А', 'Б> В Г'],
  ])('%s', (_name, round, done, after) => {
    expect(reopened(round, done)).toBe(after);
  });
});
