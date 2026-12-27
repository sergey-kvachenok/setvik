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
  /** How far to its right the next thing stands: the touch zone ends there and is as much wider to the left. */
  readonly gap: number;
};

/** ⠿: what an element of a SortableColumn is dragged by. */
export const DragHandle = ({ label, testID, gap }: Props) => {
  const { colors, layout, touch } = useTheme().theme;
  const { width, height, outdent } = layout.dragHandle;
  const zone = touch.minDp;
  const growth = useMemo(() => {
    // Over the edge of a card at its left there is nothing to touch.
    const across = touchGrowth({ drawn: width, zone }, { top: zone, bottom: gap });
    return { ...touchGrowth({ drawn: height, zone }), left: across.top, right: across.bottom };
  }, [width, height, zone, gap]);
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
