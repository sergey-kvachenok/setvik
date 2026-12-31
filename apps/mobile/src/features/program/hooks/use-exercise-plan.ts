import { programPlanMessage } from '@setvik/shared/i18n';

import { useFormatMessage } from '@/lib/i18n/use-format-message';

import { usePlanOf } from './use-plan-of';

/** What the program plans of its exercise `id`: «5 × 100×5 · отдых 2:00»; null until the library is read. */
export const useExercisePlan = (id: string): string | null => {
  const format = useFormatMessage();
  const plan = usePlanOf(id);
  return plan && format(programPlanMessage(plan.sets, plan.rest));
};
