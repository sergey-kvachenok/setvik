import { listed, MESSAGE_KEY } from '@setvik/shared/i18n';
import { PROGRAM_TEST_ID } from '@setvik/shared/model';
import { useState } from 'react';

import { ICON, OutlinedButton } from '@/components/ui';
import { useMessages } from '@/lib/i18n/use-messages';
import { useAppRows } from '@/lib/store/use-app-store';

import { readArchivedPrograms } from '../lib/read-programs';
import { ArchivedProgramRow } from './archived-program-row';

type Props = {
  /** Brings the program back. A stable function. */
  readonly onReturn: (id: string) => void;
};

/** «Архив · 2» of «Мои программы», folded whenever the sheet opens; nothing while the archive has no program. */
export const ArchivedPrograms = ({ onReturn }: Props) => {
  const t = useMessages();
  const [isOpen, setOpen] = useState(false);
  const ids = useAppRows((state) => readArchivedPrograms(state).map(({ id }) => id));
  // An «Отменить» of the last return brings it back folded.
  if (ids.length === 0 && isOpen) setOpen(false);
  if (ids.length === 0) return null;
  return (
    <>
      <OutlinedButton
        testID={PROGRAM_TEST_ID.ListArchive}
        icon={ICON.Box}
        label={listed([t(MESSAGE_KEY.Archive), String(ids.length)])}
        isOpen={isOpen}
        onPress={() => {
          setOpen((was) => !was);
        }}
      />
      {isOpen
        ? ids.map((id, at) => (
            <ArchivedProgramRow
              key={id}
              id={id}
              isLast={at === ids.length - 1}
              onReturn={onReturn}
            />
          ))
        : null}
    </>
  );
};
