import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { REST_STEP_SEC, WORKOUT_TEST_ID } from '@setvik/shared/model';
import { View } from 'react-native';

import { TapArea, UiText } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { useRenderProbe } from '@/lib/perf/render-probe';
import { useTheme } from '@/lib/theme/use-theme';

import { useRestGestures } from '../hooks/use-rest-gestures';

type ButtonProps = {
  readonly testID: string;
  readonly label: string;
  readonly accessibilityLabel?: string;
  readonly onPress: () => void;
  /** The one that ends the rest. */
  readonly isMain?: boolean;
};

const RestButton = ({
  testID,
  label,
  accessibilityLabel = label,
  onPress,
  isMain = false,
}: ButtonProps) => {
  const { theme } = useTheme();
  const { button } = theme.layout.workout.rest;
  return (
    // The share is of a view without a border, or the border would count for a part of it.
    <View style={{ flexGrow: isMain ? button.shares.end : button.shares.step, flexBasis: 0 }}>
      <TapArea
        testID={testID}
        accessibilityLabel={accessibilityLabel}
        onPress={onPress}
        drawnHeight={button.height}
        style={{
          flexGrow: 1,
          alignItems: 'center',
          // Only for a label that a large text size breaks into lines.
          paddingVertical: button.padding,
          borderWidth: theme.layout.border,
          borderColor: theme.colors.text,
          borderRadius: button.radius,
          ...(isMain && { backgroundColor: theme.colors.accent }),
        }}
      >
        <UiText weight="bold" tone={isMain ? 'onAccent' : 'text'} style={{ textAlign: 'center' }}>
          {label}
        </UiText>
      </TapArea>
    </View>
  );
};

/** «−15 с», «+15 с» and «Начать подход» of the rest after the set `setId`. */
export const RestButtons = ({ setId }: { readonly setId: string }) => {
  useRenderProbe('RestButtons');
  const t = useMessages();
  const format = useFormatMessage();
  const { gap } = useTheme().theme.layout.workout.rest;
  const { move, end } = useRestGestures(setId);
  const params = { sec: REST_STEP_SEC };
  const less = format({ key: MESSAGE_KEY.WorkoutRestLess, params });
  const more = format({ key: MESSAGE_KEY.WorkoutRestMore, params });
  const said = (label: string) => `${t(MESSAGE_KEY.Rest)}: ${label}`;
  return (
    <View style={{ flexDirection: 'row', gap }}>
      <RestButton
        testID={WORKOUT_TEST_ID.RestLess}
        label={less}
        accessibilityLabel={said(less)}
        onPress={() => {
          move(-REST_STEP_SEC);
        }}
      />
      <RestButton
        testID={WORKOUT_TEST_ID.RestMore}
        label={more}
        accessibilityLabel={said(more)}
        onPress={() => {
          move(REST_STEP_SEC);
        }}
      />
      <RestButton
        testID={WORKOUT_TEST_ID.RestEnd}
        label={t(MESSAGE_KEY.WorkoutStartSet)}
        onPress={end}
        isMain
      />
    </View>
  );
};
