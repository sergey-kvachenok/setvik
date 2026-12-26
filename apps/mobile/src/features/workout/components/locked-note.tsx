import { lockedMessage, MESSAGE_KEY } from '@tally/shared/i18n';
import { WORKOUT_TEST_ID } from '@tally/shared/model';
import { View } from 'react-native';

import { Icon, ICON, LabelBox, SmallAction, UiText } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

import { useCardName } from '../hooks/use-card';

type Props = { readonly restingId: string; readonly onOpen: (id: string) => void };

/** In place of «Готово»: the rest of another exercise runs, and the way to it (requirements 5.2). */
export const LockedNote = ({ restingId, onOpen }: Props) => {
  const t = useMessages();
  const format = useFormatMessage();
  const { theme } = useTheme();
  const { locked } = theme.layout.workout;
  const name = useCardName(restingId);
  return (
    <View
      testID={WORKOUT_TEST_ID.Locked}
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'flex-start',
        gap: locked.gap,
        marginTop: locked.top,
        marginBottom: locked.bottom,
        paddingVertical: locked.vertical,
        paddingHorizontal: locked.side,
        borderRadius: locked.radius,
        backgroundColor: theme.colors.surfaceRaised,
      }}
    >
      <LabelBox least={locked.labelLeast}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: locked.gap }}>
          {/* In a view of its own the text alone gives way. */}
          <View style={{ marginTop: locked.iconTop }}>
            <Icon name={ICON.Lock} color={theme.colors.text} size="value" />
          </View>
          <UiText size="notice" weight="semiBold" style={{ flexShrink: 1 }}>
            {format(lockedMessage(name))}
          </UiText>
        </View>
      </LabelBox>
      <SmallAction
        testID={WORKOUT_TEST_ID.ToRest}
        label={t(MESSAGE_KEY.WorkoutToRest)}
        onPress={() => {
          onOpen(restingId);
        }}
      />
    </View>
  );
};
