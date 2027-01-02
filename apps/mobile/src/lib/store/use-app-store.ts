import { useMemo } from 'react';
import { useStore } from 'zustand';
import { useShallow } from 'zustand/react/shallow';

import type { Catalog } from '../db/catalog-view';
import type { AppState } from './app-state';
import { appStore } from './app-store';
import { historyVersionStore } from './history-version';
import { shownCatalogStore } from './shown-catalog-store';
import {
  selectIsToastInSheet,
  selectToast,
  selectToastFloor,
  selectToastTop,
  type ToastRequest,
  toastStore,
} from './toast-store';

// The only ways components read the app's stores (lint forbids importing zustand elsewhere).
// A selector returns a stored value or a primitive; a component never subscribes to the whole
// state.

/** A stored slice, row or primitive; re-renders when it changes by identity. */
export const useAppStore = <T>(selector: (state: AppState) => T): T => useStore(appStore, selector);

/** Several stored rows; re-renders when one of them changes, comes or goes. */
export const useAppRows = <T>(selector: (state: AppState) => readonly T[]): readonly T[] =>
  useAppStore(useShallow(selector));

/**
 * Something made of the rows, a new object each time, of plain data: the same object until what it says changes. It is
 * compared as text, so it is for the few things of one screen.
 */
export const useAppValue = <T>(read: (state: AppState) => T): T => {
  const text = useAppStore((state) => JSON.stringify(read(state)));
  return useMemo(() => JSON.parse(text) as T, [text]);
};

/** What the store has now, for a screen that opens with it and does not follow it afterwards. */
export const readAppState = <T>(selector: (state: AppState) => T): T =>
  selector(appStore.getState());

/** Tells of every change of the store, for what depends on the clock as well; returns the unsubscribe. */
export const watchAppState = (listener: () => void): (() => void) => appStore.subscribe(listener);

/** The catalog as it is now, for the same; null until it is read. */
export const readShownCatalog = (): Catalog | null => shownCatalogStore.getState().catalog;

/** The toast on screen, or null (the toast channel is a store of its own). */
export const useToast = (): ToastRequest | null => useStore(toastStore, selectToast);

/** Where the toast on screen begins in the window; null without one, and until it has its place. */
export const useToastTop = (): number | null => useStore(toastStore, selectToastTop);

/** How high the bar is that a toast stands above; null: it stands above the tab bar. */
export const useToastFloor = (): number | null => useStore(toastStore, selectToastFloor);

/** Whether an open sheet shows the toast in its own window. */
export const useIsToastInSheet = (): boolean => useStore(toastStore, selectIsToastInSheet);

/** Something of the exercise catalog, by a selector as `useAppStore` takes; the catalog is null until it is read. */
export const useShownCatalog = <T>(selector: (catalog: Catalog | null) => T): T =>
  useStore(shownCatalogStore, ({ catalog }) => selector(catalog));

/** Another number whenever the history may be another one: what a screen has read of it (past-workouts.ts) is then old. */
export const useHistoryVersion = (): number =>
  useStore(historyVersionStore, ({ version }) => version);
