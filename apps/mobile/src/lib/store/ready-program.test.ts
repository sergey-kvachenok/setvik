import { COMMAND_KIND } from '@setvik/shared/commands';
import { type ReadyProgram, readyProgramsSchema, TABLE_NAME } from '@setvik/shared/model';
import { takenProgramOf } from '@setvik/shared/program';
import source from '@setvik/shared/ready-programs.json';
import { testUuid } from '@setvik/shared/testing';
import { expect, it } from 'vitest';

import { createSqliteReadModel } from '../db/sqlite-read-model';
import { shippedCatalogView, SHIPPED_CATALOG } from '../db/shipped-catalog';
import { storeShippedCatalog } from '../db/catalog-store';
import { countingDb } from '../db/testing/counting-db';
import { createHarness, openSettingsDb } from './testing/harness';
import { expectProjected } from './testing/projected';

// A ready program is taken over the real SQLite and catalog, and «Отменить».

const PROGRAMS = readyProgramsSchema.parse(source).programs;
const catalog = new Map(shippedCatalogView().map((row) => [row.slug, row]));
const setsIn = ({ workouts }: ReadyProgram) =>
  workouts.flatMap(({ exercises }) => exercises).reduce((all, { sets }) => all + sets, 0);
const bySize = PROGRAMS.toSorted((a, b) => setsIn(a) - setsIn(b));

const app = () => {
  const db = countingDb(openSettingsDb());
  storeShippedCatalog(db, SHIPPED_CATALOG);
  const h = createHarness(db);
  let id = 0;
  const take = (program: ReadyProgram) => {
    const exerciseOf = (slug: string) => catalog.get(slug) ?? expect.fail(slug);
    const payload = takenProgramOf(program, 'ru', exerciseOf, () => testUuid((id += 1)));
    db.reset();
    const taken = h.dispatch({ kind: COMMAND_KIND.TakeReadyProgram, payload });
    if (!taken.ok || taken.inverse === null) throw new Error(JSON.stringify(taken));
    return { statements: db.byOp(), undo: taken.inverse };
  };
  return { ...h, db, take };
};

it.each(PROGRAMS)('$slug stands whole in the store, and «Отменить» gives it back', (program) => {
  const h = app();
  const before = h.store.getState();
  const { undo } = h.take(program);
  expectProjected(h);
  expect(createSqliteReadModel(h.db).rows(TABLE_NAME.ProgramExerciseSets)).toHaveLength(
    setsIn(program),
  );
  expect(h.dispatch(undo).ok).toBe(true);
  expect(h.store.getState()).toEqual(before);
  expectProjected(h);
});

it('the largest one asks and undoes with no more statements than the smallest', () => {
  const statementsOf = (program: ReadyProgram | undefined) => {
    if (program === undefined) throw new Error('no ready program');
    const h = app();
    const { statements, undo } = h.take(program);
    h.db.reset();
    h.dispatch(undo);
    return [statements, h.db.byOp()];
  };
  expect(setsIn(bySize.at(-1) ?? expect.fail())).toBeGreaterThan(100);
  expect(statementsOf(bySize.at(-1))).toEqual(statementsOf(bySize[0]));
});
