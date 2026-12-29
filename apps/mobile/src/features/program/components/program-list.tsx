import { MESSAGE_KEY } from '@tally/shared/i18n';
import { PROGRAM_TEST_ID } from '@tally/shared/model';
import { View } from 'react-native';

import { AddButton, Sheet, UiText } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { useAppRows } from '@/lib/store/use-app-store';
import { useTheme } from '@/lib/theme/use-theme';

import { readPrograms } from '../lib/read-programs';
import { ProgramRow } from './program-row';

type Props = {
  readonly onClose: () => void;
  /** Shows the program; the active one stays active. */
  readonly onOpen: (id: string) => void;
  readonly onCreate: () => void;
};

/** «Мои программы» (requirements 6.1). */
export const ProgramList = ({ onClose, onOpen, onCreate }: Props) => {
  const t = useMessages();
  const { list } = useTheme().theme.layout.program;
  const programs = useAppRows(readPrograms);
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
      {programs.map((program) => (
        <ProgramRow key={program.id} program={program} onOpen={onOpen} />
      ))}
      <View style={{ paddingTop: list.addTop, paddingBottom: list.addBottom }}>
        <AddButton
          testID={PROGRAM_TEST_ID.ListNew}
          place="card"
          label={t(MESSAGE_KEY.ProgramNew)}
          onPress={onCreate}
        />
      </View>
    </Sheet>
  );
};
