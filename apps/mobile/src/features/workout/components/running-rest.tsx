import { MESSAGE_KEY, runningRestMessage } from '@setvik/shared/i18n';
import { type RestTimer, WORKOUT_TEST_ID } from '@setvik/shared/model';
import type { ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TapArea, typeStyle, UiText } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { useRenderProbe } from '@/lib/perf/render-probe';
import { useTheme } from '@/lib/theme/use-theme';

import { useNow } from '../hooks/use-now';
import { restView } from '../lib/rest-view';

type Props = {
  readonly rest: RestTimer;
  readonly beganAt: string;
  /** The next set begins by itself at its end. */
  readonly leadsOn: boolean;
  /** Of the exercise that rests. */
  readonly name: string;
  /** It is the one of a superset, after a round. */
  readonly isAfterRound: boolean;
  readonly onOpen: () => void;
  /** Its buttons, which no tick renders. */
  readonly children: ReactNode;
};

/** What a second changes in the bar of the rest: the time, the progress, and that it is over. */
export const RunningRest = ({
  rest,
  beganAt,
  leadsOn,
  name,
  isAfterRound,
  onOpen,
  children,
}: Props) => {
  useRenderProbe('RunningRest');
  const t = useMessages();
  const format = useFormatMessage();
  const { theme } = useTheme();
  const { fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { isOver, time, passed } = restView(
    { restEndsAt: rest.restEndsAt, leadsOn },
    beganAt,
    useNow(rest.restEndsAt),
  );
  const { colors, layout, type } = theme;
  const bar = layout.workout.rest;
  const own = isOver ? MESSAGE_KEY.WorkoutRestOver : MESSAGE_KEY.WorkoutNextSetIn;
  const isNamed = !isOver && !leadsOn;
  const label = isNamed ? format(runningRestMessage(name, isAfterRound)) : t(own);
  const open = t(MESSAGE_KEY.Open);
  return (
    <View
      testID={WORKOUT_TEST_ID.Rest}
      style={{
        gap: bar.gap,
        paddingTop: bar.top,
        paddingHorizontal: bar.side,
        paddingBottom: bar.bottom + insets.bottom,
        borderTopWidth: layout.border,
        borderTopColor: isOver ? colors.warning : colors.text,
        backgroundColor: colors.background,
      }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          gap: bar.gap,
        }}
      >
        <TapArea
          testID={WORKOUT_TEST_ID.RestOpen}
          accessibilityLabel={
            isNamed && !isAfterRound ? `${label}. ${open}` : `${label}. ${open}: ${name}`
          }
          onPress={onOpen}
          drawnHeight={typeStyle(type.caption).lineHeight}
          style={{ flex: 1, minWidth: 0 }}
        >
          <UiText
            size="caption"
            weight="bold"
            tone="textSecondary"
            // A large text size leaves room beside the time for a word or two in a line.
            lines={fontScale > 1 ? 2 : 1}
          >
            {label}
          </UiText>
        </TapArea>
        {/* No live region: TalkBack reads the time when it is asked, not at each second. */}
        <View
          accessible
          accessibilityLabel={format({
            key: isOver ? MESSAGE_KEY.WorkoutRestPast : MESSAGE_KEY.WorkoutRestLeft,
            params: { time },
          })}
          testID={WORKOUT_TEST_ID.RestTime}
        >
          <UiText size="restTime" weight="numbers" tone={isOver ? 'warning' : 'text'} lines={1}>
            {isOver ? `+${time}` : time}
          </UiText>
        </View>
      </View>
      <View
        style={{
          height: bar.progress.height,
          borderRadius: bar.progress.radius,
          backgroundColor: colors.surfaceRaised,
          overflow: 'hidden',
        }}
      >
        <View style={{ height: '100%', width: `${passed * 100}%`, backgroundColor: colors.text }} />
      </View>
      {children}
    </View>
  );
};
