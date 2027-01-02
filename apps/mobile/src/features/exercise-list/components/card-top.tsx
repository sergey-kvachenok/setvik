import type { ReactElement, ReactNode } from 'react';
import { View } from 'react-native';

import { UiText } from '@/components/ui';
import { useTheme } from '@/lib/theme/use-theme';

type Props = {
  /** What leads it: ⠿, the letter it has in its superset, or the sign of its type. */
  readonly lead: ReactElement;
  readonly name: string;
  /** Under the name. */
  readonly under?: ReactNode;
  /** The button at its end. */
  readonly end: ReactElement;
};

/** The first line of an exercise whose sets are shown. */
export const CardTop = ({ lead, name, under, end }: Props) => {
  const { title } = useTheme().theme.layout.workout.open;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: title.gap,
        minHeight: title.top + title.minHeight + title.bottom,
        paddingTop: title.top,
        paddingBottom: title.bottom,
        paddingLeft: title.left,
      }}
    >
      {lead}
      {/* What is under the name leaves it the room for whole words. */}
      <View style={{ flex: 1, minWidth: 0, gap: title.dotsTop }}>
        <UiText size="openCard" weight="heading" heading>
          {name}
        </UiText>
        {under}
      </View>
      {end}
    </View>
  );
};
