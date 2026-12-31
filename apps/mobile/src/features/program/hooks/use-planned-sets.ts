import { plannedSetsMessage } from '@setvik/shared/i18n';

import { useFormatMessage } from '@/lib/i18n/use-format-message';

import { usePlanOf } from './use-plan-of';

/** The sets of that plan alone: «5 × 100×5»; null until the library is read. */
export const usePlannedSets = (id: string): string | null => {
  const format = useFormatMessage();
  const plan = usePlanOf(id);
  return plan && format(plannedSetsMessage(plan.sets));
};
