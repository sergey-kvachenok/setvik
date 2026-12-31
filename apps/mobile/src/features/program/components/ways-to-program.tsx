import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { PROGRAM_TEST_ID } from '@setvik/shared/model';

import { OutlinedButton, PrimaryButton } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { useTheme } from '@/lib/theme/use-theme';

type Props = { readonly onReady: () => void; readonly onCreate: () => void };

/** The two ways to the first program: a ready one, and one of the user's own (requirements 5.1, 6.4). */
export const WaysToProgram = ({ onReady, onCreate }: Props) => {
  const t = useMessages();
  const { outlinedButton } = useTheme().theme.layout;
  return (
    <>
      <PrimaryButton
        testID={PROGRAM_TEST_ID.ChooseReady}
        label={t(MESSAGE_KEY.ReadyProgramChoose)}
        side={outlinedButton.side}
        onPress={onReady}
      />
      <OutlinedButton
        testID={PROGRAM_TEST_ID.CreateFirst}
        label={t(MESSAGE_KEY.ProgramCreateFirst)}
        onPress={onCreate}
      />
    </>
  );
};
