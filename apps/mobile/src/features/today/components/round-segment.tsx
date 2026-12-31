import { inRoundMessage } from '@setvik/shared/i18n';
import { TODAY_TEST_ID } from '@setvik/shared/model';
import { ROUND_PLACE, type RoundPlace } from '@setvik/shared/program';
import { memo } from 'react';
import { View, type ViewStyle } from 'react-native';

import { TapArea, UiText } from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useRenderProbe } from '@/lib/perf/render-probe';
import type { Palette } from '@/lib/theme/tokens';
import { useTheme } from '@/lib/theme/use-theme';

type BarLook = { readonly ground?: keyof Palette; readonly outline?: keyof Palette };

const SHOWN_BAR: BarLook = { ground: 'accentSecondary', outline: 'text' };
/** The next one is as those ahead while another one is chosen: «По плану …» under the strip names it. */
const BAR: Readonly<Record<RoundPlace, BarLook>> = {
  [ROUND_PLACE.Done]: { ground: 'text' },
  [ROUND_PLACE.PassedOver]: { outline: 'textSecondary' },
  [ROUND_PLACE.Next]: { ground: 'surfaceRaised' },
  [ROUND_PLACE.Ahead]: { ground: 'surfaceRaised' },
};

type Props = {
  readonly id: string;
  readonly name: string;
  readonly place: RoundPlace;
  /** It is the one of the card. */
  readonly isShown: boolean;
  readonly onChoose: (id: string) => void;
};

/** A workout in the strip of the round, a button: a bar whose colour says what it is there, over its name (requirements 5.1). */
export const RoundSegment = memo(function RoundSegment({
  id,
  name,
  place,
  isShown,
  onChoose,
}: Props) {
  useRenderProbe('RoundSegment');
  const format = useFormatMessage();
  const { colors, layout, touch } = useTheme().theme;
  const { gap, minHeight, top, nameGap, bar } = layout.today.strip;
  const { ground, outline } = isShown ? SHOWN_BAR : BAR[place];
  const look: ViewStyle = {
    height: bar.height,
    borderRadius: bar.radius,
    ...(ground !== undefined && { backgroundColor: colors[ground] }),
    ...(outline !== undefined && { borderWidth: bar.outline, borderColor: colors[outline] }),
  };
  return (
    <TapArea
      testID={TODAY_TEST_ID.day(id)}
      accessibilityLabel={format(inRoundMessage(name, place))}
      accessibilityState={{ selected: isShown }}
      onPress={() => {
        onChoose(id);
      }}
      drawnHeight={minHeight}
      // «Вернуть» begins right under the strip; over it there is only text.
      room={{ top: touch.minDp - minHeight, bottom: 0, left: gap / 2, right: gap / 2 }}
      style={{
        flex: 1,
        flexBasis: 0,
        justifyContent: 'flex-start',
        gap: nameGap,
        paddingTop: top,
      }}
    >
      <View style={look} />
      <UiText size="column" weight="bold" tone={isShown ? 'text' : 'textSecondary'}>
        {name}
      </UiText>
    </TapArea>
  );
});
