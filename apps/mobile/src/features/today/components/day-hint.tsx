import { backToPlannedMessage, MESSAGE_KEY, plannedDayMessage } from '@setvik/shared/i18n';
import { TODAY_TEST_ID } from '@setvik/shared/model';
import { View } from 'react-native';

import { SteadyPlace, TapArea, typeStyle, UiText } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

/** What the strip is for, and what is planned while another workout is chosen. */
const HINT = { Choose: 'choose', Planned: 'planned' } as const;

type Props = {
  /** The name of the next workout. */
  readonly planned: string;
  readonly isChosen: boolean;
  /** «Вернуть»: the next one again. */
  readonly onBack: () => void;
};

/** Under the strip: what it is for, or the name of the planned workout and «Вернуть» (requirements 5.1). */
export const DayHint = ({ planned, isChosen, onBack }: Props) => {
  const t = useMessages();
  const format = useFormatMessage();
  const { layout, type } = useTheme().theme;
  const { top, bottom, gap, actionTop, actionBottom } = layout.today.hint;
  return (
    <View style={{ marginTop: top, marginBottom: bottom }}>
      <SteadyPlace
        shown={isChosen ? HINT.Planned : HINT.Choose}
        variants={[
          {
            key: HINT.Choose,
            node: (
              <UiText size="column" tone="textSecondary">
                {t(MESSAGE_KEY.TodayChooseAnother)}
              </UiText>
            ),
          },
          {
            key: HINT.Planned,
            node: (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap,
                }}
              >
                <UiText size="column" tone="textSecondary" style={{ flexShrink: 1 }}>
                  {format(plannedDayMessage(planned))}
                </UiText>
                <TapArea
                  testID={TODAY_TEST_ID.Back}
                  accessibilityLabel={format(backToPlannedMessage(planned))}
                  onPress={onBack}
                  disabled={!isChosen}
                  drawnHeight={typeStyle(type.column).lineHeight}
                  room={{ top: actionTop, bottom: actionBottom }}
                >
                  <UiText size="column" weight="bold" style={{ textDecorationLine: 'underline' }}>
                    {t(MESSAGE_KEY.TodayBackToPlan)}
                  </UiText>
                </TapArea>
              </View>
            ),
          },
        ]}
      />
    </View>
  );
};
