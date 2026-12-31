import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { PROGRAM_TEST_ID } from '@setvik/shared/model';
import { View } from 'react-native';

import { ICON, OutlinedButton, Sheet, UiText, useCloseThen } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { useAppStore } from '@/lib/store/use-app-store';
import { useTheme } from '@/lib/theme/use-theme';

import { selectProgramCount } from '../lib/read-programs';

type Props = {
  /** Of the program it was opened for. */
  readonly name: string;
  readonly onClose: () => void;
  /** The sheet is gone by then, as for `onCreate`. */
  readonly onRename: () => void;
  readonly onCreate: () => void;
  readonly onArchive: () => void;
  /** Puts another sheet in the place of this one. */
  readonly onDelete: () => void;
};

/**
 * «⋯» of the tab «Программа» and of a row of «Мои программы» (requirements 6.1). The only program outside the archive is
 * neither archived nor deleted, so there is no line of either.
 */
export const ProgramMenu = ({ name, onClose, onRename, onCreate, onArchive, onDelete }: Props) => {
  const t = useMessages();
  const closeThen = useCloseThen(onClose);
  const { menu } = useTheme().theme.layout.program;
  const isOnly = useAppStore(selectProgramCount) === 1;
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
          onPress={() => {
            closeThen(onRename);
          }}
        />
        <OutlinedButton
          testID={PROGRAM_TEST_ID.New}
          label={t(MESSAGE_KEY.ProgramNew)}
          icon={ICON.Plus}
          onPress={() => {
            closeThen(onCreate);
          }}
        />
        {isOnly ? null : (
          <>
            <OutlinedButton
              testID={PROGRAM_TEST_ID.Archive}
              label={t(MESSAGE_KEY.ProgramArchive)}
              icon={ICON.Box}
              onPress={() => {
                closeThen(onArchive);
              }}
            />
            <OutlinedButton
              testID={PROGRAM_TEST_ID.Delete}
              label={t(MESSAGE_KEY.ProgramDelete)}
              icon={ICON.Trash}
              tone="warning"
              onPress={onDelete}
            />
          </>
        )}
      </View>
    </Sheet>
  );
};
