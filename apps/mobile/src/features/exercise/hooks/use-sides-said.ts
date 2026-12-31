import { MESSAGE_KEY } from '@setvik/shared/i18n';

import { useFormatMessage } from '@/lib/i18n/use-format-message';

import type { SidesText } from '../lib/set-text';

/** How TalkBack says two different sides of a set: «левая 10, правая 8», where a line has «10/8». */
export const useSidesSaid = (): SidesText => {
  const format = useFormatMessage();
  return (left, right) => format({ key: MESSAGE_KEY.SetSidesSaid, params: { left, right } });
};
