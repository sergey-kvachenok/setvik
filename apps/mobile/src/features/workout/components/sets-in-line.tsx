import type { WorkoutSet } from '@tally/shared/model';
import { isDone } from '@tally/shared/workout';
import { View } from 'react-native';

import { Icon, ICON, UiText } from '@/components/ui';
import type { SetFieldLook } from '@/features/exercise';
import { useLocale } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

import { SET_SEPARATOR, setText } from '../lib/set-text';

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

/** All sets of an exercise one after another, a check on the done ones. */
export const SetsInLine = ({ sets, looks, testID }: Props) => {
  const locale = useLocale();
  return (
    <View
      testID={testID}
      style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}
    >
      {sets.map((set, index) => {
        const text = setText(looks, set, locale);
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
