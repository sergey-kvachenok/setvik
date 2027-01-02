import { makeCatalog, SQUAT, TEST_ID, testIsoAt, testUuid } from '@setvik/shared/testing';
import { describe, expect, it } from 'vitest';

import { storeShippedCatalog } from './catalog-store';
import type { SqlValue } from './local-db';
import { EVERY_TABLE } from './testing/every-table';
import { openMigratedNodeDb } from './testing/node-local-db';
import { seedChanges } from './testing/seed';
import { snapshotLocalDb } from './testing/snapshot';
import { writeRowChanges } from './write-row-changes';

// What the database itself refuses, written past the commands and past the writer. The values are
// literal examples of the rules, one per kind of check, never read from the schemas.

const phone = () => {
  const db = openMigratedNodeDb();
  storeShippedCatalog(db, makeCatalog(1, SQUAT));
  writeRowChanges(db, seedChanges(EVERY_TABLE));
  return db;
};

const NONE = testUuid(999);
const BEFORE_IT_BEGAN = testIsoAt(-60);
const NEW = testUuid(998);
const bytes = new Uint8Array([97]) as unknown as SqlValue;

type Write = readonly [name: string, sql: string, ...values: SqlValue[]];

const eachOf = (writes: readonly Write[]) =>
  it.each(writes.map(([name, sql, ...values]) => [name, { sql, values }] as const));

/** The statement alone fails, and leaves everything as it was. */
const refuses = (sql: string, values: readonly SqlValue[], why: RegExp): void => {
  const db = phone();
  const before = snapshotLocalDb(db);
  expect(() => {
    db.run(sql, values);
  }).toThrow(why);
  expect(snapshotLocalDb(db)).toEqual(before);
};

const takes = (sql: string, values: readonly SqlValue[]): void => {
  const db = phone();
  db.run(sql, values);
};

const SET = 'UPDATE workout_sets SET';
const LEFT_AND_RIGHT = `${SET} reps = NULL, reps_left = ?, reps_right = ?`;
const NOT_DONE = 'is_done = 0, done_at = NULL, reps = NULL';
const EXERCISE = 'UPDATE exercises SET';
/** The rest that runs after the one set there is; the row of the one that ended follows the same set. */
const TIMER = 'UPDATE current_timer SET';
const ENDED = 'UPDATE ended_rest SET';
const PROGRAM = 'UPDATE programs SET';
const PROGRAM_WORKOUT = 'UPDATE program_workouts SET';
const PROGRAM_EXERCISE = 'UPDATE program_exercises SET';
const STARTED_FROM = 'UPDATE workouts SET program_workout_id = ?, name = ?, program_name = ?';
const PLANNED_REST = 'UPDATE workout_exercises SET rest_sec = ?';
const TAKEN_REST = `${SET} rest_before_sec = ?`;
const CARD_PLACE = 'UPDATE workout_exercises SET position = ?';
const OF_PROGRAM = 'UPDATE workout_exercises SET program_exercise_id = ?';
const CARD = 'UPDATE workout_exercises SET';
const IN_PLACE_OF = `${CARD} replaced_program_exercise_id = ?`;
const REST = 'UPDATE user_settings SET default_rest_sec = ?';
const START = 'UPDATE workouts SET started_at = ?';
/** The workout there is runs, so an end comes with the state. */
const END = "UPDATE workouts SET state = 'finished', last_action_at = NULL, finished_at = ?";
const PAUSED = 'UPDATE workouts SET paused_sec = ?';
const DAY = 'UPDATE workouts SET local_day = ?';
/** Of a row no other one names. */
const ID = 'UPDATE archived_groups SET id = ?';

