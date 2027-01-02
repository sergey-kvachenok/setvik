import { MESSAGE_KEY } from '@setvik/shared/i18n';
import type { WorkoutSet } from '@setvik/shared/model';
import { isDone, setPlaceOf } from '@setvik/shared/workout';

import { useLocale, useMessages } from '@/lib/i18n/use-messages';

import type { SetFieldLook } from '../lib/set-fields';
import { setText } from '../lib/set-text';
import { useSetTitle } from './use-set-title';
import { useSidesSaid } from './use-sides-said';

/** What TalkBack says of the line of all sets: «Все подходы: Подход 1, сделан: 80×8; Подход 2: 80×8». */
export const useSetsSaid = (): ((
  sets: readonly WorkoutSet[],
  looks: readonly SetFieldLook[],
) => string) => {
  const t = useMessages();
  const locale = useLocale();
  const titleOf = useSetTitle();
  const sidesSaid = useSidesSaid();
  return (sets, looks) =>
    `${t(MESSAGE_KEY.SetsAll)}: ${sets
      .flatMap((set) => {
        const place = setPlaceOf(sets, set.id);
        if (place === null) return [];
        return [`${titleOf(place, isDone(set))}: ${setText(looks, set, locale, sidesSaid)}`];
      })
      .join('; ')}`;
};
