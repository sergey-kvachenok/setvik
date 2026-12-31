import { setTitleMessage } from '@setvik/shared/i18n';
import type { SetPlace } from '@setvik/shared/workout';

import { useFormatMessage } from '@/lib/i18n/use-format-message';

/** What a set is called by its place among those of its kind, and that it is done. */
export const useSetTitle = (): ((
  place: Pick<SetPlace, 'isWarmUp' | 'number'>,
  isDone: boolean,
) => string) => {
  const format = useFormatMessage();
  return (place, isDone) => format(setTitleMessage(place, isDone));
};
