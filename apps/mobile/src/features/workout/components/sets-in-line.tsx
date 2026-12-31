import { MESSAGE_KEY } from '@setvik/shared/i18n';
import type { WorkoutSet } from '@setvik/shared/model';
import { isDone } from '@setvik/shared/workout';
import { View } from 'react-native';

import { Icon, ICON, UiText } from '@/components/ui';
import { type SetFieldLook, SET_SEPARATOR, setText } from '@/features/exercise';
import { useLocale, useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

const DoneSet = ({ text }: { readonly text: string }) => {
  const { theme } = useTheme();
  const { chip } = theme.layout.workout.line;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: chip.gap,
        paddingHorizontal: chip.side,
        borderRadius: chip.radius,
        backgroundColor: theme.colors.accentSecondary,
      }}
    >
      <Icon name={ICON.Check} color={theme.colors.onAccentSecondary} size="inText" />
      <UiText size="setLine" weight="semiBold" tone="onAccentSecondary">
        {text}
      </UiText>
    </View>
  );
};

type Props = {
  readonly sets: readonly WorkoutSet[];
  readonly looks: readonly SetFieldLook[];
  readonly testID?: string;
};

/** All sets of an exercise one after another, a mark on the warm-ups and a check on the done ones. */
export const SetsInLine = ({ sets, looks, testID }: Props) => {
  const locale = useLocale();
  const t = useMessages();
  return (
    <View
      testID={testID}
      style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}
    >
      {sets.map((set, index) => {
        const numbers = setText(looks, set, locale);
        const text = set.isWarmUp ? `${t(MESSAGE_KEY.WarmUpMark)} ${numbers}` : numbers;
        return (
          <View key={set.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
            {isDone(set) ? (
              <DoneSet text={text} />
            ) : (
              <UiText size="setLine" weight="semiBold" tone="textSecondary">
                {text}
              </UiText>
            )}
            {index === sets.length - 1 ? null : (
              <UiText size="setLine" weight="semiBold" tone="textSecondary">
                {SET_SEPARATOR}
              </UiText>
            )}
          </View>
        );
      })}
    </View>
  );
};
