import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { EXERCISE_LIST_TEST_ID } from '@setvik/shared/model';
import { StyleSheet, View } from 'react-native';

import { UiText } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

/** Around the exercise or the superset that a held exercise would be joined with (requirements 5.6). */
export const DropTarget = ({ isCard }: { readonly isCard: boolean }) => {
  const t = useMessages();
  const { colors, layout, radii } = useTheme().theme;
  const { open, dropTarget } = layout.workout;
  const { border, away, label } = dropTarget;
  const around = border + away;
  // A card has room around it, which is not of what is seen; a row has none, nor round corners.
  const inset = (isCard ? open.outside : 0) - around;
  return (
    <View
      testID={EXERCISE_LIST_TEST_ID.DropTarget}
      style={[
        StyleSheet.absoluteFill,
        {
          top: inset,
          right: -around,
          bottom: inset,
          left: -around,
          borderWidth: border,
          borderColor: colors.accentSecondary,
          borderRadius: isCard ? radii.tile + around : 0,
        },
      ]}
    >
      <View
        style={{
          position: 'absolute',
          // Of what is inside this border, while the label is placed by the edge of the exercise. Over a row there
          // may be no more room than for the border, which the edge of the screen would cut it at.
          top: away - (isCard ? label.top : around),
          right: away + label.right,
          paddingVertical: label.vertical,
          paddingHorizontal: label.side,
          borderRadius: label.radius,
          backgroundColor: colors.accentSecondary,
        }}
      >
        <UiText size="superset" weight="bold" tone="onAccentSecondary">
          {t(MESSAGE_KEY.Superset)}
        </UiText>
      </View>
    </View>
  );
};
