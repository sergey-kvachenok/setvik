import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useIsSorting, useLiftedLook } from '@/components/ui';
import { useTheme } from '@/lib/theme/use-theme';

import { useTimerEdge } from '../hooks/use-timer-edge';

type Props = {
  /** Its rest or its set runs. */
  readonly isTimed: boolean;
  readonly isLifted: boolean;
  readonly testID: string;
  readonly children: ReactNode;
};

/** The border of the open exercise, dashed while another one is dragged. */
export const OpenCardFrame = ({ isTimed, isLifted, testID, children }: Props) => {
  const { colors, layout, radii } = useTheme().theme;
  const isSorting = useIsSorting();
  const lifted = useLiftedLook();
  const edge = useTimerEdge();
  return (
    <View
      testID={testID}
      // The lifted look may not take the handle to another view of the phone (SortableCell).
      collapsable={false}
      // Holding what is in it, it would be one stop of TalkBack in place of the name and the open set.
      importantForAccessibility="no"
      style={{
        marginVertical: layout.workout.open.outside,
        borderWidth: layout.border,
        borderStyle: isSorting && !isLifted ? 'dashed' : 'solid',
        borderColor: colors.line,
        borderRadius: radii.tile,
        backgroundColor: colors.background,
        ...(isLifted && lifted),
        ...(isTimed && edge),
      }}
    >
      {children}
    </View>
  );
};
