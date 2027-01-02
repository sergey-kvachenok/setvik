import { monthMessage } from '@setvik/shared/i18n';
import { HISTORY_TEST_ID } from '@setvik/shared/model';
import { memo } from 'react';
import { View } from 'react-native';

import { SectionTitle } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useTheme } from '@/lib/theme/use-theme';

type Props = { readonly month: string; readonly today: string };

/** The month over its workouts in the list, a past year with its number. */
export const MonthTitle = memo(({ month, today }: Props) => {
  const format = useFormatMessage();
  const { gap, month: room } = useTheme().theme.layout.history;
  return (
    <View
      testID={HISTORY_TEST_ID.monthOfList(month)}
      style={{ paddingTop: gap + room.top, paddingHorizontal: room.side }}
    >
      <SectionTitle>{format(monthMessage(month, today))}</SectionTitle>
    </View>
  );
});
MonthTitle.displayName = 'MonthTitle';