describe('a value outside its domain is refused', () => {
  eachOf([
    ['a word that is not on the list', "UPDATE user_settings SET theme = 'neon'"],
    ['a flag that is neither on nor off', 'UPDATE user_settings SET rest_timer_enabled = 2'],
    ['a timer that neither goes on by itself nor does not', `${TIMER} goes_on = 2`],
    ['a rest shorter than the shortest', REST, 4],
    ['a rest below none', REST, -1],
    ['a rest with a part of a second', REST, 90.5],
    ['a rest that is a text', REST, 'long'],
    ['a rest longer than the longest', REST, 601],
    ['a rest past 32 bits', REST, 2_147_483_648],
    ['a planned rest of a card shorter than the shortest', PLANNED_REST, 4],
    ['a planned rest of a card longer than the longest', PLANNED_REST, 601],
    ['a planned rest of an exercise longer than the longest', `${EXERCISE} rest_sec = ?`, 601],
    ['no planned rest of a card', PLANNED_REST, null],
    ['a rest that took less than nothing', TAKEN_REST, -1],
    ['a rest that took a part of a second', TAKEN_REST, 90.5],
    ['a flag of the rest that is neither', `${SET} is_rest_approximate = 2`],
    ['a set that is neither done nor not', `${SET} is_done = 2`],
    ['no word of whether it is done', `${SET} is_done = ?`, null],
    ['a warm-up that is neither one nor not', `${SET} is_warm_up = 2`],
    ['no word of whether it is one', `${SET} is_warm_up = ?`, null],
    ['an end of the rest that is a word', `${TIMER} rest_ends_at = 'soon'`],
    ['a start of a set in another form', `${TIMER} rest_ends_at = NULL, set_starts_at = '10:00'`],
    ['a tap on «Начать подход» in another form', `${ENDED} ended_at = '10:00'`],
    ['no repetitions', `${SET} reps = ?`, 0],
    ['no repetitions of the left', LEFT_AND_RIGHT, 0, 8],
    ['repetitions of the right that are a text', LEFT_AND_RIGHT, 8, 'many'],
    ['more of the right than there may be', LEFT_AND_RIGHT, 8, 10_000],
    ['sides of a card there are not', "UPDATE workout_exercises SET sides = 'left'"],
    ['no word of the sides of a card', 'UPDATE workout_exercises SET sides = NULL'],
    ['sides of an exercise there are not', `${EXERCISE} sides = 'left'`],
    ['sides of the edits there are not', "UPDATE exercise_edits SET sides = ''"],
    ['a place before the first', `${SET} position = ?`, -1],
    ['a place of a card before the first', CARD_PLACE, -1],
    ['a place of a card between two', CARD_PLACE, 0.5],
    ['a place of a card that is a word', CARD_PLACE, 'last'],
    ['numbers from a time there is not', "UPDATE workout_exercises SET numbers_from = 'worst'"],
    ['no place of a set', `${SET} position = ?`, null],
    ['a weight of three decimals', `${SET} weight = ?`, 1.005],
    ['a weight over the most of any unit', `${SET} weight = ?`, 2205.01],
    ['a weight without a bound', `${SET} weight = ?`, Number.POSITIVE_INFINITY],
    ['a weight that is a text', `${SET} weight = ?`, 'heavy'],
    ['an empty name', `${EXERCISE} name = ?`, ''],
    ['a blank name', `${EXERCISE} name = ?`, ' \u00a0\u3000\t'],
    ['a name of 61 characters', `${EXERCISE} name = ?`, '💪'.repeat(61)],
    ['a name with a NUL in it', `${EXERCISE} name = ?`, 'a\u0000b'],
    ['a name that is bytes', `${EXERCISE} name = ?`, bytes],
    ['no name', `${EXERCISE} name = ?`, null],
    ['a blank name of a program', `${PROGRAM} name = ?`, '  '],
    ['a name of a program of 41 characters', `${PROGRAM} name = ?`, 'а'.repeat(41)],
    ['a name of its workout of 41 characters', `${PROGRAM_WORKOUT} name = ?`, 'а'.repeat(41)],
    ['no place of a program', `${PROGRAM} position = ?`, null],
    ['a place of its workout before the first', `${PROGRAM_WORKOUT} position = ?`, -1],
    ['a program that is nothing a program may be', `${PROGRAM} status = ?`, 'finished'],
    ['no word of what a program is', `${PROGRAM} status = ?`, null],
    ['a workout of it neither next nor not', `${PROGRAM_WORKOUT} is_next = ?`, null],
    [
      'a workout of it neither done in the round nor not',
      `${PROGRAM_WORKOUT} is_done_in_round = 2`,
    ],
    ['no word of the round', `${PROGRAM_WORKOUT} is_done_in_round = ?`, null],
    ['an exercise of the program that is a word', OF_PROGRAM, 'squat'],
    ['one it stands in place of that is a word', IN_PLACE_OF, 'squat'],
    ['an answer to the hint of more weight that is none', `${CARD} is_weight_hint_answered = 2`],
    ['no answer to it', `${CARD} is_weight_hint_answered = NULL`],
    ['no place of an exercise in it', `${PROGRAM_EXERCISE} position = ?`, null],
    [
      'an exercise in it neither with the one before nor not',
      `${PROGRAM_EXERCISE} is_with_previous = 2`,
    ],
    ['a kept name of 41 characters', STARTED_FROM, NONE, 'а'.repeat(41), 'Мой сплит'],
    ['an id that is a word', ID, 'chest'],
    ['an id of no version', ID, '00000000-0000-0000-8000-000000000001'],
    ['an id of version 9', ID, '00000000-0000-9000-8000-000000000001'],
    ['an id of another variant', ID, '00000000-0000-4000-c000-000000000001'],
    ['an id with a tail after a NUL', ID, `${NEW}\u0000x`],
    ['a time that is a word', START, 'bad'],
    ['a last action in another form', 'UPDATE workouts SET last_action_at = ?', '10:00'],
    ['pauses below none', PAUSED, -1],
    ['pauses with a part of a second', PAUSED, 0.5],
    ['no word of the pauses', PAUSED, null],
    ['a time that is now', START, 'now'],
    ['a time in another form', START, '2026-01-05 10:00:00'],
    ['a time without milliseconds', START, '2026-01-05T10:00:00Z'],
    ['a time of another zone', START, '2026-01-05T10:00:00.000+03:00'],
    ['a time of the year 0', START, '0000-01-05T10:00:00.000Z'],
    ['a day there is not', START, '2026-02-29T10:00:00.000Z'],
    ['an hour there is not', START, '2026-01-05T24:00:00.000Z'],
    ['no start', START, null],
    ['a state there is not', "UPDATE workouts SET state = 'paused'"],
    ['no state', 'UPDATE workouts SET state = NULL'],
    ['a day of the calendar there is not', DAY, '2026-02-29'],
    ['a day with a time', DAY, '2026-01-05T10:00:00.000Z'],
    ['a day in another form', DAY, '2026-1-5'],
    ['a day that is a word', DAY, 'today'],
    ['a day with a tail after a NUL', DAY, '2026-01-05\u0000x'],
    ['a day of the year 0', DAY, '0000-01-05'],
    ['no day', DAY, null],
  ])('%s', (_name, { sql, values }) => {
    refuses(sql, values, /CHECK constraint failed|NOT NULL constraint failed/);
  });

  eachOf([
    ['no rest', REST, 0],
    ['the shortest rest', REST, 5],
    ['the longest rest', REST, 600],
    ['the longest planned rest of a card', PLANNED_REST, 600],
    ['no planned rest', PLANNED_REST, 0],
    ['a rest that ended as it began', TAKEN_REST, 0],
    ['a rest shorter than a planned one may be', TAKEN_REST, 4],
    ['a rest longer than a planned one may be', TAKEN_REST, 601],
    ['an exact rest and one that is not', `${SET} rest_before_sec = 190, is_rest_approximate = 1`],
    ['a rest that was over before it began', `${TIMER} rest_ends_at = ?`, BEFORE_IT_BEGAN],
    [
      'a set that runs in the place of a rest',
      `${TIMER} set_starts_at = rest_ends_at, rest_ends_at = NULL`,
    ],
    ['no place of a card', CARD_PLACE, null],
    ['a done set of 10 and 8', LEFT_AND_RIGHT, 10, 8],
    ['a done set without repetitions of any kind', LEFT_AND_RIGHT, null, null],
    ['a set done at an unknown time', `${SET} done_at = NULL`],
    ['one side alone before «Готово», the left', `${SET} ${NOT_DONE}, reps_left = 10`],
    ['and the right', `${SET} ${NOT_DONE}, reps_right = 8`],
    ['a card with the sides apart', "UPDATE workout_exercises SET sides = 'apart'"],
    ['an exercise that says nothing of the sides', `${EXERCISE} sides = NULL`],
    ['edits that say the sides are together', "UPDATE exercise_edits SET sides = 'together'"],
    ['the most of any unit', `${SET} weight = ?`, 2205],
    ['the least added weight', `${SET} weight = ?`, -660],
    ['two decimals', `${SET} weight = ?`, 102.35],
    ['a name of 60 characters', `${EXERCISE} name = ?`, '💪'.repeat(60)],
    ['a name of a program of 40 characters', `${PROGRAM} name = ?`, '💪'.repeat(40)],
    ['the last moment there is', START, '9999-12-31T23:59:59.999Z'],
    ['the first one', START, '0001-01-01T00:00:00.000Z'],
    ['an id in capitals', ID, 'ABCDEF00-0000-7000-B000-00000000000A'],
    ['the first id there is', ID, '00000000-0000-0000-0000-000000000000'],
    ['the last one', ID, 'ffffffff-ffff-ffff-ffff-ffffffffffff'],
    ['a leap day', START, '2028-02-29T10:00:00.000Z'],
    ['an end at the start', END, testIsoAt(0)],
    ['a finished workout whose end is unknown', END, null],
    ['the second card with the one before it', `${CARD_PLACE}, is_with_previous = 1`, 1],
    [
      'the second exercise of a program workout with the one before it',
      `${PROGRAM_EXERCISE} position = 1, is_with_previous = 1`,
    ],
    ['the workout of a program there is not, with both names', STARTED_FROM, NONE, 'А', 'Б'],
    ['a name of a workout of no program', STARTED_FROM, null, 'А', null],
    ['an exercise of a program there is not', OF_PROGRAM, NONE],
    ['one it stands in place of that there is not', IN_PLACE_OF, NONE],
    [
      'an answered hint of more weight on a card of a program',
      `${OF_PROGRAM}, is_weight_hint_answered = 1`,
      NONE,
    ],
    ['a leap day of a workout', DAY, '2028-02-29'],
    ['the first day there is', DAY, '0001-01-01'],
  ])('and taken inside it: %s', (_name, { sql, values }) => {
    takes(sql, values);
  });
});

