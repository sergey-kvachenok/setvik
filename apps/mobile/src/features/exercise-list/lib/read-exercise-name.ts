import type { Locale } from '@setvik/shared/model';

import { NO_NUMBER } from '@/components/ui';
import { exerciseIn } from '@/features/library';
import { readAppState, readShownCatalog } from '@/lib/store/use-app-store';

/** The name the library has for an exercise by its key there, for a gesture; `useExerciseName` for a component. */
export const readExerciseName = (key: string | null, locale: Locale): string =>
  (key === null
    ? undefined
    : readAppState((state) => exerciseIn(readShownCatalog() ?? [], state, key, locale)?.name)) ??
  NO_NUMBER;
