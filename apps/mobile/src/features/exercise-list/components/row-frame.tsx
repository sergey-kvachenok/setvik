import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { EXERCISE_LIST_TEST_ID } from '@setvik/shared/model';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { DragHandle, useLiftedLook } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

import { useLimeEdge } from '../hooks/use-lime-edge';

type Props = {
  /** Its place in the list, for its testID. */
  readonly place: number;
  readonly isLifted: boolean;
  /** Its timer runs: the lime edge. */
  readonly isTimed?: boolean;
  readonly children: ReactNode;
};

/**
 * ⠿ and what follows it, for an exercise that is a row without a frame. A dragged one has a frame, over the row, which
 * stays as high as it is.
 */
export const RowFrame = ({ place, isLifted, isTimed = false, children }: Props) => {
  const t = useMessages();
  const { colors, layout, radii } = useTheme().theme;
  const { closed } = layout.workout;
  const lifted = useLiftedLook();
  const edge = useLimeEdge('timer');
  return (
    <View
      // The lifted look may not take the handle to another view of the phone (SortableCell).
      collapsable={false}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: closed.gap,
        paddingLeft: closed.side,
        borderRadius: isLifted ? radii.control : 0,
        ...(isLifted && lifted),
        ...(isTimed && edge),
      }}
    >
      <DragHandle
        testID={EXERCISE_LIST_TEST_ID.handle(place)}
        label={t(MESSAGE_KEY.Drag)}
        gap={closed.gap}
      />
      {children}
      {isLifted ? (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              borderWidth: layout.border,
              borderColor: colors.text,
              borderRadius: radii.control,
            },
          ]}
        />
      ) : null}
    </View>
  );
};
