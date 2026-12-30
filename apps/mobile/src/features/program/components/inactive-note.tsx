import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { PROGRAM_TEST_ID } from '@setvik/shared/model';
import { useContext } from 'react';
import { View } from 'react-native';

import {
  LabelBox,
  OneAtATimeContext,
  SmallAction,
  takeFocusedField,
  UiText,
} from '@/components/ui';
import { useFormatMessage } from '@/lib/i18n/use-format-message';
import { useMessages } from '@/lib/i18n/use-messages';
import { useAppStore } from '@/lib/store/use-app-store';
import { useTheme } from '@/lib/theme/use-theme';

import { useProgramGestures } from '../hooks/use-program-gestures';
import { selectActiveProgram } from '../lib/read-programs';

/** What an opened program that is not active says of the active one, and «Сделать активной» (requirements 6.1). */
export const InactiveNote = ({ id }: { readonly id: string }) => {
  const t = useMessages();
  const format = useFormatMessage();
  const { colors, layout } = useTheme().theme;
  const { inactive } = layout.program;
  const { activate } = useProgramGestures();
  const oneAtATime = useContext(OneAtATimeContext);
  const name = useAppStore((state) => selectActiveProgram(state)?.name);
  if (name === undefined) return null;
  return (
    <View
      testID={PROGRAM_TEST_ID.Inactive}
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'flex-end',
        gap: inactive.gap,
        marginTop: inactive.top,
        paddingVertical: inactive.vertical,
        paddingLeft: inactive.left,
        paddingRight: inactive.right,
        borderWidth: layout.border,
        borderStyle: 'dashed',
        borderColor: colors.line,
        borderRadius: inactive.radius,
      }}
    >
      <LabelBox least={inactive.labelLeast}>
        <UiText size="notice" weight="semiBold" tone="textSecondary">
          {format({ key: MESSAGE_KEY.ProgramNotActive, params: { name } })}
        </UiText>
      </LabelBox>
      <SmallAction
        testID={PROGRAM_TEST_ID.MakeActive}
        label={t(MESSAGE_KEY.ProgramMakeActive)}
        look="tall"
        onPress={() => {
          oneAtATime(() => {
            if (takeFocusedField()) activate(id);
          });
        }}
      />
    </View>
  );
};