describe('columns that contradict each other are refused', () => {
  eachOf([
    ['an end before the start', END, testIsoAt(-1)],
    ['a running workout without a last action', 'UPDATE workouts SET last_action_at = NULL'],
    ['a last action of a finished workout', "UPDATE workouts SET state = 'finished'"],
    ['an end of a running workout', 'UPDATE workouts SET finished_at = ?', testIsoAt(60)],
    ['an own step chosen and not there', `${EXERCISE} uses_own_weight_step = 1`],
    ['a step without its unit', `${EXERCISE} weight_step = 2.5`],
    [
      'the own equipment and one of the list',
      `${EXERCISE} uses_own_equipment = 1, own_equipment = 'x', equipment = 'cable'`,
    ],
    ['one number and the left', `${SET} reps_left = 8`],
    ['one number and the right', `${SET} reps_right = 8`],
    ['one number and both sides', `${SET} reps_left = 8, reps_right = 8`],
    ['a done set with the left alone', LEFT_AND_RIGHT, 10, null],
    ['a done set with the right alone', LEFT_AND_RIGHT, null, 8],
    ['a rest of about nothing', `${SET} is_rest_approximate = 1`],
    ['a time of a set that is not done', `${SET} is_done = 0`],
    [
      'a rest before a set that is not done',
      `${SET} is_done = 0, done_at = NULL, rest_before_sec = 130`,
    ],
    ['a rest before a set done at an unknown time', `${SET} done_at = NULL, rest_before_sec = 130`],
    [
      'one side alone of a set done at an unknown time',
      `${LEFT_AND_RIGHT}, done_at = NULL`,
      10,
      null,
    ],
    ['a weight without its unit', 'UPDATE exercise_sets SET weight = 0'],
    ['an edited group that is not said to be', "UPDATE exercise_edits SET muscle_group = 'chest'"],
    ['a card of two exercises', "UPDATE workout_exercises SET exercise_slug = 'squat'"],
    ['the first card with the one before it', `${CARD_PLACE}, is_with_previous = 1`, 0],
    ['a card without a place with it', `${CARD_PLACE}, is_with_previous = 1`, null],
    [
      'a card that is of a program and stands in place of another there',
      `${OF_PROGRAM}, replaced_program_exercise_id = ?`,
      NONE,
      NEW,
    ],
    [
      'an answered hint of more weight on a card of no program',
      `${CARD} is_weight_hint_answered = 1`,
    ],
    ['a card of none', 'UPDATE workout_exercises SET exercise_id = NULL'],
    ['an exercise of a program of two', `${PROGRAM_EXERCISE} exercise_slug = 'squat'`],
    ['an exercise of a program of none', `${PROGRAM_EXERCISE} exercise_id = NULL`],
    [
      'the first of a program workout with the one before',
      `${PROGRAM_EXERCISE} is_with_previous = 1`,
    ],
    [
      'another equipment in a program that is not said to be',
      `${PROGRAM_EXERCISE} equipment = 'cable'`,
    ],
    [
      'an own equipment of a program that it does not use',
      `${PROGRAM_EXERCISE} own_equipment = 'x'`,
    ],
    [
      'an own step of a program that it does not use',
      `${PROGRAM_EXERCISE} own_weight_step = 3, weight_step_unit = 'kg'`,
    ],
    ['a weight of a program without its unit', 'UPDATE program_exercise_sets SET weight = 0'],
    ['the workout of a program without its name', STARTED_FROM, NONE, null, 'Б'],
    ['the workout of a program without the name of that program', STARTED_FROM, NONE, 'А', null],
    ['both names without the workout of a program', STARTED_FROM, null, 'А', 'Б'],
    ['the name of a program alone', STARTED_FROM, null, null, 'Б'],
    [
      'a row of the archive of two exercises',
      'UPDATE archived_exercises SET exercise_id = ?',
      TEST_ID.Exercise,
    ],
    ['a row of the archive of none', 'UPDATE archived_exercises SET exercise_slug = NULL'],
    ['a timer of a rest and of a set', `${TIMER} set_starts_at = rest_ends_at`],
    ['a timer of neither', `${TIMER} rest_ends_at = NULL`],
    ['a place of two groups', "UPDATE group_places SET muscle_group = 'chest'"],
  ])('%s', (_name, { sql, values }) => {
    refuses(sql, values, /CHECK constraint failed/);
  });
});

