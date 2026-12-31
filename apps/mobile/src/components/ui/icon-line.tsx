import { View } from 'react-native';

import { useTheme } from '@/lib/theme/use-theme';

import { Icon } from './icon';
import type { IconName } from './icon-shapes';
import { UiText } from './ui-text';

type Props = {
  readonly icon: IconName;
  readonly children: string;
  /** What TalkBack reads in its place. */
  readonly said?: string | undefined;
  readonly testID?: string | undefined;
};

/** A small remark after its icon. */
export const IconLine = ({ icon, children, said, testID }: Props) => {
  const { theme } = useTheme();
  return (
    <View
      {...(testID !== undefined && { testID })}
      style={{ flexDirection: 'row', alignItems: 'center', gap: theme.layout.iconLine.gap }}
    >
      {/* In a view of its own the text alone gives way. */}
      <View>
        <Icon name={icon} color={theme.colors.textSecondary} size="line" />
      </View>
      <UiText size="caption" tone="textSecondary" said={said} style={{ flexShrink: 1 }}>
        {children}
      </UiText>
    </View>
  );
};
