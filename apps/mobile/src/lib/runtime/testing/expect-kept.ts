import { besideLastAction } from '@setvik/shared/testing';
import { expect } from 'vitest';

import { snapshotLocalDb } from '../../db/testing/snapshot';
import { projectionOf } from '../../store/testing/projected';
import type { StartedApp } from './start-app';

// Tests only: what holds of everything the user makes, whichever feature makes it.

/** The app shows `expected` after it was killed and started again: what it showed before, and no more. */
export const expectKept = (app: StartedApp, expected: object): StartedApp => {
  const shown = projectionOf(app.state());
  const stored = snapshotLocalDb(app.db);
  const again = app.restart();
  expect(again.state()).toMatchObject(expected);
  expect(projectionOf(again.state())).toEqual(shown);
  expect(snapshotLocalDb(app.db)).toEqual(stored);
  return again;
};

/** «Отменить» of what `act` does gives every row as it was, the last action too, and a restart keeps them so. */
export const expectAsItWas = (
  app: StartedApp,
  act: () => ReturnType<StartedApp['run']>,
  seen: (rows: unknown) => unknown = (rows) => rows,
): void => {
  const before = seen(app.rows());
  const { inverse } = act();
  expect(seen(app.rows())).not.toEqual(before);
  if (inverse === null) throw new Error('no «Отменить»');
  app.run(inverse);
  expect(seen(app.rows())).toEqual(before);
  expect(seen(app.restart().rows())).toEqual(before);
};

/** The same of an «Отменить» that is an action itself. */
export const expectUndone = (app: StartedApp, act: () => ReturnType<StartedApp['run']>): void => {
  expectAsItWas(app, act, besideLastAction);
};
