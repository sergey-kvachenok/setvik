import { useMemo } from 'react';

import { useLocale } from '@/lib/i18n/use-messages';
import type { AppState } from '@/lib/store/app-state';
import { readAppState, useAppStore, useShownCatalog } from '@/lib/store/use-app-store';

import { readExerciseName } from '../lib/read-exercise-name';

/**
 * The names the library has now for exercises by their keys there, in one list. It is made of two stores, so each is
 * watched for the same value (useExerciseField).
 */
export const useExerciseNames = (
  keysIn: (state: AppState) => readonly (string | null)[],
): readonly string[] => {
  const locale = useLocale();
  const read = () =>
    JSON.stringify(readAppState(keysIn).map((key) => readExerciseName(key, locale)));
  useAppStore(read);
  const text = useShownCatalog(read);
  return useMemo(() => JSON.parse(text) as readonly string[], [text]);
};
