import { describe, expect, it } from 'vitest';

import { setsLeft } from '../program/differences-left';
import { takenProgramOf } from '../program/ready-program';
import { catalogRowsOf } from '../model/catalog-rows';
import { catalogSeedSchema } from '../model/catalog-seed';
import { readyProgramsSchema } from '../model/ready-program';
import { CATALOG_TABLE } from '../model/table-shape/catalog-tables';
import { testUuid } from '../testing/ids';
import catalogSource from './catalog.json';
import source from './ready-programs.json';

// The source of the ready programs against its schema and against the catalog. What they are called and say is
// not repeated here: it may still change.

const { programs } = readyProgramsSchema.parse(source);
const rows = catalogRowsOf(catalogSeedSchema.parse(catalogSource))[CATALOG_TABLE.Exercises];
const inCatalog = new Map(rows.map((row) => [row.slug, row]));

const [example] = programs;
const accepts = (changed: object) =>
  readyProgramsSchema.safeParse({ programs: [{ ...example, ...changed }] }).success;
const withExercise = (exercise: object) => ({
  workouts: [{ ...example?.workouts[0], exercises: [exercise] }],
});

describe('a ready program', () => {
  it.each([
    ['repetitions', withExercise({ slug: 'back-squat', sets: 3, reps: 5 }), true],
    ['seconds', withExercise({ slug: 'plank', sets: 3, timeSec: 30 }), true],
    ['both of a set', withExercise({ slug: 'plank', sets: 3, reps: 5, timeSec: 30 }), false],
    ['neither of a set', withExercise({ slug: 'plank', sets: 3 }), false],
    ['a weight', withExercise({ slug: 'back-squat', sets: 3, reps: 5, weight: 60 }), false],
    ['no set', withExercise({ slug: 'back-squat', sets: 0, reps: 5 }), false],
    ['no repetition', withExercise({ slug: 'back-squat', sets: 3, reps: 0 }), false],
    ['fewer times a week at most than at least', { timesAWeek: { min: 4, max: 3 } }, false],
    ['eight times a week', { timesAWeek: { min: 3, max: 8 } }, false],
    ['a level the requirements have not', { level: 'expert' }, false],
    ['no workout', { workouts: [] }, false],
    ['a name in one language alone', { names: { ru: 'Name' } }, false],
    ['a name longer than of a program of the user', { names: long(41) }, false],
    ['one of that length', { names: long(40) }, true],
  ])('with %s', (_, changed, isAccepted) => {
    expect(accepts(changed)).toBe(isAccepted);
  });
});

function long(length: number) {
  const name = 'x'.repeat(length);
  return { ru: name, en: name, pl: name };
}

describe('ready-programs.json', () => {
  it('has the fifteen programs of requirements 6.5, from the simple ones to the hard ones', () => {
    const levels = programs.map(({ level }) => level);
    const times = (count: number, level: string) => Array.from({ length: count }, () => level);
    expect(levels).toEqual([
      ...times(8, 'beginner'),
      ...times(5, 'intermediate'),
      ...times(2, 'advanced'),
    ]);
  });

  it.each(programs)(
    '$slug: its exercises are in the catalog and record what its sets have',
    (one) => {
      for (const { slug, sets, ...numbers } of one.workouts.flatMap(({ exercises }) => exercises)) {
        const exercise = inCatalog.get(slug);
        expect(exercise, slug).toMatchObject({ isRetired: false });
        if (exercise === undefined) return;
        const none = { weight: null, weightUnit: null, distance: null, distanceUnit: null };
        const set = { ...none, reps: null, timeSec: null, ...numbers };
        expect(setsLeft(exercise, [set]), slug).toEqual([set]);
        // Seconds only for an exercise with a time.
        expect('timeSec' in numbers, slug).toBe(exercise.type === 'time');
        expect(sets).toBeGreaterThan(0);
      }
    },
  );

  it.each(programs)('$slug: a change of what was taken leaves it as it is', (one) => {
    const before = structuredClone(one);
    const exerciseOf = (slug: string) => inCatalog.get(slug) ?? expect.fail(slug);
    let id = 0;
    const take = () => takenProgramOf(one, 'ru', exerciseOf, () => testUuid((id += 1)));
    const taken = take();
    for (const { exercises } of taken.workouts) {
      for (const { sets } of exercises) for (const set of sets) set.reps = 99;
      exercises.length = 0;
    }
    taken.name = 'Мой';
    expect(one).toEqual(before);
    expect(take().workouts.map(({ exercises }) => exercises.length)).toEqual(
      before.workouts.map(({ exercises }) => exercises.length),
    );
  });
});
