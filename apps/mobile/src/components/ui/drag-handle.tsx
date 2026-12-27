import { useMemo } from 'react';

import { useTheme } from '@/lib/theme/use-theme';

import { Icon } from './icon';
import { ICON } from './icon-shapes';
import { SortableGrip } from './sortable-grip';
import { touchGrowth } from './touch-growth';

type Props = {
  /** What TalkBack says of it. */
  readonly label: string;
  readonly testID: string;
};

/** ⠿: what an element of a SortableColumn is dragged by. */
export const DragHandle = ({ label, testID }: Props) => {
  const { colors, layout, touch } = useTheme().theme;
  const { width, height, outdent } = layout.dragHandle;
  const zone = touch.minDp;
  const growth = useMemo(() => {
    const aside = touchGrowth({ drawn: width, zone });
    return { ...touchGrowth({ drawn: height, zone }), left: aside.left, right: aside.right };
  }, [width, height, zone]);
  return (
    <SortableGrip
      testID={testID}
      accessible
      accessibilityLabel={label}
      growth={growth}
      style={{
        width,
        height,
        marginLeft: -outdent,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon name={ICON.Drag} color={colors.textSecondary} size="end" />
    </SortableGrip>
  );
};
