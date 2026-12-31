import { describe, expect, it } from 'vitest';

import { PROGRAM_STATUS } from '../../model/program';
import { formatMessage } from '../../i18n/format';
import type { Locale } from '../../model/constants';
import { type ReadyProgram, readyProgramsSchema } from '../../model/ready-program';
import { TABLE_NAME } from '../../model/row-change-tables';
import type { Recording } from '../../exercise/exercise-type';
import { takenProgramOf } from '../../program/ready-program';
import {
  createMemoryModel,
  DEADLIFT,
  inverseOf,
  makeArchivedExercise,
  makeCatalog,
  makeCommand,
  makeExerciseEdits,
  makeProgram,
  makeProgramWorkout,
  type MemoryModel,
  type MemorySeed,
  PLANK,
  roundTrip,
  SQUAT,
  TEST_ID,
  testUuid,
} from '../../testing';
import { describeCommand } from '../describe/describe-command';
import { COMMAND_KIND } from '../vocabulary';
import { libraryFieldsOf } from './library-exercise-of';
import { programsInOrder } from './known-programs';

// A ready program becomes one of the user's (requirements 6.5), and its «Отменить».

const { Programs, ProgramWorkouts, ProgramExercises, ProgramExerciseSets } = TABLE_NAME;
const CATALOG = makeCatalog(1, SQUAT, DEADLIFT, PLANK);
const inAll = (name: string) => ({ ru: name, en: `${name} en`, pl: `${name} pl` });
const READY: ReadyProgram = (() => {
  const [program] = readyProgramsSchema.parse({
    programs: [
      {
        slug: 'example',
        level: 'beginner',
        timesAWeek: { min: 2, max: 3 },
        names: inAll('Пример'),
        about: inAll('О нём.'),
        workouts: [
          {
            names: inAll('День А'),
            exercises: [
              { slug: 'squat', sets: 2, reps: 5 },
              { slug: 'plank', sets: 1, timeSec: 30 },
            ],
          },
          { names: inAll('День Б'), exercises: [{ slug: 'deadlift', sets: 1, reps: 3 }] },
        ],
      },
    ],
  }).programs;
  if (program === undefined) throw new Error('no program');
  return program;
})();

const withSplit: MemorySeed = {
  [Programs]: [
    makeProgram({ status: PROGRAM_STATUS.Idle }),
    makeProgram({ id: testUuid(100), name: 'Дома', position: 1 }),
  ],
  [ProgramWorkouts]: [
    makeProgramWorkout(),
    makeProgramWorkout({ id: testUuid(110), programId: testUuid(100), name: 'Дома А' }),
  ],
};

/** The gesture: what the library of `model` has decides what comes along. */
const take = (
  model: MemoryModel,
  { from = 200, locale = 'ru' }: { readonly from?: number; readonly locale?: Locale } = {},
) => {
  let id = from - 1;
  const exerciseOf = (exerciseSlug: string): Recording => {
    const named = { exerciseSlug, exerciseId: null };
    const found = libraryFieldsOf(model, [named]);
    const fields = found.ok ? found.fieldsOf(named) : null;
    return fields ?? expect.fail(exerciseSlug);
  };
  const payload = takenProgramOf(READY, locale, exerciseOf, () => testUuid((id += 1)));
  return makeCommand(COMMAND_KIND.TakeReadyProgram, payload);
};
const TAKEN = testUuid(200);
const modelOf = (seed: MemorySeed = {}) => createMemoryModel(seed, CATALOG);
const listed = (model: MemoryModel) =>
  programsInOrder(model).map(
    ({ name, position, status }) =>
      `${String(position)} ${name}${status === PROGRAM_STATUS.Active ? ' *' : ''}`,
  );
/** The exercises of the taken program in their order, each with its sets as «reps/seconds». */
const planned = (model: MemoryModel) =>
  model.getProgramWorkouts(TAKEN).map(({ id }) =>
    model.getProgramExercises([id]).map((row) => {
      const sets = model.getProgramExerciseSets([row.id]);
      const said = sets.map(({ reps, timeSec }) => `${String(reps)}/${String(timeSec)}`);
      return [row.exerciseSlug, ...said].join(' ');
    }),
  );