describe('a row that names one that is not there is refused', () => {
  eachOf([
    ['the own exercise of a card', 'UPDATE workout_exercises SET exercise_id = ?', NONE],
    [
      'the catalog exercise of a card',
      'UPDATE workout_exercises SET exercise_id = NULL, exercise_slug = ?',
      'flying',
    ],
    ['the workout of a card', 'UPDATE workout_exercises SET workout_id = ?', NONE],
    ['the card of a set', `${SET} workout_exercise_id = ?`, NONE],
    ['the program of a workout in it', `${PROGRAM_WORKOUT} program_id = ?`, NONE],
    ['the workout of an exercise of a program', `${PROGRAM_EXERCISE} program_workout_id = ?`, NONE],
    ['the own exercise of a program', `${PROGRAM_EXERCISE} exercise_id = ?`, NONE],
    [
      'the catalog exercise of a program',
      `${PROGRAM_EXERCISE} exercise_id = NULL, exercise_slug = ?`,
      'flying',
    ],
    [
      'the exercise of a set of a program',
      'UPDATE program_exercise_sets SET program_exercise_id = ?',
      NONE,
    ],
    ['the set of the timer', `${TIMER} set_id = ?`, NONE],
    ['the set of the ended rest', `${ENDED} set_id = ?`, NONE],
    ['the exercise of a set', 'UPDATE exercise_sets SET exercise_id = ?', NONE],
    ['the edits of a set', 'UPDATE exercise_edit_sets SET edits_id = ?', NONE],
    ['the exercise of the edits', 'UPDATE exercise_edits SET exercise_slug = ?', 'flying'],
    ['the exercise in the archive', 'UPDATE archived_exercises SET exercise_slug = ?', 'flying'],
    [
      'the own exercise in the archive',
      'UPDATE archived_exercises SET exercise_slug = NULL, exercise_id = ?',
      NONE,
    ],
    ['the group of an exercise', `${EXERCISE} own_group_id = ?`, NONE],
    [
      'the group of the edits',
      'UPDATE exercise_edits SET changes_group = 1, own_group_id = ?',
      NONE,
    ],
    ['the group of a place', 'UPDATE group_places SET own_group_id = ?', NONE],
    ['the group in the archive', 'UPDATE archived_groups SET own_group_id = ?', NONE],
    ['the exercise of a name', 'UPDATE catalog_exercise_names SET exercise_slug = ?', 'flying'],
    [
      'the exercise of a synonym',
      "INSERT INTO catalog_exercise_synonyms VALUES (?, 'ru', 'x')",
      'flying',
    ],
    ['a delete of an exercise a card names', 'DELETE FROM exercises'],
    ['a delete of a group its rows name', 'DELETE FROM own_groups'],
    ['a delete of a catalog exercise the user has rows of', 'DELETE FROM catalog_exercises'],
  ])('%s', (_name, { sql, values }) => {
    refuses(sql, values, /FOREIGN KEY constraint failed/);
  });

  it('at the end of the transaction, so the order of its rows does not matter', () => {
    const db = phone();
    db.transaction(() => {
      db.run(`${EXERCISE} own_group_id = ?`, [NEW]);
      db.run("INSERT INTO own_groups (id, name) VALUES (?, 'x')", [NEW]);
    });
    const before = snapshotLocalDb(db);
    expect(() => {
      db.transaction(() => {
        db.run(REST, [30]);
        db.run(`${EXERCISE} own_group_id = ?`, [NONE]);
      });
    }).toThrow('FOREIGN KEY constraint failed');
    expect(snapshotLocalDb(db)).toEqual(before);
    db.transaction(() => {
      db.run(REST, [30]);
    });
  });

  it('and an own exercise in the archive is not deleted, nor is there twice', () => {
    const db = phone();
    db.run('DELETE FROM workouts');
    db.run('DELETE FROM programs');
    db.run('UPDATE archived_exercises SET exercise_slug = NULL, exercise_id = ?', [
      TEST_ID.Exercise,
    ]);
    const before = snapshotLocalDb(db);
    expect(() => {
      db.run('DELETE FROM exercises');
    }).toThrow('FOREIGN KEY constraint failed');
    expect(() => {
      db.run(again('archived_exercises', 'exercise_id'), [NEW]);
    }).toThrow('UNIQUE constraint failed: archived_exercises.exercise_id');
    expect(snapshotLocalDb(db)).toEqual(before);
    db.run('DELETE FROM archived_exercises');
    db.run('DELETE FROM exercises');
  });

  it('and a deleted workout takes its cards and their sets with it', () => {
    const db = phone();
    db.run('DELETE FROM workouts');
    const { workout_exercises, workout_sets, current_timer, ended_rest, exercises } =
      snapshotLocalDb(db);
    expect([workout_exercises, workout_sets, current_timer, ended_rest]).toEqual([[], [], [], []]);
    expect(exercises).toHaveLength(1);
  });

  it('and an exercise a program names is not deleted, though no card names it', () => {
    const db = phone();
    db.run('DELETE FROM workouts');
    expect(() => {
      db.run('DELETE FROM exercises');
    }).toThrow('FOREIGN KEY constraint failed');
    db.run('DELETE FROM program_exercises');
    db.run('DELETE FROM exercises');
  });

  it('and a deleted program takes its workouts with it, and nothing of the workouts there were', () => {
    const db = phone();
    db.run(STARTED_FROM, [TEST_ID.ProgramWorkout, 'Ноги А', 'Мой сплит']);
    db.run(OF_PROGRAM, [TEST_ID.ProgramExercise]);
    const before = snapshotLocalDb(db);
    db.run('DELETE FROM programs');
    expect(snapshotLocalDb(db)).toEqual({
      ...before,
      programs: [],
      program_workouts: [],
      program_exercises: [],
      program_exercise_sets: [],
    });
  });

  it('and a deleted set takes its timer and the rest that ended after it with it', () => {
    const db = phone();
    db.run('DELETE FROM workout_sets');
    const { current_timer, ended_rest, workout_exercises } = snapshotLocalDb(db);
    expect([current_timer, ended_rest, workout_exercises?.length]).toEqual([[], [], 1]);
  });
});

