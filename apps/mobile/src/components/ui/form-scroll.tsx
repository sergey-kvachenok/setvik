import { type ComponentRef, type ReactNode, useCallback, useRef } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  ScrollView,
  type ScrollViewInstance,
  type StyleProp,
  StyleSheet,
  TextInput,
  type View,
  type ViewStyle,
} from 'react-native';

import { useTheme } from '@/lib/theme/use-theme';

import { DragScrollerContext } from './drag-scroller';
import { offsetToReveal } from './offset-to-reveal';
import { useIsMotionReduced } from './reduced-motion';
import { useDragScroller } from './use-drag-scroller';
import { RevealContext } from './use-reveal';

type Measured = Pick<ComponentRef<typeof View>, 'measureLayout'>;

type Props = {
  readonly children: ReactNode;
  readonly contentContainerStyle: StyleProp<ViewStyle>;
  /** Stays under what scrolls, and above the keyboard. */
  readonly footer?: ReactNode;
};

/**
 * What scrolls under a screen's header; the field being typed in stays above the keyboard. An element of a
 * sortable list in it is dragged as in a DragScroll.
 */
export const FormScroll = ({ children, contentContainerStyle, footer }: Props) => {
  const { theme } = useTheme();
  const scroll = useRef<ScrollViewInstance>(null);
  /** What came to be shown while an element was held: until then the drag alone scrolls. */
  const waiting = useRef<(() => void) | null>(null);
  const { scroller, events } = useDragScroller({
    frame: scroll,
    scroll,
    onLetGo: () => {
      if (waiting.current !== null) requestAnimationFrame(waiting.current);
      waiting.current = null;
    },
  });
  const isMotionReduced = useIsMotionReduced();
  const show = useCallback(
    (shown: Measured, margin: number, animated: boolean) => {
      const scrollToIt = () => {
        const content = scroll.current?.getInnerViewRef();
        if (!content) return;
        shown.measureLayout(content, (_x, top, _width, tall) => {
          // Asked now: what stands under the scroll may have come together with what is to be shown.
          scroll.current?.measure((_left, _top, _wide, height) => {
            const offset = scroller.offset();
            const y = offsetToReveal({ top, bottom: top + tall }, { offset, height }, margin);
            if (y !== offset) scroll.current?.scrollTo({ y, animated });
          });
        });
      };
      if (scroller.isHeld()) waiting.current = scrollToIt;
      else scrollToIt();
    },
    [scroller],
  );
  const reveal = useCallback(
    (shown: Measured) => {
      show(shown, 0, isMotionReduced === false);
    },
    [show, isMotionReduced],
  );
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.fill}>
      <ScrollView
        ref={scroll}
        style={styles.fill}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={contentContainerStyle}
        {...events}
        onLayout={(event) => {
          events.onLayout(event);
          // The keyboard has taken its part of the screen: this much is left.
          const field = Keyboard.isVisible() ? TextInput.State.currentlyFocusedInput() : null;
          if (field) show(field, theme.spacing.lg, true);
        }}
      >
        <DragScrollerContext value={scroller}>
          <RevealContext value={reveal}>{children}</RevealContext>
        </DragScrollerContext>
      </ScrollView>
      {footer}
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({ fill: { flex: 1 } });
