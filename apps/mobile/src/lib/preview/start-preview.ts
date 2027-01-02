import { catalogSeedSchema } from '@setvik/shared/model';
import { createMemoryModel } from '@setvik/shared/testing';
import { firstDayOf, localDayOf, monthOf } from '@setvik/shared/workout';

import { SHIPPED_CATALOG, shippedCatalogView } from '../db/shipped-catalog';
import { systemClock, systemZone } from '../runtime/system-clock';
import type { AppState } from '../store/app-state';
import { appStore } from '../store/app-store';
import { registerDispatcher } from '../store/dispatcher-registry';
import { type HistoryReader, registerHistory } from '../store/history-reader';
import { showCatalog, shownCatalogStore } from '../store/shown-catalog-store';
import { toastStore } from '../store/toast-store';
import { projectInto } from '../store/store-writes';
import { createPreviewDispatcher } from './preview-dispatcher';
import { previewSeed } from './preview-fixture';
import type { PreviewParams } from './preview-params';
import {
  PREVIEW_HISTORY,
  PREVIEW_QUERY,
  PREVIEW_WORKOUT,
  previewStateAttribute,
} from './preview-query';

/** Writes onto the page root what the preview shows: of the store, and whether its database opens (the screenshot check). */
const showState = (root: HTMLElement, state: AppState, params: PreviewParams): void => {
  const { settings } = state;
  root.setAttribute(previewStateAttribute(PREVIEW_QUERY.Theme), settings?.theme ?? '');
  root.setAttribute(previewStateAttribute(PREVIEW_QUERY.Mode), settings?.themeMode ?? '');
  root.setAttribute(
    previewStateAttribute(PREVIEW_QUERY.Workout),
    state.runningWorkout === null ? PREVIEW_WORKOUT.None : params.workout,
  );
  root.setAttribute(previewStateAttribute(PREVIEW_QUERY.Programs), params.programs);
  root.setAttribute(previewStateAttribute(PREVIEW_QUERY.History), params.history);
  root.setAttribute(previewStateAttribute(PREVIEW_QUERY.Database), params.database);
};

const unread = (): never => {
  throw new Error('the history of this preview cannot be read');
};

/** What of the history cannot be read: not even how many workouts it has, or each month before this one and how long any workout took. */
const readerOf = (model: HistoryReader, { history }: PreviewParams): HistoryReader => {
  if (history === PREVIEW_HISTORY.Unreadable) return { ...model, getHistorySpan: unread };
  if (history !== PREVIEW_HISTORY.UnreadableMonths) return model;
  const thisMonth = firstDayOf(monthOf(localDayOf(systemClock(), systemZone)));
  return {
    ...model,
    getTimedWorkouts: unread,
    getWorkoutsOfDays: (first, last) =>
      first < thisMonth ? unread() : model.getWorkoutsOfDays(first, last),
  };
};

/**
 * Web previews only: the store filled from a memory model of the fixture, the catalog from the copy
 * the app ships with, and a dispatcher over that model; the page root keeps showing what the store holds of the URL's choice.
 */
export const startPreview = (params: PreviewParams, root: HTMLElement): void => {
  const model = createMemoryModel(
    previewSeed(params, systemClock()),
    catalogSeedSchema.parse(SHIPPED_CATALOG),
  );
  projectInto(appStore, model);
  registerDispatcher(createPreviewDispatcher(model, appStore, toastStore));
  registerHistory(readerOf(model, params));
  showCatalog(shownCatalogStore, shippedCatalogView());
  showState(root, appStore.getState(), params);
  appStore.subscribe((state) => {
    showState(root, state, params);
  });
};
