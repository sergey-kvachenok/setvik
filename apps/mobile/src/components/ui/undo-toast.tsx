import { type ComponentRef, useCallback, useEffect, useRef } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/lib/theme/use-theme';

import { PART_TEST_ID } from './part-test-ids';
import { TapArea } from './tap-area';
import { typeStyle } from './type-style';
import { UiText } from './ui-text';

type Props = {
  readonly message: string;
  readonly testID: string;
  /** The action ("Undo"); omitted for a toast that only informs. */
  readonly action?: { readonly label: string; readonly onPress: () => void };
  /** Between it and the bottom of the window. */
  readonly bottom: number;
  /** It has its place, or another one: where it begins in the window. */
  readonly onPlaced?: (top: number) => void;
};

/** The bottom toast: an inverse surface over the screen. The host owns its lifetime. */
export const UndoToast = ({ message, testID, bottom, action, onPlaced }: Props) => {
  const view = useRef<ComponentRef<typeof View>>(null);
  const { theme } = useTheme();
  const { toast } = theme.layout;
  const place = useCallback(() => {
    view.current?.measureInWindow((_x, y) => onPlaced?.(y));
  }, [onPlaced]);
  // A layout is told of a new size; in the web preview it is not told of a new place.
  useEffect(place, [place, bottom]);
  return (
    <View
      ref={view}
      onLayout={place}
      testID={testID}
      accessibilityLiveRegion="polite"
      style={{
        position: 'absolute',
        left: toast.side,
        right: toast.side,
        bottom,
        flexDirection: 'row',
        alignItems: 'center',
        gap: toast.gap,
        minHeight: toast.minHeight,
        paddingVertical: toast.padding,
        paddingLeft: toast.left,
        paddingRight: toast.right,
        borderRadius: theme.radii.card,
        backgroundColor: theme.colors.toast,
      }}
    >
      <UiText
        tone="onToast"
        lines={toast.lines}
        style={{ flex: 1, minWidth: 0, paddingVertical: toast.padding }}
      >
        {message}
      </UiText>
      {action ? (
        <TapArea
          testID={PART_TEST_ID.action(testID)}
          accessibilityLabel={action.label}
          onPress={action.onPress}
          drawnHeight={typeStyle(theme.type.body).lineHeight + 2 * toast.actionPadding}
          style={{ paddingHorizontal: toast.actionPadding }}
        >
          <UiText weight="bold" tone="toastAction">
            {action.label}
          </UiText>
        </TapArea>
      ) : null}
    </View>
  );
};
