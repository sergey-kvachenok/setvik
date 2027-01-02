import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { HISTORY_TEST_ID } from '@setvik/shared/model';
import { View } from 'react-native';

import { UiText } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

import { cardLook } from '../lib/card-look';

/** «Пока нет тренировок»: what will be here after the first one. */
export const NoHistory = () => {
  const t = useMessages();
  const { theme } = useTheme();
  const { card } = theme.layout.history;
  return (
    <View
      testID={HISTORY_TEST_ID.None}
      accessible
      style={[cardLook(theme), { gap: card.headBottom, padding: card.padding }]}
    >
      <UiText size="item" weight="bold">
        {t(MESSAGE_KEY.HistoryNone)}
      </UiText>
      <UiText size="caption" tone="textSecondary">
        {t(MESSAGE_KEY.HistoryNoneHint)}
      </UiText>
    </View>
  );
};
