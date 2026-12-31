import { MESSAGE_KEY } from '@setvik/shared/i18n';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Icon, ICON, type IconName, IconButton, TapArea, UiText } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

type Props = {
  readonly testID: string;
  /** What TalkBack says of all but «⋯». */
  readonly accessibilityLabel: string;
  /** What stands at the start: a sign in its box, or a letter. */
  readonly lead: ReactNode;
  readonly name: string;
  readonly note: string | null;
  /** At the end of what is tapped, right before «⋯». */
  readonly mark?: IconName | null;
  /** A line of a superset, which is lower. */
  readonly isMember?: boolean;
  readonly onOpen: () => void;
  readonly menuTestID: string;
  readonly onMenu: () => void;
};

/** What a program is made of, and a program itself, as a line: its name, which opens it, and «⋯» (requirements 6.1, 6.2). */
export const NamedLine = ({
  testID,
  accessibilityLabel,
  lead,
  name,
  note,
  mark = null,
  isMember = false,
  onOpen,
  menuTestID,
  onMenu,
}: Props) => {
  const t = useMessages();
  const { colors, layout } = useTheme().theme;
  const { line } = layout.program;
  return (
    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', paddingRight: line.right }}>
      <TapArea
        testID={testID}
        accessibilityLabel={accessibilityLabel}
        onPress={onOpen}
        style={{
          flex: 1,
          minWidth: 0,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'flex-start',
          gap: line.gap,
          minHeight: isMember ? line.memberMinHeight : line.minHeight,
          paddingVertical: line.vertical,
          paddingRight: mark === null ? line.gap : 0,
        }}
      >
        {lead}
        <View style={{ flex: 1, minWidth: 0, gap: line.textGap }}>
          <UiText size="item" weight="bold">
            {name}
          </UiText>
          {note === null ? null : (
            <UiText size="caption" tone="textSecondary">
              {note}
            </UiText>
          )}
        </View>
        {mark === null ? null : <Icon name={mark} color={colors.text} size="end" />}
      </TapArea>
      <IconButton
        testID={menuTestID}
        icon={ICON.More}
        label={`${t(MESSAGE_KEY.MenuOpen)}, ${name}`}
        onPress={onMenu}
      />
    </View>
  );
};
