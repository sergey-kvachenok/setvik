import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useIsSorting, useLiftedLook } from '@/components/ui';
import type { Theme } from '@/lib/theme/tokens';
import { useTheme } from '@/lib/theme/use-theme';

import { useLimeEdge } from '../hooks/use-lime-edge';

type Props = {
  /** The lime edge it has: of a timer that runs, or as a superset, whose border is thicker too; null: none. */
  readonly edge: keyof Theme['layout']['workout']['edge'] | null;
  readonly isLifted: boolean;
  readonly testID: string;
  readonly children: ReactNode;
};

/** The border of the open exercise and of a superset, dashed while another element is dragged. */
export const CardFrame = ({ edge, isLifted, testID, children }: Props) => {
  const { colors, layout, radii } = useTheme().theme;
  const isSorting = useIsSorting();
  const lifted = useLiftedLook();
  const lime = useLimeEdge(edge ?? 'timer');
  const isSuperset = edge === 'superset';
  return (
    <View
      testID={testID}
      // The lifted look may not take the handle to another view of the phone (SortableCell).
      collapsable={false}
      // Holding what is in it, it would be one stop of TalkBack in place of the name and the open set.
      importantForAccessibility="no"
      style={{
        marginVertical: layout.workout.open.outside,
        borderWidth: isSuperset ? layout.strongBorder : layout.border,
        borderStyle: isSorting && !isLifted ? 'dashed' : 'solid',
        borderColor: isSuperset ? colors.text : colors.line,
        borderRadius: radii.tile,
        backgroundColor: colors.background,
        ...(isLifted && lifted),
        ...(edge !== null && lime),
      }}
    >
      {children}
    </View>
  );
};
