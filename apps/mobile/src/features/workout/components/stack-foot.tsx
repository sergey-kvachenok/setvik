import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { WORKOUT_TEST_ID } from '@setvik/shared/model';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { PART_TEST_ID, TapArea } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

import { FoldArrow } from './fold-arrow';

type Props = {
  readonly onSpread: () => void;
  /** Between it and the open set or the edges of the ones after it. */
  readonly top: number;
  /** The empty end of what it is in, under it. */
  readonly roomUnder: number;
  /** What stands at its beginning; the arrow is at the end without it too. */
  readonly children: ReactNode;
};

/** The one line under the stack: the estimated maximum, and the arrow ▾ that spreads the sets (requirements 5.2). */
export const StackFoot = ({ onSpread, top, roomUnder, children }: Props) => {
  const t = useMessages();
  const { foot } = useTheme().theme.layout.workout;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: foot.gap,
        minHeight: foot.minHeight,
        marginTop: top,
        paddingHorizontal: foot.side,
      }}
    >
      {children}
      <TapArea
        testID={PART_TEST_ID.toggle(WORKOUT_TEST_ID.Foot)}
        accessibilityLabel={t(MESSAGE_KEY.SetsAll)}
        accessibilityState={{ expanded: false }}
        onPress={onSpread}
        drawnHeight={foot.minHeight}
        // Over it the edges of the stack end.
        room={{ top: foot.top, bottom: roomUnder }}
        style={{
          width: foot.arrow.width,
          alignItems: 'center',
          marginLeft: 'auto',
          marginRight: foot.arrow.right,
        }}
      >
        <FoldArrow isOpen={false} tone="text" />
      </TapArea>
    </View>
  );
};
