import { useContext, useEffect, useState } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/lib/theme/use-theme';

import { EdgeLine } from './edge-line';
import { PART_TEST_ID } from './part-test-ids';
import { TapArea } from './tap-area';
import { OpenHintsContext } from './tap-hint-host';
import type { TouchRoom } from './touch-growth';
import { UiText } from './ui-text';

type Props = {
  /** What stands in the row and takes the tap. */
  readonly title: string;
  readonly children: string;
  /** What TalkBack reads in place of the text. */
  readonly said: string;
  readonly room: TouchRoom;
  readonly testID: string;
};

/**
 * A text shown by a tap on its title, in a frame over what is under the title, which does not move. Another tap closes it, and
 * so does a touch anywhere else (TapHintHost). Its place in the order of drawing is that of the row the caller puts it in.
 */
export const TapHint = ({ title, children, said, room, testID }: Props) => {
  const { theme } = useTheme();
  const hints = useContext(OpenHintsContext);
  const [isOpen, setOpen] = useState(false);
  useEffect(() => {
    if (!isOpen) return undefined;
    const close = () => {
      setOpen(false);
    };
    hints.add(close);
    return () => {
      hints.delete(close);
    };
  }, [hints, isOpen]);
  const { vertical, height, underline, bubble } = theme.layout.tapHint;
  return (
    // As wide as its row: the frame is never wider than it.
    <View style={{ paddingVertical: vertical, alignItems: 'flex-start' }}>
      <View
        // The touch on the title closed it with every other one: it stays, and the tap itself closes it.
        onStartShouldSetResponderCapture={() => {
          setOpen(isOpen);
          return false;
        }}
      >
        <TapArea
          testID={testID}
          accessibilityLabel={title}
          accessibilityState={{ expanded: isOpen }}
          drawnHeight={height}
          room={room}
          onPress={() => {
            setOpen(!isOpen);
          }}
        >
          <View>
            <UiText size="caption" weight="semiBold" tone="textSecondary">
              {title}
            </UiText>
            <View style={{ position: 'absolute', left: 0, right: 0, bottom: underline }}>
              <EdgeLine look="dotted" color="textSecondary" />
            </View>
          </View>
        </TapArea>
      </View>
      {isOpen ? (
        <View
          testID={PART_TEST_ID.bubble(testID)}
          accessibilityLiveRegion="polite"
          style={{
            position: 'absolute',
            left: 0,
            // Under the row of the title, however high a large font makes it.
            top: '100%',
            marginTop: bubble.top,
            maxWidth: bubble.maxWidth,
            paddingVertical: bubble.vertical,
            paddingHorizontal: bubble.side,
            borderWidth: theme.layout.border,
            borderColor: theme.colors.text,
            borderRadius: bubble.radius,
            backgroundColor: theme.colors.background,
          }}
        >
          <UiText size="bubble" weight="semiBold" said={said}>
            {children}
          </UiText>
        </View>
      ) : null}
    </View>
  );
};
