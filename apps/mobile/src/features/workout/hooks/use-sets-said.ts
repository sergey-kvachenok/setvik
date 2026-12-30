import { MESSAGE_KEY } from '@setvik/shared/i18n';
import type { WorkoutSet } from '@setvik/shared/model';
import { isDone } from '@setvik/shared/workout';

import { type SetFieldLook, useSetTitle, setText } from '@/features/exercise';
import { useLocale, useMessages } from '@/lib/i18n/use-messages';

/** What TalkBack says of the line of all sets: «Все подходы: Подход 1, сделан: 80×8; Подход 2: 80×8». */
export const useSetsSaid = (): ((
  sets: readonly WorkoutSet[],
  looks: readonly SetFieldLook[],
) => string) => {
  const t = useMessages();
  const locale = useLocale();
  const titleOf = useSetTitle();
  return (sets, looks) =>
    `${t(MESSAGE_KEY.SetsAll)}: ${sets
      .map((set, index) => `${titleOf(index, isDone(set))}: ${setText(looks, set, locale)}`)
      .join('; ')}`;
};
