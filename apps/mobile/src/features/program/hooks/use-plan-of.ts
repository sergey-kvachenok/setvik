import { resolveSettings, setsShown } from '@setvik/shared/exercise';
import type { ExerciseFields, Locale, SetValues, UserSettings } from '@setvik/shared/model';
import { exerciseInProgram, programSets } from '@setvik/shared/program';
import { useMemo } from 'react';

import { plannedFieldLooks, setText } from '@/features/exercise';
import { useExerciseFields } from '@/features/library';
import { useLocale } from '@/lib/i18n/use-messages';
import { formatMinutesSeconds } from '@/lib/number-entry/minutes-seconds';
import { readSetsOfEach, selectExerciseKey } from '@/lib/store/program-selectors';
import { selectSettings } from '@/lib/store/selectors';
import { useAppRows, useAppStore } from '@/lib/store/use-app-store';

/** Each set, and the rest after one, as they are written. */
type Plan = { readonly sets: readonly string[]; readonly rest: string };

/** The sets as the exercise shows them in the program, and its rest. */
const planOf = (
  exercise: ExerciseFields,
  sets: readonly SetValues[],
  defaults: UserSettings,
  locale: Locale,
): Plan => {
  const settings = resolveSettings(exercise, defaults);
  const looks = plannedFieldLooks(exercise, settings);
  return {
    sets: setsShown(exercise, sets, settings).map((set) => setText(looks, set, locale)),
    rest: formatMinutesSeconds(settings.restSec),
  };
};

/** What the program plans of its exercise `id`; null until the library is read. */
export const usePlanOf = (id: string): Plan | null => {
  const locale = useLocale();
  const row = useAppStore((state) => state.programExercises[id]);
  const library = useExerciseFields(useAppStore((state) => selectExerciseKey(state, id)) ?? '');
  const defaults = useAppStore(selectSettings);
  const inLibrary = useAppRows((state) => readSetsOfEach(state, id).library);
  const own = useAppRows((state) => readSetsOfEach(state, id).own);
  return useMemo(() => {
    if (library === undefined || row === undefined || defaults === null) return null;
    const planned = programSets({ library: inLibrary, own }, () => '');
    return planOf(exerciseInProgram(library, row, defaults), planned, defaults, locale);
  }, [library, row, inLibrary, own, defaults, locale]);
};
