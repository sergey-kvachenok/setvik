import { type ComponentRef, type ReactNode, useRef } from 'react';
import { ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';

import { DragScrollerContext } from './drag-scroller';
import { useDragScroller } from './use-drag-scroller';

type Props = {
  readonly children: ReactNode;
  readonly contentContainerStyle: ViewStyle;
  readonly testID?: string;
};

/**
 * What scrolls around a SortableList: by a finger beside the elements, and by itself while an element is
 * held near the top or the bottom edge.
 */
export const DragScroll = ({ children, contentContainerStyle, testID }: Props) => {
  const frame = useRef<ComponentRef<typeof View>>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const { scroller, events } = useDragScroller({ frame, scroll });
  return (
    <View ref={frame} style={styles.frame}>
      <ScrollView
        ref={scroll}
        testID={testID}
        contentContainerStyle={contentContainerStyle}
        {...events}
      >
        <DragScrollerContext value={scroller}>{children}</DragScrollerContext>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({ frame: { flex: 1 } });
