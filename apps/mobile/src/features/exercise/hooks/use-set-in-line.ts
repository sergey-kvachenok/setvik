import { MESSAGE_KEY } from '@setvik/shared/i18n';
import type { WorkoutSet } from '@setvik/shared/model';

import { useLocale, useMessages } from '@/lib/i18n/use-messages';

import type { SetFieldLook } from '../lib/set-fields';
import { setText } from '../lib/set-text';

/** A set where the sets of an exercise stand in one line: «80×8», and a warm-up with its mark, «Р 40×10». */
export const useSetInLine = (): ((looks: readonly SetFieldLook[], set: WorkoutSet) => string) => {
  const t = useMessages();
  const locale = useLocale();
  return (looks, set) => {
    const numbers = setText(looks, set, locale);
    return set.isWarmUp ? `${t(MESSAGE_KEY.WarmUpMark)} ${numbers}` : numbers;
  };
};
