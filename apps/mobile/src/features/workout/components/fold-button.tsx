import { MESSAGE_KEY } from '@setvik/shared/i18n';

import { PART_TEST_ID, TapArea, UiText } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

import { FoldArrow } from './fold-arrow';

type Props = {
  /** Of the spread sets. */
  readonly testID: string;
  /** The empty end of what they are in, under it. */
  readonly roomUnder: number;
  readonly onPress: () => void;
};

/** «Свернуть» under the spread sets. */
export const FoldButton = ({ testID, roomUnder, onPress }: Props) => {
  const t = useMessages();
  const { fold } = useTheme().theme.layout.workout;
  const label = t(MESSAGE_KEY.Fold);
  return (
    <TapArea
      testID={PART_TEST_ID.toggle(testID)}
      accessibilityLabel={label}
      accessibilityState={{ expanded: true }}
      onPress={onPress}
      drawnHeight={fold.height}
      // Over it ends the zone of ⓘ of the maximum.
      room={{ top: 0, bottom: fold.bottom + roomUnder }}
      style={{
        alignSelf: 'center',
        flexDirection: 'row',
        alignItems: 'center',
        gap: fold.gap,
        marginBottom: fold.bottom,
        paddingLeft: fold.left,
        paddingRight: fold.right,
      }}
    >
      <UiText size="caption" weight="bold" tone="textSecondary">
        {label}
      </UiText>
      <FoldArrow isOpen tone="textSecondary" />
    </TapArea>
  );
};
