import { resolveSettings, setsShown } from '@tally/shared/exercise';
import { programPlanMessage } from '@tally/shared/i18n';
import type { ExerciseFields, Locale, SetValues, UserSettings } from '@tally/shared/model';
import { programSets } from '@tally/shared/program';
import { useMemo } from 'react';

import { setFieldLooks, setText } from '@/features/exercise';
import { useExerciseFields } from '@/features/library';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useLocale } from '@/lib/i18n/use-messages';
import { formatMinutesSeconds } from '@/lib/number-entry/minutes-seconds';
import { readLibrarySets, selectSettings } from '@/lib/store/selectors';
import { useAppRows, useAppStore } from '@/lib/store/use-app-store';

/** The sets as the exercise shows them in the library, and its rest. */
const planOf = (
  exercise: ExerciseFields,
  library: readonly SetValues[],
  defaults: UserSettings,
  locale: Locale,
) => {
  const settings = resolveSettings(exercise, defaults);
  const looks = setFieldLooks(exercise, settings);
  const sets = setsShown(
    exercise,
    programSets(library, () => ''),
    settings,
  );
  return programPlanMessage(
    sets.map((set) => setText(looks, set, locale)),
    formatMinutesSeconds(settings.restSec),
  );
};

/** What the program plans of an exercise of the library: «5 × 100×5 · отдых 2:00»; null until that is read. */
export const useExercisePlan = (key: string): string | null => {
  const locale = useLocale();
  const format = useFormatMessage();
  const exercise = useExerciseFields(key);
  const defaults = useAppStore(selectSettings);
  const sets = useAppRows<SetValues>((state) => readLibrarySets(state, key));
  const plan = useMemo(
    () =>
      exercise === undefined || defaults === null ? null : planOf(exercise, sets, defaults, locale),
    [exercise, sets, defaults, locale],
  );
  return plan && format(plan);
};
