import type { ReactNode } from 'react';
import { View } from 'react-native';

import { feedCardLook, UiText } from '@/components/ui';
import { useTheme } from '@/lib/theme/use-theme';

type Props = {
  readonly title: string;
  /** How many workouts it is of, at the right; null: they could not be read. */
  readonly count: string | null;
  readonly countTestID: string;
  readonly testID?: string;
  readonly children: ReactNode;
};

/** A card of «История»: its name and the number of its workouts over what it has. */
export const HistoryCard = ({ title, count, countTestID, testID, children }: Props) => {
  const { theme } = useTheme();
  const { card } = theme.layout.history;
  return (
    <View testID={testID} style={[feedCardLook(theme), { padding: card.padding }]}>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          columnGap: card.headGap,
          marginBottom: card.headBottom,
        }}
      >
        <UiText size="item" weight="bold" heading>
          {title}
        </UiText>
        {count === null ? null : (
          <UiText testID={countTestID} size="historyLine" weight="semiBold" tone="textSecondary">
            {count}
          </UiText>
        )}
      </View>
      {children}
    </View>
  );
};
