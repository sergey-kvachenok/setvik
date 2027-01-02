import type { ReadModel, RowChange } from '@setvik/shared/commands';

import type { AppState } from './app-state';
import type { AppStore } from './app-store';
import { applyTouched } from './apply-touched';
import { forgetHistory } from './history-reader';
import { projectModel } from './project-model';
import { touchedRowsOf, touchesHistory } from './touched-rows';

// The only writers of the app store; called by dispatch and the runtime, never by screens.

/** The full projection: on start and when a point update failed. Unchanged slices keep identity. */
export const projectInto = (store: AppStore, model: ReadModel): void => {
  forgetHistory();
  setChanged(store, projectModel(model, store.getState()));
};

/** Point update after a command wrote `changes`: only the rows they touched are read back. */
export const applyTouchedRows = (
  store: AppStore,
  model: ReadModel,
  changes: readonly RowChange[],
): void => {
  const rows = touchedRowsOf(changes);
  if (rows.length === 0) return;
  const before = store.getState();
  const after = applyTouched(model, before, rows);
  // Before the store: who hears of it reads the history anew.
  if (touchesHistory(changes, before, after)) forgetHistory();
  setChanged(store, after);
};

const setChanged = (store: AppStore, next: AppState): void => {
  const state = store.getState();
  const keys = Object.keys(next) as (keyof AppState)[];
  const changed = keys.filter((key) => next[key] !== state[key]);
  if (changed.length > 0) store.setState(Object.fromEntries(changed.map((k) => [k, next[k]])));
};
