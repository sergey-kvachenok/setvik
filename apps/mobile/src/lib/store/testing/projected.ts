import { expect } from 'vitest';

import { createSqliteReadModel } from '../../db/sqlite-read-model';
import { type AppState, INITIAL_APP_STATE } from '../app-state';
import { projectModel } from '../project-model';
import type { Harness } from './harness';

// The approved comparison of the point updates with the full projection (decisions/deliberate-twins.md,
// "Store projection").

/** Every slice of the projection. */
export const projectionOf = (state: AppState): object =>
  Object.fromEntries(
    (Object.keys(INITIAL_APP_STATE) as (keyof AppState)[]).map((slice) => [slice, state[slice]]),
  );

export const expectProjected = ({ db, store }: Pick<Harness, 'db' | 'store'>): void => {
  const model = createSqliteReadModel(db);
  expect(projectionOf(store.getState())).toEqual(projectModel(model, INITIAL_APP_STATE));
};
