import { lineupMessage } from '@setvik/shared/i18n';
import { exerciseKeyOf } from '@setvik/shared/model';

import { readExerciseName } from '@/features/exercise-list';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useLocale } from '@/lib/i18n/use-messages';
import { useAppValue, useShownCatalog } from '@/lib/store/use-app-store';

import { readLineupChanges } from '../lib/read-lineup';

/** «Не как в программе: …», of the running workout as it is now; null: there is nothing to say. */
export const useLineup = (): string | null => {
  const locale = useLocale();
  const format = useFormatMessage();
  const catalog = useShownCatalog((shown) => shown);
  const changes = useAppValue((state) =>
    catalog === null ? [] : readLineupChanges(state, catalog),
  );
  const message = lineupMessage(
    changes,
    (exercise) => readExerciseName(exerciseKeyOf(exercise), locale),
    locale,
  );
  return message && format(message);
};
