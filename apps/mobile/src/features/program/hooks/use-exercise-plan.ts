import { resolveSettings, setsShown } from '@setvik/shared/exercise';
import { programPlanMessage } from '@setvik/shared/i18n';
import type { ExerciseFields, Locale, SetValues, UserSettings } from '@setvik/shared/model';
import { exerciseInProgram, programSets } from '@setvik/shared/program';
import { useMemo } from 'react';

import { setFieldLooks, setText } from '@/features/exercise';
import { useExerciseFields } from '@/features/library';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useLocale } from '@/lib/i18n/use-messages';
import { formatMinutesSeconds } from '@/lib/number-entry/minutes-seconds';
import { selectSettings } from '@/lib/store/selectors';
import { useAppRows, useAppStore } from '@/lib/store/use-app-store';

import { readSetsOfEach, selectExerciseKey } from '../lib/read-program-workout';

/** The sets as the exercise shows them in the program, and its rest. */
const planOf = (
  exercise: ExerciseFields,
  sets: readonly SetValues[],
  defaults: UserSettings,
  locale: Locale,
) => {
  const settings = resolveSettings(exercise, defaults);
  const looks = setFieldLooks(exercise, settings);
  return programPlanMessage(
    setsShown(exercise, sets, settings).map((set) => setText(looks, set, locale)),
    formatMinutesSeconds(settings.restSec),
  );
};

/** What the program plans of its exercise `id`: «5 × 100×5 · отдых 2:00»; null until the library is read. */
export const useExercisePlan = (id: string): string | null => {
  const locale = useLocale();
  const format = useFormatMessage();
  const row = useAppStore((state) => state.programExercises[id]);
  const library = useExerciseFields(useAppStore((state) => selectExerciseKey(state, id)) ?? '');
  const defaults = useAppStore(selectSettings);
  const inLibrary = useAppRows((state) => readSetsOfEach(state, id).library);
  const own = useAppRows((state) => readSetsOfEach(state, id).own);
  const plan = useMemo(() => {
    if (library === undefined || row === undefined || defaults === null) return null;
    const planned = programSets({ library: inLibrary, own }, () => '');
    return planOf(exerciseInProgram(library, row, defaults), planned, defaults, locale);
  }, [library, row, inLibrary, own, defaults, locale]);
  return plan && format(plan);
};
