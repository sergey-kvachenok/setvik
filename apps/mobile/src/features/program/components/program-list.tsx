import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { PROGRAM_TEST_ID } from '@setvik/shared/model';
import { useCallback } from 'react';
import { View } from 'react-native';

import { SheetToast } from '@/components/sheet-toast';
import { AddButton, ICON, OutlinedButton, Sheet, useCloseThen } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { useAppRows } from '@/lib/store/use-app-store';
import { useTheme } from '@/lib/theme/use-theme';

import { readPrograms } from '../lib/read-programs';
import { ArchivedPrograms } from './archived-programs';
import { ProgramRow } from './program-row';
import { ProgramSheetHead } from './program-sheet-head';

type Props = {
  readonly onClose: () => void;
  /** Shows the program; the active one stays active. A stable function. */
  readonly onOpen: (id: string) => void;
  /** The sheet is gone by then, as for `onOpen`. */
  readonly onCreate: () => void;
  /** The same, and puts its menu in the place of this sheet. A stable function. */
  readonly onMenu: (id: string) => void;
  /** Brings one of the archive back; the sheet stays. A stable function. */
  readonly onReturn: (id: string) => void;
  /** Puts another sheet in the place of this one. */
  readonly onReady: () => void;
};

/** «Мои программы» (requirements 6.1). */
export const ProgramList = ({ onClose, onOpen, onMenu, onReturn, onCreate, onReady }: Props) => {
  const t = useMessages();
  const { list } = useTheme().theme.layout.program;
  const ids = useAppRows((state) => readPrograms(state).map(({ id }) => id));
  const closeThen = useCloseThen(onClose);
  const openOne = useCallback(
    (id: string) => {
      closeThen(() => {
        onOpen(id);
      });
    },
    [closeThen, onOpen],
  );
  return (
    <Sheet
      testID={PROGRAM_TEST_ID.List}
      closeLabel={t(MESSAGE_KEY.Close)}
      onClose={onClose}
      over={<SheetToast />}
    >
      <ProgramSheetHead
        title={t(MESSAGE_KEY.ProgramsMine)}
        hint={t(MESSAGE_KEY.ProgramsMineHint)}
      />
      {ids.map((id) => (
        <ProgramRow key={id} id={id} onOpen={openOne} onMenu={onMenu} />
      ))}
      <View style={{ paddingTop: list.addTop, paddingBottom: list.addBottom }}>
        <AddButton
          testID={PROGRAM_TEST_ID.ListNew}
          place="card"
          label={t(MESSAGE_KEY.ProgramNew)}
          onPress={() => {
            closeThen(onCreate);
          }}
        />
      </View>
      <OutlinedButton
        testID={PROGRAM_TEST_ID.ListReady}
        icon={ICON.Book}
        label={t(MESSAGE_KEY.ReadyPrograms)}
        onPress={onReady}
      />
      <ArchivedPrograms onReturn={onReturn} />
    </Sheet>
  );
};
