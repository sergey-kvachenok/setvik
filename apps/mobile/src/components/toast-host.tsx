import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { useEffect } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { takeFocusedField, TOAST_TEST_ID, UndoToast } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { useRenderProbe } from '@/lib/perf/render-probe';
import { undoToast } from '@/lib/store/dispatcher-registry';
import {
  dismissToast,
  hasUndo,
  placeToast,
  showToast,
  toastLifetimeMs,
  toastStore,
} from '@/lib/store/toast-store';
import { useToast, useToastFloor } from '@/lib/store/use-app-store';
import { useTheme } from '@/lib/theme/use-theme';

const onPlaced = (top: number) => {
  placeToast(toastStore, top);
};

/** How far from the bottom of the window a toast stands: above the bar of the screen, or where the tab bar is. */
const useToastBottom = (): number => {
  const { toast, tabBar } = useTheme().theme.layout;
  const insets = useSafeAreaInsets();
  const floor = useToastFloor();
  return floor === null
    ? insets.bottom + tabBar.minHeight + toast.aboveTabBar
    : floor + toast.aboveBar;
};

/** Shows the current toast for its lifetime; "Undo" dispatches the inverse. */
export const ToastHost = () => {
  useRenderProbe('ToastHost');
  const toast = useToast();
  const t = useMessages();
  const format = useFormatMessage();
  const bottom = useToastBottom();
  useEffect(() => {
    if (toast === null) return undefined;
    const timer = setTimeout(() => {
      dismissToast(toastStore, toast);
    }, toastLifetimeMs(toast));
    return () => {
      clearTimeout(timer);
    };
  }, [toast]);
  if (toast === null) return null;
  const onUndo = hasUndo(toast)
    ? () => {
        // A second fast tap: the first one was the «Отменить».
        if (toastStore.getState().current !== toast) return;
        // An undo may take the page of the field being typed in away: what is typed is taken first, as before
        // any other control acts. A refused one changes nothing for the undo, and its reason, the newer toast,
        // stays.
        takeFocusedField();
        const { current } = toastStore.getState();
        if (!undoToast(toast)) {
          // One that failed left what it says in its place, or this toast is there to try again.
          if (toastStore.getState().current === current) showToast(toastStore, toast);
          return;
        }
        dismissToast(toastStore, toast);
        toast.onUndone?.();
      }
    : undefined;
  return (
    <UndoToast
      testID={TOAST_TEST_ID}
      message={format(toast.message)}
      bottom={bottom}
      onPlaced={onPlaced}
      {...(onUndo ? { action: { label: t(MESSAGE_KEY.Undo), onPress: onUndo } } : {})}
    />
  );
};
