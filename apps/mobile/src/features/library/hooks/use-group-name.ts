import type { Group } from '@setvik/shared/exercise';
import { formatParam, groupName } from '@setvik/shared/i18n';

import { useLocale } from '@/lib/i18n/use-messages';

/** The name of a group of either kind, in the language of the interface. */
export const useGroupName = (): ((group: Group) => string) => {
  const locale = useLocale();
  return (group) => formatParam(locale, groupName(group));
};