/** The row of a table once more, under another key. */
const again = (table: string, columns: string): string =>
  `INSERT INTO ${table} (id, ${columns}) SELECT ?, ${columns} FROM ${table}`;

describe('a second one of what there is one of is refused', () => {
  eachOf([
    [
      'running workout',
      again('workouts', 'state, started_at, local_day, paused_sec, last_action_at'),
      NEW,
    ],
    ['active program', again('programs', 'name, position, status'), NEW],
    [
      'next workout of a program',
      again('program_workouts', 'program_id, name, position, is_next, is_done_in_round'),
      NEW,
    ],
    ['place of a group', again('group_places', 'muscle_group, own_group_id, position'), NEW],
    ['row of a group in the archive', again('archived_groups', 'muscle_group, own_group_id'), NEW],
    ['row of an exercise in the archive', again('archived_exercises', 'exercise_slug'), NEW],
    ['row with the same key', "INSERT INTO own_groups SELECT id, 'x' FROM own_groups"],
  ])('%s', (_name, { sql, values }) => {
    refuses(sql, values, /UNIQUE constraint failed/);
  });

  it.each([
    ['place', 'group_places', ', position', ', 0'],
    ['row in the archive', 'archived_groups', '', ''],
  ])('%s of a group, own or of the list', (_name, table, column, value) => {
    const db = phone();
    db.run(`DELETE FROM ${table}`);
    const groups = [
      ['chest', null],
      [null, TEST_ID.OwnGroup],
    ];
    const insert = (first: number): void => {
      for (const [n, group] of groups.entries()) {
        db.run(
          `INSERT INTO ${table} (id, muscle_group, own_group_id${column}) VALUES (?, ?, ?${value})`,
          [testUuid(first + n), ...group],
        );
      }
    };
    insert(900);
    expect(() => {
      insert(910);
    }).toThrow(`UNIQUE constraint failed: ${table}.muscle_group`);
    groups.shift();
    expect(() => {
      insert(920);
    }).toThrow(`UNIQUE constraint failed: ${table}.own_group_id`);
  });

  it('row of the edits of an exercise', () => {
    const db = phone();
    db.exec('CREATE TEMP TABLE copy AS SELECT * FROM exercise_edits');
    db.run('UPDATE copy SET id = ?', [NEW]);
    expect(() => {
      db.run('INSERT INTO exercise_edits SELECT * FROM copy');
    }).toThrow('UNIQUE constraint failed: exercise_edits.exercise_slug');
  });

  it.each(['user_settings', 'current_timer', 'ended_rest'])(
    'row of %s, under the key of the first or another',
    (table) => {
      const db = phone();
      db.exec(`CREATE TEMP TABLE copy AS SELECT * FROM ${table}`);
      const insert = () => {
        db.run(`INSERT INTO ${table} SELECT * FROM copy`);
      };
      expect(insert).toThrow('UNIQUE constraint failed');
      db.run('UPDATE copy SET id = ?', ['tablet']);
      expect(insert).toThrow('CHECK constraint failed');
    },
  );

  it('but other programs are there beside the active one, with a next workout of their own and others', () => {
    const db = phone();
    const program = "INSERT INTO programs (id, name, position, status) VALUES (?, 'x', 1, ?)";
    db.run(program, [NEW, 'idle']);
    for (const n of [910, 911]) db.run(program, [testUuid(n), 'archived']);
    const insert =
      'INSERT INTO program_workouts (id, program_id, name, position, is_next, is_done_in_round) VALUES (?, ?, ?, ?, ?, 0)';
    db.run(insert, [testUuid(900), NEW, 'x', 0, 1]);
    for (const n of [1, 2]) db.run(insert, [testUuid(900 + n), NEW, 'x', n, 0]);
  });

  it('but a finished workout stands beside the running one, and places without that kind of group', () => {
    const db = phone();
    const start = '2026-01-01T10:00:00.000Z';
    const insert =
      "INSERT INTO workouts VALUES (?, 'finished', ?, ?, '2026-01-01', 0, NULL, NULL, NULL, NULL)";
    db.run(insert, [NEW, start, '2026-01-01T11:00:00.000Z']);
    // Nor does an end that is unknown make a workout run.
    db.run(insert, [NONE, start, null]);
    for (const [n, group] of ['chest', 'core'].entries()) {
      db.run('INSERT INTO group_places VALUES (?, ?, NULL, 0)', [testUuid(900 + n), group]);
    }
  });
});
