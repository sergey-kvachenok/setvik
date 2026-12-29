import { MESSAGE_KEY } from '@tally/shared/i18n';
import { PROGRAM_TEST_ID } from '@tally/shared/model';
import { View } from 'react-native';

import { ICON, OutlinedButton, Sheet, UiText } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { useAppStore } from '@/lib/store/use-app-store';
import { useTheme } from '@/lib/theme/use-theme';

type Props = {
  /** Of the program it was opened for. */
  readonly name: string;
  readonly onClose: () => void;
  readonly onRename: () => void;
  readonly onCreate: () => void;
  readonly onDelete: () => void;
};

/** «⋯» of the tab «Программа» (requirements 6.1); the only program is not deleted, so there is no line of it. */
export const ProgramMenu = ({ name, onClose, onRename, onCreate, onDelete }: Props) => {
  const t = useMessages();
  const { menu } = useTheme().theme.layout.program;
  const isOnly = useAppStore(({ programs }) => Object.keys(programs).length === 1);
  return (
    <Sheet testID={PROGRAM_TEST_ID.Menu} closeLabel={t(MESSAGE_KEY.Close)} onClose={onClose}>
      <UiText size="sheetTitle" weight="heading" heading>
        {name}
      </UiText>
      <View style={{ gap: menu.gap, marginTop: menu.top }}>
        <OutlinedButton
          testID={PROGRAM_TEST_ID.Rename}
          label={t(MESSAGE_KEY.Rename)}
          icon={ICON.Pen}
          onPress={onRename}
        />
        <OutlinedButton
          testID={PROGRAM_TEST_ID.New}
          label={t(MESSAGE_KEY.ProgramNew)}
          icon={ICON.Plus}
          onPress={onCreate}
        />
        {isOnly ? null : (
          <OutlinedButton
            testID={PROGRAM_TEST_ID.Delete}
            label={t(MESSAGE_KEY.ProgramDelete)}
            icon={ICON.Trash}
            tone="warning"
            onPress={onDelete}
          />
        )}
      </View>
    </Sheet>
  );
};
