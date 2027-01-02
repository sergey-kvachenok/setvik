import { listed, minutesMessage, setCountMessage } from '@setvik/shared/i18n';
import type { WorkoutSummary } from '@setvik/shared/workout';

import { useFormatMessage } from '@/lib/i18n/use-format-message';

/** What stands under the name of a workout: «Мой сплит · 51 мин · 14 подходов»; what there is not of it is not written. */
export const useWorkoutLine = ({
  programName,
  minutes,
  sets,
}: Pick<WorkoutSummary, 'programName' | 'minutes' | 'sets'>): string => {
  const format = useFormatMessage();
  return listed([
    ...(programName === null ? [] : [programName]),
    ...(minutes === null ? [] : [format(minutesMessage(minutes))]),
    format(setCountMessage(sets)),
  ]);
};
