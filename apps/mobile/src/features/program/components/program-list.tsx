import { MESSAGE_KEY } from '@setvik/shared/i18n';
import { PROGRAM_TEST_ID } from '@setvik/shared/model';
import { useCallback } from 'react';
import { View } from 'react-native';

import { AddButton, Sheet, UiText, useCloseThen } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { useAppRows } from '@/lib/store/use-app-store';
import { useTheme } from '@/lib/theme/use-theme';

import { readProgramIds } from '../lib/read-programs';
import { ProgramRow } from './program-row';

type Props = {
  readonly onClose: () => void;
  /** Shows the program; the active one stays active. A stable function. */
  readonly onOpen: (id: string) => void;
  /** The sheet is gone by then, as for `onOpen`. */
  readonly onCreate: () => void;
};

/** «Мои программы» (requirements 6.1). */
export const ProgramList = ({ onClose, onOpen, onCreate }: Props) => {
  const t = useMessages();
  const { list } = useTheme().theme.layout.program;
  const ids = useAppRows(readProgramIds);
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
    <Sheet testID={PROGRAM_TEST_ID.List} closeLabel={t(MESSAGE_KEY.Close)} onClose={onClose}>
      <UiText size="sheetTitle" weight="heading" heading>
        {t(MESSAGE_KEY.ProgramsMine)}
      </UiText>
      <UiText
        size="caption"
        tone="textSecondary"
        style={{ marginTop: list.hintTop, marginBottom: list.hintBottom }}
      >
        {t(MESSAGE_KEY.ProgramsMineHint)}
      </UiText>
      {ids.map((id) => (
        <ProgramRow key={id} id={id} onOpen={openOne} />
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
    </Sheet>
  );
};
