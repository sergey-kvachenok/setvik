import { MESSAGE_KEY } from '@setvik/shared/i18n';

import { PART_TEST_ID, TapArea, UiText } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

import { FoldArrow } from './fold-arrow';

type Props = {
  /** Of the spread sets. */
  readonly testID: string;
  readonly onPress: () => void;
};

/** «Свернуть» under the spread sets. */
export const FoldButton = ({ testID, onPress }: Props) => {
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
