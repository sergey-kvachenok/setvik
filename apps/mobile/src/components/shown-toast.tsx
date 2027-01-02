import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { takeFocusedField, TOAST_TEST_ID, UndoToast } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { undoToast } from '@/lib/store/dispatcher-registry';
import { dismissToast, hasUndo, placeToast, showToast, toastStore } from '@/lib/store/toast-store';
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

/** The current toast in the window it stands in; "Undo" dispatches the inverse. How long it stays is ToastHost's. */
export const ShownToast = () => {
  const toast = useToast();
  const t = useMessages();
  const format = useFormatMessage();
  const bottom = useToastBottom();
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
        // What was typed corrected the workout this «Отменить» would write over, so its message went (dropStaleUndo).
        if (current === null) return;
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