describe('TakeReadyProgram', () => {
  it('stands the last, active, with its first workout next, all of its exercises and their sets', () => {
    const model = modelOf(withSplit);
    expect(model.execute(take(model)).ok).toBe(true);
    expect(listed(model)).toEqual(['0 Мой сплит', '1 Дома', '2 Пример *']);
    expect(
      model
        .getProgramWorkouts(TAKEN)
        .map(({ name, position, isNext, isDoneInRound }) => [
          name,
          position,
          isNext,
          isDoneInRound,
        ]),
    ).toEqual([
      ['День А', 0, true, false],
      ['День Б', 1, false, false],
    ]);
    expect(planned(model)).toEqual([['squat 5/null 5/null', 'plank null/30'], ['deadlift 3/null']]);
    const sets = model.rows(ProgramExerciseSets);
    expect(sets.every(({ weight, isCustomized }) => weight === null && !isCustomized)).toBe(true);
    const [squat] = model.rows(ProgramExercises);
    expect(squat).toMatchObject({ position: 0, isWithPrevious: false, restSec: null });
  });

  it('is named in the language of the moment', () => {
    const model = modelOf();
    model.execute(take(model, { locale: 'pl' }));
    expect(listed(model)).toEqual(['0 Пример pl *']);
    expect(model.getProgramWorkouts(TAKEN).map(({ name }) => name)).toEqual([
      'День А pl',
      'День Б pl',
    ]);
  });

  it('«Отменить» takes it away and makes the one that was active so again, not the first', () => {
    const { before, after } = (() => {
      const model = modelOf(withSplit);
      return roundTrip(model, take(model));
    })();
    expect(after).toEqual(before);
  });

  it('«Отменить» of the first program leaves none', () => {
    const model = modelOf();
    const { before, after, undoResult } = roundTrip(model, take(model));
    expect(undoResult?.ok).toBe(true);
    expect(after).toEqual(before);
    expect(model.rows(Programs)).toEqual([]);
  });

  it('«Отменить» takes what was added to it since, and keeps the one that was made active since', () => {
    const model = modelOf(withSplit);
    const undo = inverseOf(model.execute(take(model)));
    model.execute(
      makeCommand(COMMAND_KIND.AddProgramWorkout, {
        id: testUuid(500),
        programId: TAKEN,
        name: 'День В',
      }),
    );
    model.execute(makeCommand(COMMAND_KIND.ActivateProgram, { id: TEST_ID.Program }));
    if (undo === null) throw new Error('no inverse');
    model.execute(undo);
    expect(listed(model)).toEqual(['0 Мой сплит *', '1 Дома']);
    expect(model.rows(ProgramWorkouts)).toHaveLength(2);
    expect(model.execute(undo)).toEqual({ ok: false, refusal: 'program_not_found' });
  });

  it('taken twice is two programs', () => {
    const model = modelOf();
    model.execute(take(model));
    model.execute(take(model, { from: 300 }));
    expect(listed(model)).toEqual(['0 Пример', '1 Пример *']);
    expect(model.rows(ProgramExercises)).toHaveLength(6);
  });

  it('an exercise in the archive comes along and stays in the archive', () => {
    const archived = [makeArchivedExercise({ exerciseSlug: 'squat', exerciseId: null })];
    const model = modelOf({ [TABLE_NAME.ArchivedExercises]: archived });
    model.execute(take(model));
    expect(planned(model)[0]).toEqual(['squat 5/null 5/null', 'plank null/30']);
    expect(model.rows(TABLE_NAME.ArchivedExercises)).toEqual(archived);
  });

  it.each([
    ['bodyweight', 'squat 5/null 5/null'],
    // Nothing of its sets is left, so they are the library's.
    ['time', 'squat'],
  ] as const)('one the user made %s gets only what that records', (type, row) => {
    const edits = makeExerciseEdits({ exerciseSlug: 'squat', type });
    const model = modelOf({ [TABLE_NAME.ExerciseEdits]: [edits] });
    expect(model.execute(take(model)).ok).toBe(true);
    expect(planned(model)[0]?.[0]).toBe(row);
  });

  it('is refused whole with a set its exercise does not record, or with an exercise there is not', () => {
    const model = modelOf();
    const { payload } = take(model);
    const withFirst = (changed: object) => ({
      ...payload,
      workouts: payload.workouts.map((workout) => ({
        ...workout,
        exercises: workout.exercises.map((one, at) => (at === 0 ? { ...one, ...changed } : one)),
      })),
    });
    const execute = (changed: object) =>
      model.execute(makeCommand(COMMAND_KIND.TakeReadyProgram, withFirst(changed)));
    expect(execute({ exerciseSlug: 'plank' })).toEqual({ ok: false, refusal: 'invalid_payload' });
    expect(execute({ exerciseSlug: 'gone' })).toEqual({
      ok: false,
      refusal: 'catalog_exercise_not_found',
    });
    expect(model.rows(Programs)).toEqual([]);
    model.execute(take(model));
    expect(model.execute(take(model))).toEqual({ ok: false, refusal: 'program_exists' });
  });

  it('is said by its name', () => {
    const model = modelOf();
    const said = describeCommand(take(model), model);
    expect(said?.ok === true && formatMessage('ru', said.message)).toBe(
      'Программа «Пример» — активная',
    );
  });
});
