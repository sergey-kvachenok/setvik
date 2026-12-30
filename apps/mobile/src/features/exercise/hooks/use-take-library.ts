import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { useEffect, useRef } from 'react';

import { takeFocusedField } from '@/components/ui';
import { showUndoable } from '@/lib/store/show-message';

/**
 * «Взять настройки из библиотеки» (requirements 6.3): what `take` does to the form, and its «Отменить», which gives
 * back the values from before the tap. `take` says how, or null when there is nothing to take. The message goes with
 * the form: nothing is left to give back then.
 */
export const useTakeLibrary = (take: () => (() => void) | null): (() => void) => {
  const hide = useRef<(() => void) | null>(null);
  useEffect(
    () => () => {
      hide.current?.();
    },
    [],
  );
  return () => {
    if (!takeFocusedField()) return;
    const giveBack = take();
    if (giveBack === null) return;
    hide.current = showUndoable({ key: MESSAGE_KEY.ToastAsInLibrary }, giveBack);
  };
};
